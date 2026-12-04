import { useQuery } from "@apollo/client";
import { useState } from "react";
import { ActivityTimeline } from "../components/activity/ActivityTimeline";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { LoadingState } from "../components/ui/LoadingState";
import { GET_RECENT_ACTIVITY } from "../graphql/queries";
import type {
  GetRecentActivityData,
  GetRecentActivityVariables,
} from "../graphql/types";

const LIMIT_OPTIONS = [10, 25, 50];

export function ActivityPage() {
  const [limit, setLimit] = useState<number>(25);

  const { data, loading, error, refetch } = useQuery<
    GetRecentActivityData,
    GetRecentActivityVariables
  >(GET_RECENT_ACTIVITY, {
    variables: { limit },
  });

  const events = data?.recentActivity ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Audit &amp; Telemetry Stream
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Chronological log of resource creations, status transitions, and health checks
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="activity-limit"
            className="text-xs font-medium text-slate-600"
          >
            Show latest
          </label>
          <select
            id="activity-limit"
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
          >
            {LIMIT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option} events
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading && !data ? (
        <LoadingState variant="table" rows={6} label="Loading activity feed..." />
      ) : error && !data ? (
        <ErrorState
          title="Failed to load activity stream"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : events.length === 0 ? (
        <EmptyState
          title="No infrastructure activity recorded"
          description="Events will appear here as resources are registered or updated."
        />
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
          <ActivityTimeline events={events} showResourceLink />
        </div>
      )}
    </div>
  );
}

