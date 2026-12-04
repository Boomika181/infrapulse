import { useMutation, useQuery } from "@apollo/client";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Cpu,
  Globe,
  HardDrive,
  Layers,
  Network,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { Suspense, lazy, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { ActivityTimeline } from "../components/activity/ActivityTimeline";
import { ConfirmStatusDialog } from "../components/resources/ConfirmStatusDialog";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { LoadingState } from "../components/ui/LoadingState";
import { StatusBadge } from "../components/ui/StatusBadge";

const TelemetryHistoryCharts = lazy(() =>
  import("../components/resources/TelemetryHistoryCharts").then((m) => ({
    default: m.TelemetryHistoryCharts,
  }))
);
import { UPDATE_RESOURCE_STATUS } from "../graphql/mutations";
import {
  GET_DASHBOARD_STATS,
  GET_RECENT_ACTIVITY,
  GET_RESOURCE,
  GET_TELEMETRY_HISTORY,
} from "../graphql/queries";
import type {
  GetResourceData,
  GetResourceVariables,
  GetTelemetryHistoryData,
  GetTelemetryHistoryVariables,
  ResourceStatus,
  UpdateResourceStatusData,
  UpdateResourceStatusVariables,
} from "../graphql/types";
import {
  ENVIRONMENT_LABELS,
  STATUS_LABELS,
  TYPE_LABELS,
  formatPercent,
  formatTimestamp,
} from "../utils/formatters";

const STATUS_OPTIONS: ResourceStatus[] = ["HEALTHY", "WARNING", "CRITICAL"];
const MIN_MESSAGE_LENGTH = 5;
const DETAIL_POLL_INTERVAL_MS = 15000;

function UsageMeter({ label, value }: { label: string; value: number | null }) {
  const numeric = value ?? 0;
  const barColor =
    numeric >= 90
      ? "bg-rose-500"
      : numeric >= 75
        ? "bg-amber-500"
        : "bg-blue-600";

  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-600">{label}</span>
        <span className="font-mono font-semibold text-slate-900">
          {formatPercent(value)}
        </span>
      </div>
      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
        {value !== null ? (
          <div
            className={`h-full rounded-full transition-all ${barColor}`}
            style={{ width: `${Math.min(100, Math.max(0, numeric))}%` }}
          />
        ) : (
          <div className="h-full w-0" />
        )}
      </div>
    </div>
  );
}

