import "dotenv/config";
import { prisma } from "./db/prisma.js";
import { loadMonitoringConfig } from "./monitoring/config.js";
import { MonitoringWorker } from "./monitoring/monitoringWorker.js";
import { createStructuredLogger } from "./utils/logger.js";

// Unique PostgreSQL session advisory lock key for InfraPulse monitoring worker
const WORKER_LOCK_KEY = 74829104;
const logger = createStructuredLogger("monitoring-worker");

async function acquireWorkerLock(): Promise<boolean> {
  const result = await prisma.$queryRaw<Array<{ locked: boolean }>>`
    SELECT pg_try_advisory_lock(${WORKER_LOCK_KEY}) AS locked
  `;
  return Boolean(result[0]?.locked);
}

async function releaseWorkerLock(): Promise<void> {
  try {
    await prisma.$queryRaw`SELECT pg_advisory_unlock(${WORKER_LOCK_KEY})`;
    logger.info("advisory_lock_released", { lockKey: WORKER_LOCK_KEY });
  } catch {
    // Connection may already be closing
  }
}

async function main() {
  const acquired = await acquireWorkerLock();
  if (!acquired) {
    logger.warn("duplicate_worker_blocked", {
      lockKey: WORKER_LOCK_KEY,
      message: "Another InfraPulse monitoring worker instance is already running.",
    });
    await prisma.$disconnect();
    process.exit(0);
  }

  logger.info("advisory_lock_acquired", { lockKey: WORKER_LOCK_KEY });

  const config = loadMonitoringConfig();
  const worker = new MonitoringWorker({ prisma, config, logger });
  worker.start();

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info("shutdown_signal_received", { signal });
    await worker.stop();
    await releaseWorkerLock();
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
  await releaseWorkerLock();
  await prisma.$disconnect();
  process.exit(1);
});
