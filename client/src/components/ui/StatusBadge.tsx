import type { ResourceStatus } from "../../graphql/types";
import { STATUS_LABELS } from "../../utils/formatters";

interface StatusBadgeProps {
  status: ResourceStatus;
  size?: "sm" | "md";
}

const STATUS_STYLES: Record<
  ResourceStatus,
  { badge: string; dot: string }
> = {
  HEALTHY: {
    badge: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
    dot: "bg-emerald-500",
  },
  WARNING: {
    badge: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/25",
    dot: "bg-amber-500",
  },
  CRITICAL: {
    badge: "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/25",
    dot: "bg-rose-500",
  },
};

export function StatusBadge({ status, size = "md" }: StatusBadgeProps) {
  const styles = STATUS_STYLES[status];
  const sizeClasses =
    size === "sm" ? "px-2 py-0.5 text-xs gap-1.5" : "px-2.5 py-1 text-xs gap-1.5";

  return (
    <span
      className={`inline-flex items-center rounded-full font-medium whitespace-nowrap ${sizeClasses} ${styles.badge}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${styles.dot}`}
        aria-hidden="true"
      />
      {STATUS_LABELS[status]}
    </span>
  );
}

