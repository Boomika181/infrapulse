import { ArrowDownAZ, ArrowUpAZ, RotateCcw, Search } from "lucide-react";
import type {
  Environment,
  ResourceSortField,
  ResourceStatus,
  ResourceType,
  SortOrder,
} from "../../graphql/types";
import {
  ENVIRONMENT_LABELS,
  STATUS_LABELS,
  TYPE_LABELS,
} from "../../utils/formatters";

export interface ResourceFilterValues {
  search: string;
  status: ResourceStatus | "";
  type: ResourceType | "";
  environment: Environment | "";
}

interface ResourceFiltersProps {
  values: ResourceFilterValues;
  sortField: ResourceSortField;
  sortOrder: SortOrder;
  onChange: (next: ResourceFilterValues) => void;
  onSortFieldChange: (field: ResourceSortField) => void;
  onToggleSortOrder: () => void;
  onClear: () => void;
  resultCount?: number;
}

const SORT_FIELD_OPTIONS: Array<{ value: ResourceSortField; label: string }> = [
  { value: "CREATED_AT", label: "Created Date" },
  { value: "NAME", label: "Name" },
  { value: "STATUS", label: "Status" },
  { value: "TYPE", label: "Type" },
  { value: "ENVIRONMENT", label: "Environment" },
];

const STATUS_OPTIONS: ResourceStatus[] = ["HEALTHY", "WARNING", "CRITICAL"];
const TYPE_OPTIONS: ResourceType[] = [
  "COMPUTE",
  "DATABASE",
  "STORAGE",
  "NETWORK",
  "KUBERNETES",
];
const ENVIRONMENT_OPTIONS: Environment[] = [
  "PRODUCTION",
  "STAGING",
  "DEVELOPMENT",
];

export function ResourceFilters({
  values,
  sortField,
  sortOrder,
  onChange,
  onSortFieldChange,
  onToggleSortOrder,
  onClear,
  resultCount,
}: ResourceFiltersProps) {
  const hasActiveFilters =
    values.search.trim().length > 0 ||
    values.status !== "" ||
    values.type !== "" ||
    values.environment !== "";

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-12">
        <div className="relative lg:col-span-4">
          <label htmlFor="resource-search" className="sr-only">
            Search resources
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="resource-search"
            type="text"
            value={values.search}
            onChange={(e) => onChange({ ...values, search: e.target.value })}
            placeholder="Search by name, region, provider..."
            className="w-full rounded-md border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-status" className="sr-only">
            Filter by status
          </label>
          <select
            id="filter-status"
            aria-label="Filter by status"
            value={values.status}
            onChange={(e) =>
              onChange({
                ...values,
                status: e.target.value as ResourceStatus | "",
              })
            }
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
          >
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-type" className="sr-only">
            Filter by type
          </label>
          <select
            id="filter-type"
            aria-label="Filter by type"
            value={values.type}
            onChange={(e) =>
              onChange({
                ...values,
                type: e.target.value as ResourceType | "",
              })
            }
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
          >
            <option value="">All Types</option>
            {TYPE_OPTIONS.map((type) => (
              <option key={type} value={type}>
                {TYPE_LABELS[type]}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-environment" className="sr-only">
            Filter by environment
          </label>
          <select
            id="filter-environment"
            aria-label="Filter by environment"
            value={values.environment}
            onChange={(e) =>
              onChange({
                ...values,
                environment: e.target.value as Environment | "",
              })
            }
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
          >
            <option value="">All Environments</option>
            {ENVIRONMENT_OPTIONS.map((env) => (
              <option key={env} value={env}>
                {ENVIRONMENT_LABELS[env]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 lg:col-span-2 lg:justify-end">
          <button
            type="button"
            onClick={onClear}
            disabled={!hasActiveFilters}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 lg:w-auto cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Clear filters
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-2.5 border-t border-slate-100 pt-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          {typeof resultCount === "number" && (
            <span>
              Total matching:{" "}
              <strong className="font-semibold text-slate-700">
                {resultCount}
              </strong>{" "}
              {resultCount === 1 ? "resource" : "resources"}
            </span>
          )}
          {hasActiveFilters && (
            <span className="font-medium text-blue-600">
              Server-side filter active
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="sort-field" className="text-slate-500">
            Sort by
          </label>
          <select
            id="sort-field"
            aria-label="Sort resources by"
            value={sortField}
            onChange={(e) =>
              onSortFieldChange(e.target.value as ResourceSortField)
            }
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
          >
            {SORT_FIELD_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onToggleSortOrder}
            aria-label={`Sort order: ${sortOrder === "ASC" ? "Ascending" : "Descending"}`}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {sortOrder === "ASC" ? (
              <>
                <ArrowUpAZ className="h-3.5 w-3.5" aria-hidden="true" />
                Asc
              </>
            ) : (
              <>
                <ArrowDownAZ className="h-3.5 w-3.5" aria-hidden="true" />
                Desc
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

