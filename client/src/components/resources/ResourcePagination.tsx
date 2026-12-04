import { ChevronLeft, ChevronRight } from "lucide-react";

interface ResourcePaginationProps {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  offset: number;
  itemCount: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  onPreviousPage: () => void;
  onNextPage: () => void;
  onPageSizeChange: (nextSize: number) => void;
}

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];

export function ResourcePagination({
  page,
  pageSize,
  totalCount,
  totalPages,
  offset,
  itemCount,
  hasPreviousPage,
  hasNextPage,
  onPreviousPage,
  onNextPage,
  onPageSizeChange,
}: ResourcePaginationProps) {
  const start = totalCount === 0 ? 0 : offset + 1;
  const end = offset + itemCount;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-4">
        <span>
          Showing{" "}
          <strong className="font-semibold text-slate-900">
            {start}–{end}
          </strong>{" "}
          of <strong className="font-semibold text-slate-900">{totalCount}</strong>{" "}
          {totalCount === 1 ? "resource" : "resources"}
        </span>

        <div className="flex items-center gap-1.5">
          <label htmlFor="page-size-select" className="text-slate-500">
            Rows per page
          </label>
          <select
            id="page-size-select"
            aria-label="Rows per page"
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 sm:justify-end">
        <span className="font-medium text-slate-700">
          Page {totalPages === 0 ? 0 : page} of {totalPages}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!hasPreviousPage}
            onClick={onPreviousPage}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Previous
          </button>
          <button
            type="button"
            disabled={!hasNextPage}
            onClick={onNextPage}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

