import type { ApolloServer } from "@apollo/server";
import { ActivityAction, Role, type PrismaClient, ResourceStatus } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { signAccessToken } from "../auth/jwt.js";
import { hashPassword } from "../auth/password.js";
import { createGraphQLContext, type GraphQLContext } from "../context.js";
import { DEFAULT_THRESHOLD_CONFIG } from "../monitoring/config.js";
import { MonitoringWorker } from "../monitoring/monitoringWorker.js";
import type {
  ResourceTelemetryContext,
  TelemetryGenerator,
} from "../monitoring/telemetryGenerator.js";
import type { TelemetrySample } from "../monitoring/thresholdEvaluator.js";
import { createApolloServer } from "../server.js";
import {
  createTestPrismaClient,
  getIsolatedTestDatabaseUrl,
  resetAndSeedTestDb,
  syncTestSchema,
} from "./testDb.js";

const GET_TELEMETRY_HISTORY = `#graphql
  query GetTelemetryHistory($resourceId: ID!, $limit: Int) {
    telemetryHistory(resourceId: $resourceId, limit: $limit) {
      id
      resourceId
      cpuUsage
      memoryUsage
      recordedAt
    }
    latestTelemetry(resourceId: $resourceId) {
      id
      cpuUsage
      memoryUsage
      recordedAt
    }
  }
`;

class ScriptedGenerator implements TelemetryGenerator {
  private readonly queues: Record<string, TelemetrySample[]>;
  private readonly fallback: TelemetrySample;

  constructor(
    queues: Record<string, TelemetrySample[]>,
    fallback: TelemetrySample = { cpuUsage: 35, memoryUsage: 45 }
  ) {
    this.queues = Object.fromEntries(
      Object.entries(queues).map(([k, v]) => [k, [...v]])
    );
    this.fallback = fallback;
  }

  nextReading(resource: ResourceTelemetryContext): TelemetrySample {
    const q = this.queues[resource.id];
    if (q && q.length > 0) {
      return q.shift()!;
    }
    return this.fallback;
  }
}

