import type { PrismaClient } from "@prisma/client";
import {
  createStructuredLogger,
  type StructuredLogger,
} from "../utils/logger.js";
import {
  loadRetentionConfig,
  type RetentionConfig,
} from "./retentionConfig.js";

const MS_PER_DAY = 86_400_000;

export interface CleanupCycleResult {
  skipped: boolean;
  deletedCount: number;
  cutoff: Date;
  durationMs: number;
  error: string | null;
}

export interface TelemetryCleanupServiceOptions {
  prisma: PrismaClient;
  config?: RetentionConfig;
  logger?: StructuredLogger;
}

/**
 * Periodically prunes expired TelemetryReading rows older than
 * TELEMETRY_RETENTION_DAYS. Never deletes Resource or ActivityEvent rows.
 */
export class TelemetryCleanupService {
  private readonly prisma: PrismaClient;
  private readonly config: RetentionConfig;
  private readonly logger: StructuredLogger;

  private timer: NodeJS.Timeout | null = null;
  private started = false;
  private cycleInFlight: Promise<CleanupCycleResult> | null = null;

  constructor(options: TelemetryCleanupServiceOptions) {
    this.prisma = options.prisma;
    this.config = options.config ?? loadRetentionConfig();
    this.logger =
      options.logger ?? createStructuredLogger("telemetry-cleanup-worker");
  }

  get isRunning(): boolean {
    return this.started;
  }

  async runCleanup(now: Date = new Date()): Promise<CleanupCycleResult> {
    const cutoff = new Date(
      now.getTime() - this.config.retentionDays * MS_PER_DAY
    );

    if (this.cycleInFlight) {
      this.logger.warn("cleanup_cycle_skipped", {
        reason: "previous_cycle_in_flight",
      });
      return {
        skipped: true,
        deletedCount: 0,
        cutoff,
        durationMs: 0,
        error: null,
      };
    }

    const execute = async (): Promise<CleanupCycleResult> => {
      const startMs = Date.now();
      try {
        const result = await this.prisma.telemetryReading.deleteMany({
          where: {
            recordedAt: {
              lt: cutoff,
            },
          },
        });

        const durationMs = Date.now() - startMs;
        this.logger.info("cleanup_cycle_completed", {
          deletedCount: result.count,
          retentionDays: this.config.retentionDays,
          cutoff: cutoff.toISOString(),
          durationMs,
        });

        return {
          skipped: false,
          deletedCount: result.count,
          cutoff,
          durationMs,
          error: null,
        };
      } catch (err) {
        const durationMs = Date.now() - startMs;
        const message = err instanceof Error ? err.message : String(err);
        this.logger.error("cleanup_cycle_failed", {
          retentionDays: this.config.retentionDays,
          cutoff: cutoff.toISOString(),
          durationMs,
          error: message,
        });

        return {
          skipped: false,
          deletedCount: 0,
          cutoff,
          durationMs,
          error: message,
        };
      }
    };

    const promise = execute().finally(() => {
      this.cycleInFlight = null;
    });
    this.cycleInFlight = promise;
    return promise;
  }

  start(): void {
    if (this.started) {
      this.logger.warn("cleanup_worker_already_started");
      return;
    }

    this.started = true;
    this.logger.info("cleanup_worker_started", {
      retentionDays: this.config.retentionDays,
      cleanupIntervalMs: this.config.cleanupIntervalMs,
    });

    const tick = () => {
      void this.runCleanup();
    };

    tick();
    this.timer = setInterval(tick, this.config.cleanupIntervalMs);
  }

  async stop(): Promise<void> {
    if (!this.started) {
      return;
    }
    this.started = false;

    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }

    if (this.cycleInFlight) {
      await this.cycleInFlight;
    }

    this.logger.info("cleanup_worker_stopped");
  }
}

