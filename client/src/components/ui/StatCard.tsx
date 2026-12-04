import type { LucideIcon } from "lucide-react";

type StatTone = "neutral" | "healthy" | "warning" | "critical";

interface StatCardProps {
  label: string;
  value: number;
  subtitle?: string;
  icon: LucideIcon;
  tone?: StatTone;
}

const TONE_STYLES: Record<StatTone, { iconBg: string; iconColor: string; valueColor: string }> = {
  neutral: {
    iconBg: "bg-blue-50",
    iconColor: "text-blue-600",
    valueColor: "text-slate-900",
  },
  healthy: {
    iconBg: "bg-emerald-50",
    iconColor: "text-emerald-600",
    valueColor: "text-slate-900",
  },
  warning: {
    iconBg: "bg-amber-50",
    iconColor: "text-amber-600",
    valueColor: "text-slate-900",
  },
  critical: {
    iconBg: "bg-rose-50",
    iconColor: "text-rose-600",
    valueColor: "text-rose-700",
  },
};

export function StatCard({
  label,
  value,
  subtitle,
  icon: Icon,
  tone = "neutral",
}: StatCardProps) {
  const styles = TONE_STYLES[tone];

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            {label}
          </p>
          <p
            className={`mt-2 text-2xl font-semibold tabular-nums tracking-tight ${styles.valueColor}`}
          >
            {value}
          </p>
        </div>
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${styles.iconBg}`}
        >
          <Icon className={`h-4.5 w-4.5 ${styles.iconColor}`} aria-hidden="true" />
        </div>
      </div>
      {subtitle && <p className="mt-2.5 text-xs text-slate-500">{subtitle}</p>}
    </div>
  );
}

