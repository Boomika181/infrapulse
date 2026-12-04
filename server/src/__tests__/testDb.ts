import "dotenv/config";
import { execSync } from "node:child_process";
import {
  ActivityAction,
  Environment,
  PrismaClient,
  ResourceStatus,
  ResourceType,
} from "@prisma/client";

export function getIsolatedTestDatabaseUrl(): string {
  if (process.env.TEST_DATABASE_URL) {
    const url = process.env.TEST_DATABASE_URL;
    if (!url.includes("schema=test") && !url.includes("_test")) {
      throw new Error(
        "Refusing to run tests: TEST_DATABASE_URL must target an isolated test schema (?schema=test) or test database (*_test)."
      );
    }
    return url;
  }

  const baseUrl = process.env.DATABASE_URL;
  if (!baseUrl) {
    throw new Error("DATABASE_URL or TEST_DATABASE_URL must be set to run integration tests.");
  }

  const parsed = new URL(baseUrl);
  parsed.searchParams.set("schema", "test");
  return parsed.toString();
}

export function syncTestSchema(testDatabaseUrl: string): void {
  execSync("npx prisma db push --skip-generate", {
    stdio: "pipe",
    env: {
      ...process.env,
      DATABASE_URL: testDatabaseUrl,
    },
  });
}

export function createTestPrismaClient(testDatabaseUrl: string): PrismaClient {
  return new PrismaClient({
    datasources: {
      db: { url: testDatabaseUrl },
    },
  });
}

export async function resetAndSeedTestDb(prisma: PrismaClient): Promise<void> {
  await prisma.telemetryReading.deleteMany();
  await prisma.activityEvent.deleteMany();
  await prisma.resource.deleteMany();
  await prisma.user.deleteMany();

  await prisma.resource.createMany({
    data: [
      {
        id: "test-res-1",
        name: "prod-api-cluster-01",
        type: ResourceType.KUBERNETES,
        status: ResourceStatus.HEALTHY,
        environment: Environment.PRODUCTION,
        region: "us-east-1",
        provider: "AWS",
        ipAddress: "10.0.1.10",
        cpuUsage: 35.5,
        memoryUsage: 54.0,
        uptimePercent: 99.98,
        description: "Primary API cluster",
        createdAt: new Date("2026-12-01T10:00:00Z"),
        lastCheckedAt: new Date("2026-12-04T12:00:00Z"),
      },
      {
        id: "test-res-2",
        name: "prod-pg-primary",
        type: ResourceType.DATABASE,
        status: ResourceStatus.WARNING,
        environment: Environment.PRODUCTION,
        region: "eu-west-1",
        provider: "AWS",
        ipAddress: "10.0.2.20",
        cpuUsage: 79.2,
        memoryUsage: 82.4,
        uptimePercent: 99.7,
        description: "Primary production PostgreSQL cluster",
        createdAt: new Date("2026-12-02T10:00:00Z"),
        lastCheckedAt: new Date("2026-12-04T12:05:00Z"),
      },
      {
        id: "test-res-3",
        name: "stg-ingest-worker",
        type: ResourceType.COMPUTE,
        status: ResourceStatus.CRITICAL,
        environment: Environment.STAGING,
        region: "us-west-2",
        provider: "GCP",
        ipAddress: "10.1.3.30",
        cpuUsage: 96.4,
        memoryUsage: 93.1,
        uptimePercent: 97.5,
        description: "Telemetry ingestion worker in staging",
        createdAt: new Date("2026-12-03T10:00:00Z"),
        lastCheckedAt: new Date("2026-12-04T12:10:00Z"),
      },
      {
        id: "test-res-4",
        name: "dev-object-vault",
        type: ResourceType.STORAGE,
        status: ResourceStatus.HEALTHY,
        environment: Environment.DEVELOPMENT,
        region: "ap-south-1",
        provider: "Azure",
        ipAddress: "10.2.4.40",
        cpuUsage: 12.0,
        memoryUsage: 25.0,
        uptimePercent: 99.95,
        description: "Developer object storage bucket",
        createdAt: new Date("2026-12-04T10:00:00Z"),
        lastCheckedAt: new Date("2026-12-04T12:15:00Z"),
      },
    ],
  });

  await prisma.activityEvent.createMany({
    data: [
      {
        id: "test-evt-1",
        resourceId: "test-res-1",
        action: ActivityAction.CREATED,
        previousStatus: null,
        newStatus: ResourceStatus.HEALTHY,
        message: "Initial cluster provisioning completed.",
        actor: "terraform",
        createdAt: new Date("2026-12-04T11:00:00Z"),
      },
      {
        id: "test-evt-2",
        resourceId: "test-res-3",
        action: ActivityAction.STATUS_CHANGED,
        previousStatus: ResourceStatus.WARNING,
        newStatus: ResourceStatus.CRITICAL,
        message: "CPU saturation exceeded 95% threshold.",
        actor: "alertmanager",
        createdAt: new Date("2026-12-04T12:00:00Z"),
      },
    ],
  });
}

