import { AlertTriangle, ArrowRight, Loader2, X } from "lucide-react";
import type { ResourceStatus } from "../../graphql/types";
import { StatusBadge } from "../ui/StatusBadge";

interface ConfirmStatusDialogProps {
  open: boolean;
  resourceName: string;
  currentStatus: ResourceStatus;
  nextStatus: ResourceStatus;
  message: string;
  loading: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmStatusDialog({
  open,
  resourceName,
  currentStatus,
  nextStatus,
  message,
  loading,
  errorMessage,
  onCancel,
  onConfirm,
}: ConfirmStatusDialogProps) {
  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-status-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
        onClick={loading ? undefined : onCancel}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="confirm-status-title"
              className="text-base font-semibold text-slate-900"
            >
              Confirm status update
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              This action updates PostgreSQL and appends an immutable audit event.
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3 rounded-md border border-slate-200 bg-slate-50 p-3.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Resource</span>
            <span className="font-mono text-xs font-semibold text-slate-900">
              {resourceName}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Transition</span>
            <div className="flex items-center gap-2">
              <StatusBadge status={currentStatus} size="sm" />
              <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <StatusBadge status={nextStatus} size="sm" />
            </div>
          </div>
          <div className="border-t border-slate-200 pt-2.5">
            <span className="block text-xs font-medium text-slate-500">
              Audit message
            </span>
            <p className="mt-1 text-xs text-slate-800">{message}</p>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {loading ? "Updating..." : "Confirm update"}
          </button>
        </div>
      </div>
    </div>
  );
}

