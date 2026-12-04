import "dotenv/config";
import { prisma } from "./db/prisma.js";
import { loadRetentionConfig } from "./maintenance/retentionConfig.js";
import { TelemetryCleanupService } from "./maintenance/telemetryCleanupService.js";
import { createStructuredLogger } from "./utils/logger.js";

const CLEANUP_LOCK_KEY = 74829105;
const logger = createStructuredLogger("telemetry-cleanup-worker");

async function acquireCleanupLock(): Promise<boolean> {
  const result = await prisma.$queryRaw<Array<{ locked: boolean }>>`
    SELECT pg_try_advisory_lock(${CLEANUP_LOCK_KEY}) AS locked
  `;
  return Boolean(result[0]?.locked);
}

async function releaseCleanupLock(): Promise<void> {
  try {
    await prisma.$queryRaw`SELECT pg_advisory_unlock(${CLEANUP_LOCK_KEY})`;
    logger.info("advisory_lock_released", { lockKey: CLEANUP_LOCK_KEY });
  } catch {
    // Connection may already be closing
  }
}

async function main() {
  const acquired = await acquireCleanupLock();
  if (!acquired) {
    logger.warn("duplicate_worker_blocked", {
      lockKey: CLEANUP_LOCK_KEY,
      message: "Another telemetry cleanup worker is already running.",
    });
    await prisma.$disconnect();
    process.exit(0);
  }

  logger.info("advisory_lock_acquired", { lockKey: CLEANUP_LOCK_KEY });

  const config = loadRetentionConfig();
  const cleanupService = new TelemetryCleanupService({ prisma, config, logger });
  cleanupService.start();

  const shutdown = async (signal: string) => {
    logger.info("shutdown_signal_received", { signal });
    await cleanupService.stop();
    await releaseCleanupLock();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch(async (error) => {
  logger.error("worker_fatal_error", {
    error: error instanceof Error ? error.message : String(error),
  });
  await releaseCleanupLock();
  await prisma.$disconnect();
  process.exit(1);
});

