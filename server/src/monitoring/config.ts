export interface ThresholdConfig {
  warningThreshold: number;
  criticalThreshold: number;
  warningRecoveryThreshold: number;
  criticalRecoveryThreshold: number;
  escalationConsecutive: number;
  recoveryConsecutive: number;
}

export interface MonitoringConfig extends ThresholdConfig {
  intervalMs: number;
}

export const DEFAULT_THRESHOLD_CONFIG: ThresholdConfig = {
  warningThreshold: 75,
  criticalThreshold: 90,
  warningRecoveryThreshold: 65,
  criticalRecoveryThreshold: 80,
  escalationConsecutive: 2,
  recoveryConsecutive: 2,
};

function parsePositiveNumber(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function loadMonitoringConfig(
  env: NodeJS.ProcessEnv = process.env
): MonitoringConfig {
  return {
    intervalMs: parsePositiveNumber(env.MONITOR_INTERVAL_MS, 15000),
    warningThreshold: parsePositiveNumber(
      env.MONITOR_WARNING_THRESHOLD,
      DEFAULT_THRESHOLD_CONFIG.warningThreshold
    ),
    criticalThreshold: parsePositiveNumber(
      env.MONITOR_CRITICAL_THRESHOLD,
      DEFAULT_THRESHOLD_CONFIG.criticalThreshold
    ),
    warningRecoveryThreshold: parsePositiveNumber(
      env.MONITOR_WARNING_RECOVERY_THRESHOLD,
      DEFAULT_THRESHOLD_CONFIG.warningRecoveryThreshold
    ),
    criticalRecoveryThreshold: parsePositiveNumber(
      env.MONITOR_CRITICAL_RECOVERY_THRESHOLD,
      DEFAULT_THRESHOLD_CONFIG.criticalRecoveryThreshold
    ),
    escalationConsecutive: Math.max(
      1,
      Math.floor(
        parsePositiveNumber(
          env.MONITOR_ESCALATION_CONSECUTIVE,
          DEFAULT_THRESHOLD_CONFIG.escalationConsecutive
        )
      )
    ),
    recoveryConsecutive: Math.max(
      1,
      Math.floor(
        parsePositiveNumber(
          env.MONITOR_RECOVERY_CONSECUTIVE,
          DEFAULT_THRESHOLD_CONFIG.recoveryConsecutive
        )
      )
    ),
  };
}

