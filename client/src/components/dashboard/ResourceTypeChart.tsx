import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TypeBreakdown } from "../../graphql/types";
import { TYPE_LABELS } from "../../utils/formatters";
import { ChartCard } from "../ui/ChartCard";

interface ResourceTypeChartProps {
  data: TypeBreakdown[];
}

export function ResourceTypeChart({ data }: ResourceTypeChartProps) {
  const chartData = data.map((item) => ({
    name: TYPE_LABELS[item.type],
    count: item.count,
  }));

  return (
    <ChartCard
      title="Resources by Type"
      subtitle="Inventory count grouped by infrastructure category"
    >
      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="#e2e8f0"
            />
            <XAxis
              dataKey="name"
              tick={{ fill: "#64748b", fontSize: 12 }}
              axisLine={{ stroke: "#e2e8f0" }}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fill: "#64748b", fontSize: 12 }}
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
              fill="#2563eb"
              radius={[4, 4, 0, 0]}
              maxBarSize={42}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

