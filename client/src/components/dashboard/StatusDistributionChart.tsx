import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { ResourceStatus, StatusBreakdown } from "../../graphql/types";
import { STATUS_LABELS } from "../../utils/formatters";
import { ChartCard } from "../ui/ChartCard";

interface StatusDistributionChartProps {
  data: StatusBreakdown[];
  total: number;
}

const STATUS_COLORS: Record<ResourceStatus, string> = {
  HEALTHY: "#10b981",
  WARNING: "#f59e0b",
  CRITICAL: "#e11d48",
};

export function StatusDistributionChart({
  data,
  total,
}: StatusDistributionChartProps) {
  const chartData = data.map((item) => ({
    status: item.status,
    name: STATUS_LABELS[item.status],
    count: item.count,
    color: STATUS_COLORS[item.status],
  }));

  return (
    <ChartCard
      title="Status Distribution"
      subtitle="Current health posture across all monitored resources"
    >
      <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="count"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={52}
                outerRadius={78}
                paddingAngle={2}
                stroke="#ffffff"
                strokeWidth={2}
              >
                {chartData.map((entry) => (
                  <Cell key={entry.status} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: "#ffffff",
                  borderColor: "#e2e8f0",
                  borderRadius: "6px",
                  fontSize: "12px",
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <ul className="space-y-3">
          {chartData.map((entry) => {
            const pct = total > 0 ? Math.round((entry.count / total) * 100) : 0;
            return (
              <li
                key={entry.status}
                className="flex items-center justify-between text-sm"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: entry.color }}
                    aria-hidden="true"
                  />
                  <span className="font-medium text-slate-700">{entry.name}</span>
                </div>
                <div className="flex items-baseline gap-2 tabular-nums">
                  <span className="font-semibold text-slate-900">
                    {entry.count}
                  </span>
                  <span className="w-9 text-right text-xs text-slate-500">
                    {pct}%
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </ChartCard>
  );
}