describe("MonitoringWorker & Telemetry GraphQL API", () => {
  let prisma: PrismaClient;
  let server: ApolloServer<GraphQLContext>;

  beforeAll(async () => {
    const testDatabaseUrl = getIsolatedTestDatabaseUrl();
    syncTestSchema(testDatabaseUrl);
    prisma = createTestPrismaClient(testDatabaseUrl);
    server = createApolloServer();
    await server.start();
  });

  beforeEach(async () => {
    await resetAndSeedTestDb(prisma);
  });

  afterAll(async () => {
    await server.stop();
    await prisma.$disconnect();
  });

  it("persists telemetry readings, updates resources, and creates ActivityEvents only on status transitions", async () => {
    const generator = new ScriptedGenerator({
      // test-res-1 starts HEALTHY: 2 normal cycles (no event), then 2 warning cycles (1 event),
      // then 2 critical cycles (1 event), then 2 recovery cycles (1 event)
      "test-res-1": [
        { cpuUsage: 40, memoryUsage: 50 },
        { cpuUsage: 42, memoryUsage: 52 },
        { cpuUsage: 80, memoryUsage: 60 },
        { cpuUsage: 82, memoryUsage: 62 },
        { cpuUsage: 93, memoryUsage: 70 },
        { cpuUsage: 95, memoryUsage: 72 },
        { cpuUsage: 45, memoryUsage: 48 },
        { cpuUsage: 44, memoryUsage: 46 },
      ],
    });

    const worker = new MonitoringWorker({
      prisma,
      config: { ...DEFAULT_THRESHOLD_CONFIG, intervalMs: 60000 },
      generator,
      logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    });

    const baseTime = new Date("2026-12-04T18:00:00Z").getTime();
    const runAt = (step: number) => worker.runCycle(new Date(baseTime + step * 15000));

    // Cycles 0 & 1: normal readings -> no new activity events for test-res-1
    await runAt(0);
    await runAt(1);

    let res1 = await prisma.resource.findUniqueOrThrow({ where: { id: "test-res-1" } });
    expect(res1.status).toBe(ResourceStatus.HEALTHY);
    expect(res1.cpuUsage).toBe(42);
    expect(res1.memoryUsage).toBe(52);

    let events = await prisma.activityEvent.findMany({
      where: { resourceId: "test-res-1", action: ActivityAction.STATUS_CHANGED },
    });
    expect(events).toHaveLength(0);

    // Cycle 2: 1st warning breach -> still HEALTHY
    await runAt(2);
    res1 = await prisma.resource.findUniqueOrThrow({ where: { id: "test-res-1" } });
    expect(res1.status).toBe(ResourceStatus.HEALTHY);

    // Cycle 3: 2nd consecutive warning breach -> escalates to WARNING + creates ActivityEvent
    const warningCycle = await runAt(3);
    expect(warningCycle.errors).toBe(0);
    res1 = await prisma.resource.findUniqueOrThrow({ where: { id: "test-res-1" } });
    expect(res1.status).toBe(ResourceStatus.WARNING);

    // Cycles 4 & 5: 2 consecutive critical breaches -> escalates to CRITICAL
    await runAt(4);
    await runAt(5);
    res1 = await prisma.resource.findUniqueOrThrow({ where: { id: "test-res-1" } });
    expect(res1.status).toBe(ResourceStatus.CRITICAL);

    // Cycles 6 & 7: 2 consecutive readings < 65% -> recovers to HEALTHY
    await runAt(6);
    await runAt(7);
    res1 = await prisma.resource.findUniqueOrThrow({ where: { id: "test-res-1" } });
    expect(res1.status).toBe(ResourceStatus.HEALTHY);

    events = await prisma.activityEvent.findMany({
      where: { resourceId: "test-res-1", action: ActivityAction.STATUS_CHANGED },
      orderBy: { createdAt: "asc" },
    });
    expect(events).toHaveLength(3);
    expect(events.map((e) => [e.previousStatus, e.newStatus])).toEqual([
      [ResourceStatus.HEALTHY, ResourceStatus.WARNING],
      [ResourceStatus.WARNING, ResourceStatus.CRITICAL],
      [ResourceStatus.CRITICAL, ResourceStatus.HEALTHY],
    ]);

    // Verify GraphQL telemetryHistory & latestTelemetry queries return exact chronological readings
    const viewer = await prisma.user.create({
      data: {
        name: "Telemetry Viewer",
        email: "viewer@test.local",
        passwordHash: await hashPassword("ViewerPass123!"),
        role: Role.VIEWER,
        isActive: true,
      },
    });
    const viewerAuth = `Bearer ${signAccessToken(viewer.id)}`;

    const gqlResponse = await server.executeOperation(
      {
        query: GET_TELEMETRY_HISTORY,
        variables: { resourceId: "test-res-1", limit: 4 },
      },
      { contextValue: await createGraphQLContext(prisma, viewerAuth) }
    );
    expect(gqlResponse.body.kind).toBe("single");
    if (gqlResponse.body.kind === "single") {
      expect(gqlResponse.body.singleResult.errors).toBeUndefined();
      const data = gqlResponse.body.singleResult.data as {
        telemetryHistory: Array<{ cpuUsage: number; memoryUsage: number }>;
        latestTelemetry: { cpuUsage: number; memoryUsage: number } | null;
      };
      expect(data.telemetryHistory).toHaveLength(4);
      expect(data.telemetryHistory.map((r) => r.cpuUsage)).toEqual([93, 95, 45, 44]);
      expect(data.latestTelemetry).toMatchObject({ cpuUsage: 44, memoryUsage: 46 });
    }
  });

  it("handles database errors gracefully without crashing the worker", async () => {
    const errorLogger = vi.fn();
    const brokenPrisma = {
      resource: {
        findMany: vi.fn().mockRejectedValue(new Error("Simulated DB connection lost")),
      },
    } as unknown as PrismaClient;

    const worker = new MonitoringWorker({
      prisma: brokenPrisma,
      config: { ...DEFAULT_THRESHOLD_CONFIG, intervalMs: 60000 },
      logger: { info: vi.fn(), warn: vi.fn(), error: errorLogger },
    });

    const result = await worker.runCycle();
    expect(result.skipped).toBe(false);
    expect(result.errors).toBe(1);
    expect(result.processedResources).toBe(0);
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
    expect(errorLogger).toHaveBeenCalledTimes(1);
  });

  it("isolates per-resource failures so remaining resources still complete", async () => {
    const errorLogger = vi.fn();
    let callIndex = 0;
    const partialPrisma = {
      resource: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "r-fail",
            name: "failing-node",
            type: "COMPUTE",
            environment: "PRODUCTION",
            status: ResourceStatus.HEALTHY,
            cpuUsage: 30,
            memoryUsage: 40,
          },
          {
            id: "r-ok",
            name: "healthy-node",
            type: "COMPUTE",
            environment: "PRODUCTION",
            status: ResourceStatus.HEALTHY,
            cpuUsage: 30,
            memoryUsage: 40,
          },
        ]),
      },
      $transaction: vi.fn(async () => {
        callIndex += 1;
        if (callIndex === 1) {
          throw new Error("Simulated single-resource transaction failure");
        }
        return false;
      }),
    } as unknown as PrismaClient;

    const worker = new MonitoringWorker({
      prisma: partialPrisma,
      config: { ...DEFAULT_THRESHOLD_CONFIG, intervalMs: 60000 },
      generator: new ScriptedGenerator({}),
      logger: { info: vi.fn(), warn: vi.fn(), error: errorLogger },
    });

    const result = await worker.runCycle();
    expect(result.processedResources).toBe(1);
    expect(result.failedResources).toBe(1);
    expect(result.errors).toBe(1);
    expect(errorLogger).toHaveBeenCalledWith(
      "resource_monitoring_failed",
      expect.objectContaining({ resourceId: "r-fail" })
    );
  });

  it("starts and shuts down gracefully via stop()", async () => {
    const infoLogger = vi.fn();
    const worker = new MonitoringWorker({
      prisma,
      config: { ...DEFAULT_THRESHOLD_CONFIG, intervalMs: 60000 },
      generator: new ScriptedGenerator({}),
      logger: { info: infoLogger, warn: vi.fn(), error: vi.fn() },
    });

    worker.start();
    expect(worker.isRunning).toBe(true);

    await worker.stop();
    expect(worker.isRunning).toBe(false);
    expect(infoLogger).toHaveBeenCalledWith("monitoring_worker_stopped");
  });
});

