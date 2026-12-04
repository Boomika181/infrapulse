import { Loader2 } from "lucide-react";

interface LoadingStateProps {
  label?: string;
  rows?: number;
  variant?: "cards" | "table" | "detail" | "spinner";
}

export function LoadingState({
  label = "Loading telemetry data...",
  rows = 5,
  variant = "spinner",
}: LoadingStateProps) {
  if (variant === "cards") {
    return (
      <div
        role="status"
        aria-label={label}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-28 rounded-lg border border-slate-200 bg-white p-5 animate-pulse"
          >
            <div className="h-3.5 w-24 rounded bg-slate-200" />
            <div className="mt-4 h-7 w-16 rounded bg-slate-200" />
            <div className="mt-3 h-3 w-32 rounded bg-slate-100" />
          </div>
        ))}
        <span className="sr-only">{label}</span>
      </div>
    );
  }

  if (variant === "table") {
    return (
      <div
        role="status"
        aria-label={label}
        className="overflow-hidden rounded-lg border border-slate-200 bg-white"
      >
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div className="h-4 w-48 rounded bg-slate-200 animate-pulse" />
        </div>
        <div className="divide-y divide-slate-100">
          {Array.from({ length: rows }).map((_, index) => (
            <div
              key={index}
              className="flex items-center justify-between gap-4 px-4 py-3.5 animate-pulse"
            >
              <div className="h-4 w-44 rounded bg-slate-200" />
              <div className="h-4 w-24 rounded bg-slate-100" />
              <div className="h-5 w-20 rounded-full bg-slate-200" />
              <div className="hidden h-4 w-24 rounded bg-slate-100 sm:block" />
              <div className="hidden h-4 w-20 rounded bg-slate-100 md:block" />
            </div>
          ))}
        </div>
        <span className="sr-only">{label}</span>
      </div>
    );
  }

  if (variant === "detail") {
    return (
      <div role="status" aria-label={label} className="space-y-6 animate-pulse">
        <div className="h-36 rounded-lg border border-slate-200 bg-white p-6">
          <div className="h-5 w-56 rounded bg-slate-200" />
          <div className="mt-3 h-4 w-96 max-w-full rounded bg-slate-100" />
          <div className="mt-6 flex gap-4">
            <div className="h-6 w-24 rounded bg-slate-200" />
            <div className="h-6 w-24 rounded bg-slate-100" />
            <div className="h-6 w-24 rounded bg-slate-100" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="h-56 rounded-lg border border-slate-200 bg-white p-6 lg:col-span-2" />
          <div className="h-56 rounded-lg border border-slate-200 bg-white p-6" />
        </div>
        <span className="sr-only">{label}</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-label={label}
      className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white px-6 py-12 text-center"
    >
      <Loader2 className="h-6 w-6 animate-spin text-blue-600" aria-hidden="true" />
      <p className="mt-3 text-sm font-medium text-slate-600">{label}</p>
    </div>
  );
}