export function ResourceDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const { isAdmin } = useAuth();

  const { data, loading, error, refetch } = useQuery<
    GetResourceData,
    GetResourceVariables
  >(GET_RESOURCE, {
    variables: { id },
    skip: !id,
    pollInterval: DETAIL_POLL_INTERVAL_MS,
  });

  const {
    data: telemetryData,
    loading: telemetryLoading,
    error: telemetryError,
    refetch: refetchTelemetry,
  } = useQuery<GetTelemetryHistoryData, GetTelemetryHistoryVariables>(
    GET_TELEMETRY_HISTORY,
    {
      variables: { resourceId: id, limit: 24 },
      skip: !id,
      pollInterval: DETAIL_POLL_INTERVAL_MS,
    }
  );

  const resource = data?.resource ?? null;
  const telemetryReadings = telemetryData?.telemetryHistory ?? [];

  const [selectedStatus, setSelectedStatus] = useState<ResourceStatus>("HEALTHY");
  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  useEffect(() => {
    if (resource) {
      setSelectedStatus(resource.status);
    }
  }, [resource]);

  const [updateStatus, { loading: updating }] = useMutation<
    UpdateResourceStatusData,
    UpdateResourceStatusVariables
  >(UPDATE_RESOURCE_STATUS, {
    refetchQueries: [
      { query: GET_DASHBOARD_STATS },
      { query: GET_RECENT_ACTIVITY, variables: { limit: 6 } },
      { query: GET_RECENT_ACTIVITY, variables: { limit: 25 } },
    ],
  });

  if (loading && !resource) {
    return (
      <LoadingState variant="detail" label="Loading resource details..." />
    );
  }

  if (error && !resource) {
    return (
      <ErrorState
        title="Failed to load resource details"
        message={error.message}
        onRetry={() => void refetch()}
      />
    );
  }

  if (!resource) {
    return (
      <EmptyState
        title="Resource not found"
        description={`No infrastructure resource exists with ID "${id}".`}
        action={
          <Link
            to="/resources"
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Resources
          </Link>
        }
      />
    );
  }

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessBanner(null);
    const trimmed = message.trim();

    if (trimmed.length < MIN_MESSAGE_LENGTH) {
      setFormError(
        `Please enter a meaningful status-change message (at least ${MIN_MESSAGE_LENGTH} characters).`
      );
      return;
    }

    setFormError(null);
    setMutationError(null);
    setDialogOpen(true);
  };

  const handleConfirmMutation = async () => {
    setMutationError(null);
    try {
      const result = await updateStatus({
        variables: {
          id: resource.id,
          status: selectedStatus,
          message: message.trim(),
        },
      });

      if (result.data?.updateResourceStatus) {
        setDialogOpen(false);
        setMessage("");
        setSuccessBanner(
          `Status confirmed as ${STATUS_LABELS[result.data.updateResourceStatus.status]} and recorded in activity history.`
        );
      }
    } catch (err) {
      const errMsg =
        err instanceof Error
          ? err.message
          : "Failed to update resource status. Please try again.";
      setMutationError(errMsg);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/resources"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-600"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Resources
        </Link>

        <button
          type="button"
          onClick={() => {
            void refetch();
            void refetchTelemetry();
          }}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh telemetry
        </button>
      </div>

      {/* Resource Summary Header Card */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-mono text-lg font-semibold text-slate-900">
                {resource.name}
              </h2>
              <StatusBadge status={resource.status} />
            </div>
            {resource.description && (
              <p className="mt-2 max-w-3xl text-sm text-slate-600">
                {resource.description}
              </p>
            )}
          </div>

          <div className="shrink-0 text-xs text-slate-500 sm:text-right">
            <div className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>Last checked</span>
            </div>
            <p className="mt-0.5 font-mono text-slate-700">
              {formatTimestamp(resource.lastCheckedAt)}
            </p>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <dt className="flex items-center gap-1 text-xs text-slate-500">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              Type
            </dt>
            <dd className="mt-1 text-sm font-medium text-slate-900">
              {TYPE_LABELS[resource.type]}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1 text-xs text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Environment
            </dt>
            <dd className="mt-1 text-sm font-medium text-slate-900">
              {ENVIRONMENT_LABELS[resource.environment]}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1 text-xs text-slate-500">
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              Region
            </dt>
            <dd className="mt-1 font-mono text-sm font-medium text-slate-900">
              {resource.region}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1 text-xs text-slate-500">
              <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
              Provider
            </dt>
            <dd className="mt-1 text-sm font-medium text-slate-900">
              {resource.provider}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1 text-xs text-slate-500">
              <Network className="h-3.5 w-3.5" aria-hidden="true" />
              IP Address
            </dt>
            <dd className="mt-1 font-mono text-sm font-medium text-slate-900">
              {resource.ipAddress ?? "—"}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1 text-xs text-slate-500">
              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              Uptime
            </dt>
            <dd className="mt-1 font-mono text-sm font-semibold text-emerald-700">
              {resource.uptimePercent.toFixed(2)}%
            </dd>
          </div>
        </dl>
      </section>

      {/* Telemetry + Status Update Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Resource Telemetry
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Latest utilization snapshot reported by monitoring agents
          </p>

          <div className="mt-5 space-y-5">
            <UsageMeter label="CPU Utilization" value={resource.cpuUsage} />
            <UsageMeter label="Memory Utilization" value={resource.memoryUsage} />
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs">
            <div>
              <span className="text-slate-500">Created</span>
              <p className="mt-0.5 font-mono text-slate-700">
                {formatTimestamp(resource.createdAt)}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Last Updated</span>
              <p className="mt-0.5 font-mono text-slate-700">
                {formatTimestamp(resource.updatedAt)}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-7">
          <h3 className="text-sm font-semibold text-slate-900">
            Update Operational Status
          </h3>
          {!isAdmin ? (
            <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
              <p className="font-medium text-slate-800">
                Read-only Viewer access
              </p>
              <p className="mt-1">
                Status changes require Administrator permissions. Contact an administrator to modify operational resource state.
              </p>
            </div>
          ) : (
            <>
              <p className="mt-0.5 text-xs text-slate-500">
                Submit a verified status change with a required audit note
              </p>

              {successBanner && (
                <div
                  role="status"
                  className="mt-4 flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{successBanner}</span>
                </div>
              )}

              <form onSubmit={handleOpenConfirm} className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="target-status"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Target Status
                  </label>
                  <select
                    id="target-status"
                    value={selectedStatus}
                    onChange={(e) =>
                      setSelectedStatus(e.target.value as ResourceStatus)
                    }
                    className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none sm:max-w-xs"
                  >
                    {STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {STATUS_LABELS[status]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="status-message"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Status-Change Message <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    id="status-message"
                    rows={3}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Describe root cause, mitigation action, or verification result..."
                    className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
                  />
                  {formError && (
                    <p role="alert" className="mt-1.5 text-xs text-rose-600">
                      {formError}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end">
                  <button
                    type="submit"
                    disabled={updating}
                    className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-2xs transition-colors hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                  >
                    Update status
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>

      {/* Simulated Telemetry History Charts */}
      <Suspense
        fallback={
          <LoadingState
            variant="spinner"
            label="Loading telemetry charts..."
          />
        }
      >
        <TelemetryHistoryCharts
          readings={telemetryReadings}
          loading={telemetryLoading}
          errorMessage={telemetryError?.message}
          onRetry={() => void refetchTelemetry()}
        />
      </Suspense>

      {/* Resource Activity History */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Activity History
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Recorded events and status transitions for {resource.name}
          </p>
        </div>

        {resource.activities.length === 0 ? (
          <EmptyState
            title="No activity recorded for this resource"
            description="Status transitions and operational checks will appear here."
          />
        ) : (
          <ActivityTimeline
            events={resource.activities}
            showResourceLink={false}
          />
        )}
      </section>

      <ConfirmStatusDialog
        open={dialogOpen}
        resourceName={resource.name}
        currentStatus={resource.status}
        nextStatus={selectedStatus}
        message={message.trim()}
        loading={updating}
        errorMessage={mutationError}
        onCancel={() => setDialogOpen(false)}
        onConfirm={() => void handleConfirmMutation()}
      />
    </div>
  );
}

