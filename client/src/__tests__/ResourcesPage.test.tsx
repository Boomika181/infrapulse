import { MockedProvider, type MockedResponse } from "@apollo/client/testing";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { GET_RESOURCES } from "../graphql/queries";
import { ResourcesPage } from "../pages/ResourcesPage";

const RES_1 = {
  __typename: "Resource",
  id: "res-01",
  name: "prod-eks-core-01",
  type: "KUBERNETES",
  status: "HEALTHY",
  environment: "PRODUCTION",
  region: "us-east-1",
  provider: "AWS",
  uptimePercent: 99.99,
  lastCheckedAt: "2026-12-04T16:55:00Z",
};

const RES_2 = {
  __typename: "Resource",
  id: "res-06",
  name: "prod-worker-ingest-03",
  type: "COMPUTE",
  status: "CRITICAL",
  environment: "PRODUCTION",
  region: "us-west-2",
  provider: "AWS",
  uptimePercent: 98.45,
  lastCheckedAt: "2026-12-04T16:56:00Z",
};

const RES_3 = {
  __typename: "Resource",
  id: "res-03",
  name: "prod-pg-replica-eu",
  type: "DATABASE",
  status: "CRITICAL",
  environment: "PRODUCTION",
  region: "eu-west-1",
  provider: "AWS",
  uptimePercent: 99.82,
  lastCheckedAt: "2026-12-04T16:54:00Z",
};

function makePaginatedMock(
  variables: Record<string, unknown>,
  items: unknown[],
  meta: {
    totalCount: number;
    limit: number;
    offset: number;
    page: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  }
): MockedResponse {
  return {
    request: { query: GET_RESOURCES, variables },
    result: {
      data: {
        resources: {
          __typename: "PaginatedResources",
          items,
          pageSize: meta.limit,
          ...meta,
        },
      },
    },
  };
}

describe("ResourcesPage", () => {
  it("renders paginated resources, applies sorting, and preserves filters across pages", async () => {
    const user = userEvent.setup();

    const initialMock = makePaginatedMock(
      {
        filter: undefined,
        pagination: { limit: 10, offset: 0 },
        sort: { field: "CREATED_AT", order: "DESC" },
      },
      [RES_1, RES_2],
      {
        totalCount: 2,
        limit: 10,
        offset: 0,
        page: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      }
    );

    // Filter to CRITICAL -> returns page 1 of 2 (simulated 11 matching rows so Next is enabled)
    const criticalPage1Mock = makePaginatedMock(
      {
        filter: { status: "CRITICAL" },
        pagination: { limit: 10, offset: 0 },
        sort: { field: "CREATED_AT", order: "DESC" },
      },
      [RES_2],
      {
        totalCount: 11,
        limit: 10,
        offset: 0,
        page: 1,
        totalPages: 2,
        hasNextPage: true,
        hasPreviousPage: false,
      }
    );

    // Click Next -> preserves { status: "CRITICAL" } filter with offset: 10
    const criticalPage2Mock = makePaginatedMock(
      {
        filter: { status: "CRITICAL" },
        pagination: { limit: 10, offset: 10 },
        sort: { field: "CREATED_AT", order: "DESC" },
      },
      [RES_3],
      {
        totalCount: 11,
        limit: 10,
        offset: 10,
        page: 2,
        totalPages: 2,
        hasNextPage: false,
        hasPreviousPage: true,
      }
    );

    // Change sort to NAME -> resets offset to 0 while keeping CRITICAL filter
    const criticalSortedMock = makePaginatedMock(
      {
        filter: { status: "CRITICAL" },
        pagination: { limit: 10, offset: 0 },
        sort: { field: "NAME", order: "DESC" },
      },
      [RES_2, RES_3],
      {
        totalCount: 11,
        limit: 10,
        offset: 0,
        page: 1,
        totalPages: 2,
        hasNextPage: true,
        hasPreviousPage: false,
      }
    );

    render(
      <MockedProvider
        mocks={[
          initialMock,
          criticalPage1Mock,
          criticalPage2Mock,
          criticalSortedMock,
        ]}
      >
        <MemoryRouter>
          <ResourcesPage />
        </MemoryRouter>
      </MockedProvider>
    );

    expect(await screen.findByText("prod-eks-core-01")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();

    // Apply CRITICAL status filter
    await user.selectOptions(screen.getByLabelText("Filter by status"), "CRITICAL");
    expect(await screen.findByText("Page 1 of 2")).toBeInTheDocument();
    expect(screen.getByText("prod-worker-ingest-03")).toBeInTheDocument();

    // Navigate to Page 2 while preserving CRITICAL filter
    await user.click(screen.getByRole("button", { name: /next/i }));
    expect(await screen.findByText("Page 2 of 2")).toBeInTheDocument();
    expect(screen.getByText("prod-pg-replica-eu")).toBeInTheDocument();

    // Change sort field -> resets to page 1 with NAME sort
    await user.selectOptions(screen.getByLabelText("Sort resources by"), "NAME");
    expect(await screen.findByText("Page 1 of 2")).toBeInTheDocument();
  });

  it("renders error state when resources query fails", async () => {
    const errorMock: MockedResponse = {
      request: {
        query: GET_RESOURCES,
        variables: {
          filter: undefined,
          pagination: { limit: 10, offset: 0 },
          sort: { field: "CREATED_AT", order: "DESC" },
        },
      },
      error: new Error("Backend unavailable"),
    };

    render(
      <MockedProvider mocks={[errorMock]}>
        <MemoryRouter>
          <ResourcesPage />
        </MemoryRouter>
      </MockedProvider>
    );

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Failed to load resources");
    expect(alert).toHaveTextContent("Backend unavailable");
  });
});
