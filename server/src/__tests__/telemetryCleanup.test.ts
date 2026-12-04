import type { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { TelemetryCleanupService } from "../maintenance/telemetryCleanupService.js";
import type { StructuredLogger } from "../utils/logger.js";
import {
  createTestPrismaClient,
  getIsolatedTestDatabaseUrl,
  resetAndSeedTestDb,
  syncTestSchema,
} from "./testDb.js";

function createSilentLogger(): StructuredLogger {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };
}

describe("TelemetryCleanupService", () => {
  let prisma: PrismaClient;

  beforeAll(() => {
    const testDatabaseUrl = getIsolatedTestDatabaseUrl();
    syncTestSchema(testDatabaseUrl);
    prisma = createTestPrismaClient(testDatabaseUrl);
  });

  beforeEach(async () => {
    await resetAndSeedTestDb(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("removes expired telemetry readings while preserving recent readings, resources, and activity events", async () => {
    const now = new Date("2026-12-04T18:00:00Z");
    const expired1 = new Date(now.getTime() - 10 * 86_400_000); // 10 days old
    const expired2 = new Date(now.getTime() - 8 * 86_400_000); // 8 days old
    const recent1 = new Date(now.getTime() - 2 * 86_400_000); // 2 days old
    const recent2 = new Date(now.getTime() - 60_000); // 1 minute old

    await prisma.telemetryReading.createMany({
      data: [
        { id: "old-1", resourceId: "test-res-1", cpuUsage: 40, memoryUsage: 50, recordedAt: expired1 },
        { id: "old-2", resourceId: "test-res-2", cpuUsage: 55, memoryUsage: 60, recordedAt: expired2 },
        { id: "new-1", resourceId: "test-res-1", cpuUsage: 45, memoryUsage: 52, recordedAt: recent1 },
        { id: "new-2", resourceId: "test-res-2", cpuUsage: 62, memoryUsage: 68, recordedAt: recent2 },
      ],
    });

    const logger = createSilentLogger();
    const service = new TelemetryCleanupService({
      prisma,
      config: { retentionDays: 7, cleanupIntervalMs: 60_000 },
      logger,
    });

    const result = await service.runCleanup(now);

    expect(result.skipped).toBe(false);
    expect(result.error).toBeNull();
    expect(result.deletedCount).toBe(2);

    const remainingReadings = await prisma.telemetryReading.findMany({
      orderBy: { id: "asc" },
    });
    expect(remainingReadings.map((r) => r.id)).toEqual(["new-1", "new-2"]);

    // Verify Resource and ActivityEvent tables remain completely intact
    expect(await prisma.resource.count()).toBe(4);
    expect(await prisma.activityEvent.count()).toBe(2);
    expect(logger.info).toHaveBeenCalledWith(
      "cleanup_cycle_completed",
      expect.objectContaining({ deletedCount: 2, retentionDays: 7 })
    );
  });

  it("handles database failures gracefully without throwing", async () => {
    const logger = createSilentLogger();
    const brokenPrisma = {
      telemetryReading: {
        deleteMany: vi.fn().mockRejectedValue(new Error("PostgreSQL connection reset")),
      },
    } as unknown as PrismaClient;

    const service = new TelemetryCleanupService({
      prisma: brokenPrisma,
      config: { retentionDays: 7, cleanupIntervalMs: 60_000 },
      logger,
    });

    const result = await service.runCleanup(new Date("2026-12-04T18:00:00Z"));
    expect(result.skipped).toBe(false);
    expect(result.deletedCount).toBe(0);
    expect(result.error).toBe("PostgreSQL connection reset");
    expect(logger.error).toHaveBeenCalledWith(
      "cleanup_cycle_failed",
      expect.objectContaining({ error: "PostgreSQL connection reset" })
    );
  });

  it("prevents overlapping concurrent cleanup executions", async () => {
    let releaseDelete!: () => void;
    const slowPrisma = {
      telemetryReading: {
        deleteMany: vi.fn(
          () =>
            new Promise<{ count: number }>((resolve) => {
              releaseDelete = () => resolve({ count: 3 });
            })
        ),
      },
    } as unknown as PrismaClient;

    const logger = createSilentLogger();
    const service = new TelemetryCleanupService({
      prisma: slowPrisma,
      config: { retentionDays: 7, cleanupIntervalMs: 60_000 },
      logger,
    });

    const firstRun = service.runCleanup();
    const secondRun = await service.runCleanup();

    expect(secondRun.skipped).toBe(true);
    expect(secondRun.deletedCount).toBe(0);
    expect(logger.warn).toHaveBeenCalledWith(
      "cleanup_cycle_skipped",
      expect.objectContaining({ reason: "previous_cycle_in_flight" })
    );

    releaseDelete();
    const firstResult = await firstRun;
    expect(firstResult.skipped).toBe(false);
    expect(firstResult.deletedCount).toBe(3);
  });
});

