export interface RetentionConfig {
  retentionDays: number;
  cleanupIntervalMs: number;
}

export const DEFAULT_RETENTION_CONFIG: RetentionConfig = {
  retentionDays: 7,
  cleanupIntervalMs: 3_600_000, // 1 hour
};

function parsePositiveNumber(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function loadRetentionConfig(
  env: NodeJS.ProcessEnv = process.env
): RetentionConfig {
  return {
    retentionDays: parsePositiveNumber(
      env.TELEMETRY_RETENTION_DAYS,
      DEFAULT_RETENTION_CONFIG.retentionDays
    ),
    cleanupIntervalMs: parsePositiveNumber(
      env.TELEMETRY_CLEANUP_INTERVAL_MS,
      DEFAULT_RETENTION_CONFIG.cleanupIntervalMs
    ),
  };
}

