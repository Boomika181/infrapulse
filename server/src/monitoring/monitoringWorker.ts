import { ActivityAction, type PrismaClient } from "@prisma/client";
import {
  createStructuredLogger,
  type StructuredLogger,
} from "../utils/logger.js";
import {
  loadMonitoringConfig,
  type MonitoringConfig,
} from "./config.js";
import {
  RealisticTelemetryGenerator,
  type TelemetryGenerator,
} from "./telemetryGenerator.js";
import { evaluateStatusTransition } from "./thresholdEvaluator.js";

export interface MonitoringCycleResult {
  skipped: boolean;
  processedResources: number;
  failedResources: number;
  statusTransitions: number;
  errors: number;
  durationMs: number;
  recordedAt: Date;
}

export interface MonitoringWorkerOptions {
  prisma: PrismaClient;
  config?: MonitoringConfig;
  generator?: TelemetryGenerator;
  logger?: StructuredLogger;
}

export class MonitoringWorker {
  private readonly prisma: PrismaClient;
  private readonly config: MonitoringConfig;
  private readonly generator: TelemetryGenerator;
  private readonly logger: StructuredLogger;

  private timer: NodeJS.Timeout | null = null;
  private started = false;
  private cycleInFlight: Promise<MonitoringCycleResult> | null = null;

  constructor(options: MonitoringWorkerOptions) {
    this.prisma = options.prisma;
    this.config = options.config ?? loadMonitoringConfig();
    this.generator = options.generator ?? new RealisticTelemetryGenerator();
    this.logger =
      options.logger ?? createStructuredLogger("monitoring-worker");
  }

  get isRunning(): boolean {
    return this.started;
  }

  async runCycle(now: Date = new Date()): Promise<MonitoringCycleResult> {
    if (this.cycleInFlight) {
      this.logger.warn("monitoring_cycle_skipped", {
        reason: "previous_cycle_in_flight",
      });
      return {
        skipped: true,
        processedResources: 0,
        failedResources: 0,
        statusTransitions: 0,
        errors: 0,
        durationMs: 0,
        recordedAt: now,
      };
    }

    const execute = async (): Promise<MonitoringCycleResult> => {
      const startMs = Date.now();
      let processedResources = 0;
      let failedResources = 0;
      let statusTransitions = 0;
      let errors = 0;

      const windowSize = Math.max(
        this.config.escalationConsecutive,
        this.config.recoveryConsecutive
      );

      let resources;
      try {
        resources = await this.prisma.resource.findMany({
          select: {
            id: true,
            name: true,
            type: true,
            environment: true,
            status: true,
            cpuUsage: true,
            memoryUsage: true,
          },
          orderBy: { id: "asc" },
        });
      } catch (error) {
        const durationMs = Date.now() - startMs;
        this.logger.error("monitoring_cycle_query_failed", {
          durationMs,
          error: error instanceof Error ? error.message : String(error),
        });
        return {
          skipped: false,
          processedResources: 0,
          failedResources: 0,
          statusTransitions: 0,
          errors: 1,
          durationMs,
          recordedAt: now,
        };
      }

      for (const resource of resources) {
        try {
          const sample = this.generator.nextReading(resource);

          const transitioned = await this.prisma.$transaction(async (tx) => {
            await tx.telemetryReading.create({
              data: {
                resourceId: resource.id,
                cpuUsage: sample.cpuUsage,
                memoryUsage: sample.memoryUsage,
                recordedAt: now,
              },
            });

            const recentReadings = await tx.telemetryReading.findMany({
              where: { resourceId: resource.id },
              orderBy: { recordedAt: "desc" },
              take: windowSize,
              select: { cpuUsage: true, memoryUsage: true },
            });

            const evaluation = evaluateStatusTransition(
              resource.status,
              recentReadings,
              this.config
            );

            await tx.resource.update({
              where: { id: resource.id },
              data: {
                cpuUsage: sample.cpuUsage,
                memoryUsage: sample.memoryUsage,
                lastCheckedAt: now,
                ...(evaluation.changed ? { status: evaluation.nextStatus } : {}),
              },
            });

            if (evaluation.changed && evaluation.reason) {
              await tx.activityEvent.create({
                data: {
                  resourceId: resource.id,
                  action: ActivityAction.STATUS_CHANGED,
                  previousStatus: resource.status,
                  newStatus: evaluation.nextStatus,
                  message: evaluation.reason,
                  actor: "monitoring-simulator",
                  createdAt: now,
                },
              });
              return true;
            }

            return false;
          });

          processedResources += 1;
          if (transitioned) {
            statusTransitions += 1;
          }
        } catch (error) {
          failedResources += 1;
          errors += 1;
          this.logger.error("resource_monitoring_failed", {
            resourceId: resource.id,
            resourceName: resource.name,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }

      const durationMs = Date.now() - startMs;
      this.logger.info("monitoring_cycle_completed", {
        processedResources,
        failedResources,
        statusTransitions,
        errors,
        durationMs,
        recordedAt: now.toISOString(),
      });

      return {
        skipped: false,
        processedResources,
        failedResources,
        statusTransitions,
        errors,
        durationMs,
        recordedAt: now,
      };
    };

    const promise = execute().finally(() => {
      this.cycleInFlight = null;
    });
    this.cycleInFlight = promise;
    return promise;
  }

  start(): void {
    if (this.started) {
      this.logger.warn("monitoring_worker_already_started");
      return;
    }

    this.started = true;
    this.logger.info("monitoring_worker_started", {
      intervalMs: this.config.intervalMs,
      warningThreshold: this.config.warningThreshold,
      criticalThreshold: this.config.criticalThreshold,
      warningRecoveryThreshold: this.config.warningRecoveryThreshold,
      criticalRecoveryThreshold: this.config.criticalRecoveryThreshold,
      escalationConsecutive: this.config.escalationConsecutive,
      recoveryConsecutive: this.config.recoveryConsecutive,
    });

    const tick = () => {
      void this.runCycle();
    };

    tick();
    this.timer = setInterval(tick, this.config.intervalMs);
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
      this.logger.info("monitoring_worker_draining_cycle");
      await this.cycleInFlight;
    }

    this.logger.info("monitoring_worker_stopped");
  }
}
