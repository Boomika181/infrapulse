import { useQuery } from "@apollo/client";
import { useEffect, useMemo, useState } from "react";
import {
  ResourceFilters,
  type ResourceFilterValues,
} from "../components/resources/ResourceFilters";
import { ResourcePagination } from "../components/resources/ResourcePagination";
import { ResourceTable } from "../components/resources/ResourceTable";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { LoadingState } from "../components/ui/LoadingState";
import { GET_RESOURCES } from "../graphql/queries";
import type {
  GetResourcesData,
  GetResourcesVariables,
  ResourceFilterInput,
  ResourceSortField,
  SortOrder,
} from "../graphql/types";

const INITIAL_FILTERS: ResourceFilterValues = {
  search: "",
  status: "",
  type: "",
  environment: "",
};

const DEFAULT_PAGE_SIZE = 10;

export function ResourcesPage() {
  const [filters, setFilters] = useState<ResourceFilterValues>(INITIAL_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [offset, setOffset] = useState<number>(0);
  const [sortField, setSortField] = useState<ResourceSortField>("CREATED_AT");
  const [sortOrder, setSortOrder] = useState<SortOrder>("DESC");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(filters.search.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [filters.search]);

  // Reset to first page whenever filters, search, or sort criteria change
  useEffect(() => {
    setOffset(0);
  }, [
    filters.status,
    filters.type,
    filters.environment,
    debouncedSearch,
    sortField,
    sortOrder,
  ]);

  const graphqlFilter = useMemo<ResourceFilterInput | undefined>(() => {
    const next: ResourceFilterInput = {};
    if (filters.status) next.status = filters.status;
    if (filters.type) next.type = filters.type;
    if (filters.environment) next.environment = filters.environment;
    if (debouncedSearch) next.search = debouncedSearch;
    return Object.keys(next).length > 0 ? next : undefined;
  }, [filters.status, filters.type, filters.environment, debouncedSearch]);

  const { data, loading, error, refetch } = useQuery<
    GetResourcesData,
    GetResourcesVariables
  >(GET_RESOURCES, {
    variables: {
      filter: graphqlFilter,
      pagination: { limit: pageSize, offset },
      sort: { field: sortField, order: sortOrder },
    },
  });

  const pageData = data?.resources;
  const resources = pageData?.items ?? [];

  const handleClearFilters = () => {
    setFilters(INITIAL_FILTERS);
    setDebouncedSearch("");
    setOffset(0);
  };

  const handlePageSizeChange = (nextSize: number) => {
    setPageSize(nextSize);
    setOffset(0);
  };

  const handlePreviousPage = () => {
    setOffset((prev) => Math.max(0, prev - pageSize));
  };

  const handleNextPage = () => {
    if (pageData?.hasNextPage) {
      setOffset((prev) => prev + pageSize);
    }
  };

  return (
    <div className="space-y-5">
      <ResourceFilters
        values={filters}
        sortField={sortField}
        sortOrder={sortOrder}
        onChange={setFilters}
        onSortFieldChange={setSortField}
        onToggleSortOrder={() =>
          setSortOrder((prev) => (prev === "ASC" ? "DESC" : "ASC"))
        }
        onClear={handleClearFilters}
        resultCount={pageData?.totalCount}
      />

      {loading && !pageData ? (
        <LoadingState
          variant="table"
          rows={6}
          label="Loading infrastructure resources..."
        />
      ) : error && !pageData ? (
        <ErrorState
          title="Failed to load resources"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : resources.length === 0 ? (
        <EmptyState
          title="No matching resources found"
          description="No infrastructure resources match the current search or filter criteria."
          action={
            graphqlFilter ? (
              <button
                type="button"
                onClick={handleClearFilters}
                className="rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
              >
                Reset filters
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ResourceTable resources={resources} />
          {pageData && (
            <ResourcePagination
              page={pageData.page}
              pageSize={pageData.pageSize}
              totalCount={pageData.totalCount}
              totalPages={pageData.totalPages}
              offset={pageData.offset}
              itemCount={resources.length}
              hasPreviousPage={pageData.hasPreviousPage}
              hasNextPage={pageData.hasNextPage}
              onPreviousPage={handlePreviousPage}
              onNextPage={handleNextPage}
              onPageSizeChange={handlePageSizeChange}
            />
          )}
        </>
      )}
    </div>
  );
}
