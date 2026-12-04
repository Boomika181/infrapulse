import { Activity } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TelemetryReading } from "../../graphql/types";
import { formatTimestamp } from "../../utils/formatters";
import { ChartCard } from "../ui/ChartCard";
import { EmptyState } from "../ui/EmptyState";
import { ErrorState } from "../ui/ErrorState";
import { LoadingState } from "../ui/LoadingState";

interface TelemetryHistoryChartsProps {
  readings: TelemetryReading[];
  loading: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

function formatShortTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

export function TelemetryHistoryCharts({
  readings,
  loading,
  errorMessage,
  onRetry,
}: TelemetryHistoryChartsProps) {
  if (loading && readings.length === 0) {
    return (
      <LoadingState
        variant="spinner"
        label="Loading simulated telemetry history..."
      />
    );
  }

  if (errorMessage && readings.length === 0) {
    return (
      <ErrorState
        title="Failed to load telemetry history"
        message={errorMessage}
        onRetry={onRetry}
      />
    );
  }

  if (readings.length === 0) {
    return (
      <EmptyState
        title="No simulated telemetry history yet"
        description="Start the InfraPulse monitoring worker (npm run monitor) to collect simulated CPU and memory time-series readings."
      />
    );
  }

  const chartData = readings.map((r) => ({
    time: formatShortTime(r.recordedAt),
    fullTime: formatTimestamp(r.recordedAt),
    cpuUsage: r.cpuUsage,
    memoryUsage: r.memoryUsage,
  }));

  const latest = readings[readings.length - 1];

  const badge = (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700">
      <Activity className="h-3 w-3" aria-hidden="true" />
      Simulated Telemetry
    </span>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          Showing latest{" "}
          <strong className="font-semibold text-slate-700">
            {readings.length}
          </strong>{" "}
          simulated readings (Warning ≥ 75%, Critical ≥ 90%)
        </span>
        <span className="font-mono text-slate-600">
          Latest sample: {formatTimestamp(latest.recordedAt)}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCard
          title="CPU Utilization History (%)"
          subtitle="Simulated CPU trend with warning (75%) and critical (90%) thresholds"
          action={badge}
        >
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
                />
                <XAxis
                  dataKey="time"
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  axisLine={{ stroke: "#e2e8f0" }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  labelFormatter={(_label, payload) =>
                    payload?.[0]?.payload?.fullTime ?? ""
                  }
                  formatter={(value: number) => [`${value.toFixed(1)}%`, "CPU"]}
                  contentStyle={{
                    backgroundColor: "#ffffff",
                    borderColor: "#e2e8f0",
                    borderRadius: "6px",
                    fontSize: "12px",
                  }}
                />
                <ReferenceLine
                  y={75}
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  strokeWidth={1.2}
                />
                <ReferenceLine
                  y={90}
                  stroke="#e11d48"
                  strokeDasharray="4 4"
                  strokeWidth={1.2}
                />
                <Line
                  type="monotone"
                  dataKey="cpuUsage"
                  stroke="#2563eb"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: "#2563eb" }}
                  activeDot={{ r: 4 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Memory Utilization History (%)"
          subtitle="Simulated memory trend with warning (75%) and critical (90%) thresholds"
          action={badge}
        >
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
                />
                <XAxis
                  dataKey="time"
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  axisLine={{ stroke: "#e2e8f0" }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  labelFormatter={(_label, payload) =>
                    payload?.[0]?.payload?.fullTime ?? ""
                  }
                  formatter={(value: number) => [
                    `${value.toFixed(1)}%`,
                    "Memory",
                  ]}
                  contentStyle={{
                    backgroundColor: "#ffffff",
                    borderColor: "#e2e8f0",
                    borderRadius: "6px",
                    fontSize: "12px",
                  }}
                />
                <ReferenceLine
                  y={75}
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  strokeWidth={1.2}
                />
                <ReferenceLine
                  y={90}
                  stroke="#e11d48"
                  strokeDasharray="4 4"
                  strokeWidth={1.2}
                />
                <Line
                  type="monotone"
                  dataKey="memoryUsage"
                  stroke="#4f46e5"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: "#4f46e5" }}
                  activeDot={{ r: 4 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>
    </div>
  );
}

