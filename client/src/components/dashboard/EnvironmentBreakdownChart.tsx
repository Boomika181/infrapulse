import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Environment, EnvironmentBreakdown } from "../../graphql/types";
import { ENVIRONMENT_LABELS } from "../../utils/formatters";
import { ChartCard } from "../ui/ChartCard";

interface EnvironmentBreakdownChartProps {
  data: EnvironmentBreakdown[];
}

const ENV_COLORS: Record<Environment, string> = {
  PRODUCTION: "#1e3a8a",
  STAGING: "#2563eb",
  DEVELOPMENT: "#64748b",
};

export function EnvironmentBreakdownChart({
  data,
}: EnvironmentBreakdownChartProps) {
  const chartData = data.map((item) => ({
    environment: item.environment,
    name: ENVIRONMENT_LABELS[item.environment],
    count: item.count,
    color: ENV_COLORS[item.environment],
  }));

  return (
    <ChartCard
      title="Environment Breakdown"
      subtitle="Deployment footprint across environments"
    >
      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 8, right: 16, left: 12, bottom: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              horizontal={false}
              stroke="#e2e8f0"
            />
            <XAxis
              type="number"
              allowDecimals={false}
              tick={{ fill: "#64748b", fontSize: 12 }}
              axisLine={{ stroke: "#e2e8f0" }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={92}
              tick={{ fill: "#334155", fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "#f1f5f9" }}
              contentStyle={{
                backgroundColor: "#ffffff",
                borderColor: "#e2e8f0",
                borderRadius: "6px",
                fontSize: "12px",
              }}
            />
            <Bar
              dataKey="count"
              name="Resources"
              radius={[0, 4, 4, 0]}
              maxBarSize={28}
            >
              {chartData.map((entry) => (
                <Cell key={entry.environment} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

