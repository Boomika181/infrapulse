import { ResourceStatus } from "@prisma/client";
import {
  DEFAULT_THRESHOLD_CONFIG,
  type ThresholdConfig,
} from "./config.js";

export interface TelemetrySample {
  cpuUsage: number;
  memoryUsage: number;
}

export interface ThresholdEvaluationResult {
  nextStatus: ResourceStatus;
  changed: boolean;
  reason: string | null;
}

function peakUtilization(sample: TelemetrySample): number {
  return Math.max(sample.cpuUsage, sample.memoryUsage);
}

function describeDriver(sample: TelemetrySample, threshold: number): string {
  const cpuBreached = sample.cpuUsage >= threshold;
  const memBreached = sample.memoryUsage >= threshold;

  if (cpuBreached && memBreached) {
    return `CPU (${sample.cpuUsage.toFixed(1)}%) and Memory (${sample.memoryUsage.toFixed(1)}%)`;
  }
  if (cpuBreached) {
    return `CPU (${sample.cpuUsage.toFixed(1)}%, Memory ${sample.memoryUsage.toFixed(1)}%)`;
  }
  return `Memory (${sample.memoryUsage.toFixed(1)}%, CPU ${sample.cpuUsage.toFixed(1)}%)`;
}

/**
 * Evaluates whether a resource's operational status should transition based on
 * recent telemetry readings (ordered newest-first) using consecutive-reading
 * escalation and hysteresis recovery thresholds to prevent status flapping.
 */
export function evaluateStatusTransition(
  currentStatus: ResourceStatus,
  recentReadingsNewestFirst: TelemetrySample[],
  config: ThresholdConfig = DEFAULT_THRESHOLD_CONFIG
): ThresholdEvaluationResult {
  if (recentReadingsNewestFirst.length === 0) {
    return { nextStatus: currentStatus, changed: false, reason: null };
  }

  const latest = recentReadingsNewestFirst[0];
  const escWindow = recentReadingsNewestFirst.slice(0, config.escalationConsecutive);
  const recWindow = recentReadingsNewestFirst.slice(0, config.recoveryConsecutive);

  const hasEnoughForEscalation = escWindow.length >= config.escalationConsecutive;
  const hasEnoughForRecovery = recWindow.length >= config.recoveryConsecutive;

  // 1. Escalation to CRITICAL (from HEALTHY or WARNING)
  if (
    currentStatus !== ResourceStatus.CRITICAL &&
    hasEnoughForEscalation &&
    escWindow.every((r) => peakUtilization(r) >= config.criticalThreshold)
  ) {
    return {
      nextStatus: ResourceStatus.CRITICAL,
      changed: true,
      reason: `Simulated monitoring escalated status from ${currentStatus} to CRITICAL after ${config.escalationConsecutive} consecutive readings >= ${config.criticalThreshold}% (${describeDriver(latest, config.criticalThreshold)}).`,
    };
  }

  // 2. Escalation to WARNING (from HEALTHY)
  if (
    currentStatus === ResourceStatus.HEALTHY &&
    hasEnoughForEscalation &&
    escWindow.every((r) => peakUtilization(r) >= config.warningThreshold)
  ) {
    return {
      nextStatus: ResourceStatus.WARNING,
      changed: true,
      reason: `Simulated monitoring escalated status from HEALTHY to WARNING after ${config.escalationConsecutive} consecutive readings >= ${config.warningThreshold}% (${describeDriver(latest, config.warningThreshold)}).`,
    };
  }

  // 3. Recovery from CRITICAL (hysteresis: < 65% -> HEALTHY, < 80% -> WARNING)
  if (currentStatus === ResourceStatus.CRITICAL && hasEnoughForRecovery) {
    if (recWindow.every((r) => peakUtilization(r) < config.warningRecoveryThreshold)) {
      return {
        nextStatus: ResourceStatus.HEALTHY,
        changed: true,
        reason: `Simulated monitoring recovered status from CRITICAL to HEALTHY after ${config.recoveryConsecutive} consecutive readings below ${config.warningRecoveryThreshold}% (latest: CPU ${latest.cpuUsage.toFixed(1)}%, Memory ${latest.memoryUsage.toFixed(1)}%).`,
      };
    }

    if (recWindow.every((r) => peakUtilization(r) < config.criticalRecoveryThreshold)) {
      return {
        nextStatus: ResourceStatus.WARNING,
        changed: true,
        reason: `Simulated monitoring de-escalated status from CRITICAL to WARNING after ${config.recoveryConsecutive} consecutive readings below ${config.criticalRecoveryThreshold}% (latest: CPU ${latest.cpuUsage.toFixed(1)}%, Memory ${latest.memoryUsage.toFixed(1)}%).`,
      };
    }
  }

  // 4. Recovery from WARNING (hysteresis: < 65% -> HEALTHY)
  if (
    currentStatus === ResourceStatus.WARNING &&
    hasEnoughForRecovery &&
    recWindow.every((r) => peakUtilization(r) < config.warningRecoveryThreshold)
  ) {
    return {
      nextStatus: ResourceStatus.HEALTHY,
      changed: true,
      reason: `Simulated monitoring recovered status from WARNING to HEALTHY after ${config.recoveryConsecutive} consecutive readings below ${config.warningRecoveryThreshold}% (latest: CPU ${latest.cpuUsage.toFixed(1)}%, Memory ${latest.memoryUsage.toFixed(1)}%).`,
    };
  }

  return { nextStatus: currentStatus, changed: false, reason: null };
}

