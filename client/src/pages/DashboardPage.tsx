import { useQuery } from "@apollo/client";
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  Server,
} from "lucide-react";
import { Suspense, lazy } from "react";
import { Link } from "react-router-dom";
import { ActivityTimeline } from "../components/activity/ActivityTimeline";
import { ChartCard } from "../components/ui/ChartCard";

const StatusDistributionChart = lazy(() =>
  import("../components/dashboard/StatusDistributionChart").then((m) => ({
    default: m.StatusDistributionChart,
  }))
);
const ResourceTypeChart = lazy(() =>
  import("../components/dashboard/ResourceTypeChart").then((m) => ({
    default: m.ResourceTypeChart,
  }))
);
const EnvironmentBreakdownChart = lazy(() =>
  import("../components/dashboard/EnvironmentBreakdownChart").then((m) => ({
    default: m.EnvironmentBreakdownChart,
  }))
);
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { LoadingState } from "../components/ui/LoadingState";
import { StatCard } from "../components/ui/StatCard";
import { GET_DASHBOARD_STATS, GET_RECENT_ACTIVITY } from "../graphql/queries";
import type {
  GetDashboardStatsData,
  GetRecentActivityData,
  GetRecentActivityVariables,
} from "../graphql/types";
import { formatTimestamp } from "../utils/formatters";

const DASHBOARD_POLL_INTERVAL_MS = 15000;

export function DashboardPage() {
  const {
    data: statsData,
    loading: statsLoading,
    error: statsError,
    refetch: refetchStats,
  } = useQuery<GetDashboardStatsData>(GET_DASHBOARD_STATS, {
    pollInterval: DASHBOARD_POLL_INTERVAL_MS,
  });

  const {
    data: activityData,
    loading: activityLoading,
    error: activityError,
    refetch: refetchActivity,
  } = useQuery<GetRecentActivityData, GetRecentActivityVariables>(
    GET_RECENT_ACTIVITY,
    {
      variables: { limit: 6 },
      pollInterval: DASHBOARD_POLL_INTERVAL_MS,
    }
  );

  const stats = statsData?.dashboardStats;
  const activities = activityData?.recentActivity ?? [];

  const handleRefreshAll = () => {
    void refetchStats();
    void refetchActivity();
  };

  const healthyPct =
    stats && stats.totalResources > 0
      ? `${Math.round((stats.healthyResources / stats.totalResources) * 100)}% of fleet`
      : "No resources monitored";

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      {statsLoading && !stats ? (
        <LoadingState variant="cards" label="Loading dashboard statistics..." />
      ) : statsError && !stats ? (
        <ErrorState
          title="Failed to load dashboard statistics"
          message={statsError.message}
          onRetry={() => void refetchStats()}
        />
      ) : stats ? (
        <>
          {/* Simulated Monitoring Status Bar */}
          <section
            aria-label="Monitoring engine status"
            className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-2xs sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
              <div className="flex items-center gap-2 font-medium text-slate-800">
                <span
                  className={`h-2 w-2 rounded-full ${
                    stats.lastMonitoringCheckAt
                      ? "bg-emerald-500"
                      : "bg-slate-400"
                  }`}
                  aria-hidden="true"
                />
                <Activity className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                <span>Simulated Monitoring Engine</span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>
                  Last check:{" "}
                  <strong className="font-mono font-medium text-slate-800">
                    {stats.lastMonitoringCheckAt
                      ? formatTimestamp(stats.lastMonitoringCheckAt)
                      : "No readings yet"}
                  </strong>
                </span>
              </span>
              <span className="text-slate-500">
                Persisted readings:{" "}
                <strong className="font-mono font-medium text-slate-700">
                  {stats.telemetryReadingsCount}
                </strong>
              </span>
            </div>

            <button
              type="button"
              onClick={handleRefreshAll}
              className="inline-flex items-center gap-1.5 self-start rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:self-auto cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </button>
          </section>

          <section
            aria-label="Infrastructure key metrics"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            <StatCard
              label="Total Resources"
              value={stats.totalResources}
              subtitle="Monitored across all regions"
              icon={Server}
              tone="neutral"
            />
            <StatCard
              label="Healthy"
              value={stats.healthyResources}
              subtitle={healthyPct}
              icon={CheckCircle2}
              tone="healthy"
            />
            <StatCard
              label="Warning"
              value={stats.warningResources}
              subtitle="Elevated utilization or lag"
              icon={AlertTriangle}
              tone="warning"
            />
            <StatCard
              label="Critical"
              value={stats.criticalResources}
              subtitle="Immediate attention required"
              icon={AlertOctagon}
              tone="critical"
            />
          </section>

          {/* Charts */}
          <Suspense
            fallback={
              <LoadingState variant="spinner" label="Loading charts..." />
            }
          >
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <StatusDistributionChart
                data={stats.byStatus}
                total={stats.totalResources}
              />
              <ResourceTypeChart data={stats.byType} />
            </div>
          </Suspense>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <Suspense
                fallback={
                  <LoadingState variant="spinner" label="Loading chart..." />
                }
              >
                <EnvironmentBreakdownChart data={stats.byEnvironment} />
              </Suspense>
            </div>

            <div className="lg:col-span-7">
              <ChartCard
                title="Recent Activity"
                subtitle="Latest status transitions and infrastructure events"
                action={
                  <Link
                    to="/activity"
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800"
                  >
                    View all
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                }
              >
                {activityLoading && activities.length === 0 ? (
                  <LoadingState variant="spinner" label="Loading recent activity..." />
                ) : activityError && activities.length === 0 ? (
                  <ErrorState
                    title="Failed to load recent activity"
                    message={activityError.message}
                    onRetry={() => void refetchActivity()}
                  />
                ) : activities.length === 0 ? (
                  <EmptyState
                    title="No activity recorded yet"
                    description="Infrastructure events will appear here when resources are created or updated."
                  />
                ) : (
                  <ActivityTimeline events={activities} />
                )}
              </ChartCard>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

