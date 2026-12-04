import { MockedProvider, type MockedResponse } from "@apollo/client/testing";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { GET_DASHBOARD_STATS, GET_RECENT_ACTIVITY } from "../graphql/queries";
import { DashboardPage } from "../pages/DashboardPage";

const STATS_MOCK: MockedResponse = {
  request: { query: GET_DASHBOARD_STATS },
  result: {
    data: {
      dashboardStats: {
        __typename: "DashboardStats",
        totalResources: 20,
        healthyResources: 13,
        warningResources: 4,
        criticalResources: 3,
        byStatus: [
          { __typename: "StatusBreakdown", status: "HEALTHY", count: 13 },
          { __typename: "StatusBreakdown", status: "WARNING", count: 4 },
          { __typename: "StatusBreakdown", status: "CRITICAL", count: 3 },
        ],
        byType: [
          { __typename: "TypeBreakdown", type: "COMPUTE", count: 3 },
          { __typename: "TypeBreakdown", type: "DATABASE", count: 5 },
          { __typename: "TypeBreakdown", type: "STORAGE", count: 4 },
          { __typename: "TypeBreakdown", type: "NETWORK", count: 4 },
          { __typename: "TypeBreakdown", type: "KUBERNETES", count: 4 },
        ],
        byEnvironment: [
          { __typename: "EnvironmentBreakdown", environment: "PRODUCTION", count: 12 },
          { __typename: "EnvironmentBreakdown", environment: "STAGING", count: 5 },
          { __typename: "EnvironmentBreakdown", environment: "DEVELOPMENT", count: 3 },
        ],
        lastMonitoringCheckAt: "2026-12-04T16:56:00Z",
        telemetryReadingsCount: 120,
      },
    },
  },
};

const ACTIVITY_MOCK: MockedResponse = {
  request: { query: GET_RECENT_ACTIVITY, variables: { limit: 6 } },
  result: {
    data: {
      recentActivity: [
        {
          __typename: "ActivityEvent",
          id: "evt-1",
          resourceId: "res-06",
          action: "STATUS_CHANGED",
          previousStatus: "WARNING",
          newStatus: "CRITICAL",
          message: "CPU utilization exceeded 95% threshold.",
          actor: "prometheus-alertmanager",
          createdAt: "2026-12-04T16:52:00Z",
          resource: {
            __typename: "Resource",
            id: "res-06",
            name: "prod-worker-ingest-03",
            type: "COMPUTE",
            status: "CRITICAL",
            environment: "PRODUCTION",
            region: "us-west-2",
          },
        },
      ],
    },
  },
};

describe("DashboardPage", () => {
  it("shows loading state and then renders KPI cards and recent activity from GraphQL", async () => {
    render(
      <MockedProvider mocks={[STATS_MOCK, ACTIVITY_MOCK]}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </MockedProvider>
    );

    expect(screen.getByRole("status", { name: /loading dashboard statistics/i })).toBeInTheDocument();

    const kpiSection = await screen.findByLabelText("Infrastructure key metrics");
    expect(within(kpiSection).getByText("Total Resources")).toBeInTheDocument();
    expect(within(kpiSection).getByText("20")).toBeInTheDocument();
    expect(within(kpiSection).getByText("13")).toBeInTheDocument();
    expect(within(kpiSection).getByText("4")).toBeInTheDocument();
    expect(within(kpiSection).getByText("3")).toBeInTheDocument();

    expect(await screen.findByText("prod-worker-ingest-03")).toBeInTheDocument();
    expect(screen.getByText("CPU utilization exceeded 95% threshold.")).toBeInTheDocument();
  });

  it("renders error state when dashboardStats query fails", async () => {
    const errorMock: MockedResponse = {
      request: { query: GET_DASHBOARD_STATS },
      error: new Error("GraphQL network connection refused"),
    };

    render(
      <MockedProvider mocks={[errorMock, ACTIVITY_MOCK]}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </MockedProvider>
    );

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Failed to load dashboard statistics");
    expect(alert).toHaveTextContent("GraphQL network connection refused");
    expect(screen.getByRole("button", { name: /retry request/i })).toBeInTheDocument();
  });
});

