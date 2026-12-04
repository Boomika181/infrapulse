import type {
  ActivityAction,
  Environment,
  ResourceStatus,
  ResourceType,
} from "../graphql/types";

export const STATUS_LABELS: Record<ResourceStatus, string> = {
  HEALTHY: "Healthy",
  WARNING: "Warning",
  CRITICAL: "Critical",
};

export const TYPE_LABELS: Record<ResourceType, string> = {
  COMPUTE: "Compute",
  DATABASE: "Database",
  STORAGE: "Storage",
  NETWORK: "Network",
  KUBERNETES: "Kubernetes",
};

export const ENVIRONMENT_LABELS: Record<Environment, string> = {
  PRODUCTION: "Production",
  STAGING: "Staging",
  DEVELOPMENT: "Development",
};

export const ACTION_LABELS: Record<ActivityAction, string> = {
  CREATED: "Created",
  STATUS_CHANGED: "Status Changed",
  HEALTH_CHECK: "Health Check",
  CONFIG_UPDATED: "Config Updated",
};

export function formatTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZoneName: "short",
  }).format(date);
}

export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "N/A";
  }
  return `${value.toFixed(1)}%`;
}

