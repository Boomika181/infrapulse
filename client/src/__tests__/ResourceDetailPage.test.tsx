import { MockedProvider, type MockedResponse } from "@apollo/client/testing";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "../auth/AuthContext";
import { UPDATE_RESOURCE_STATUS } from "../graphql/mutations";

const ADMIN_USER = {
  id: "u-admin",
  name: "Test Admin",
  email: "admin@infrapulse.dev",
  role: "ADMIN" as const,
  isActive: true,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
};

const VIEWER_USER = {
  id: "u-viewer",
  name: "Test Viewer",
  email: "viewer@infrapulse.dev",
  role: "VIEWER" as const,
  isActive: true,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
};
import {
  GET_DASHBOARD_STATS,
  GET_RECENT_ACTIVITY,
  GET_RESOURCE,
  GET_TELEMETRY_HISTORY,
} from "../graphql/queries";
import { ResourceDetailPage } from "../pages/ResourceDetailPage";

const INITIAL_RESOURCE = {
  __typename: "Resource",
  id: "res-03",
  name: "prod-pg-replica-eu",
  type: "DATABASE",
  status: "WARNING",
  environment: "PRODUCTION",
  region: "eu-west-1",
  provider: "AWS",
  ipAddress: "10.1.20.11",
  cpuUsage: 78.9,
  memoryUsage: 84.1,
  uptimePercent: 99.82,
  description: "European read replica serving analytics dashboards.",
  lastCheckedAt: "2026-12-04T16:54:00Z",
  createdAt: "2026-09-12T10:30:00Z",
  updatedAt: "2026-12-04T16:54:00Z",
  activities: [
    {
      __typename: "ActivityEvent",
      id: "evt-04",
      resourceId: "res-03",
      action: "STATUS_CHANGED",
      previousStatus: "HEALTHY",
      newStatus: "WARNING",
      message: "Replication lag reached 4.2s.",
      actor: "rds-cloudwatch",
      createdAt: "2026-12-04T16:10:00Z",
    },
  ],
};

const GET_RESOURCE_MOCK: MockedResponse = {
  request: { query: GET_RESOURCE, variables: { id: "res-03" } },
  result: { data: { resource: INITIAL_RESOURCE } },
};

const GET_TELEMETRY_MOCK: MockedResponse = {
  request: {
    query: GET_TELEMETRY_HISTORY,
    variables: { resourceId: "res-03", limit: 24 },
  },
  result: {
    data: {
      telemetryHistory: [
        {
          __typename: "TelemetryReading",
          id: "tel-1",
          resourceId: "res-03",
          cpuUsage: 76.2,
          memoryUsage: 82.0,
          recordedAt: "2026-12-04T16:50:00Z",
        },
        {
          __typename: "TelemetryReading",
          id: "tel-2",
          resourceId: "res-03",
          cpuUsage: 78.9,
          memoryUsage: 84.1,
          recordedAt: "2026-12-04T16:54:00Z",
        },
      ],
    },
  },
};

const UPDATE_STATUS_MOCK: MockedResponse = {
  request: {
    query: UPDATE_RESOURCE_STATUS,
    variables: {
      id: "res-03",
      status: "HEALTHY",
      message: "Replication lag resolved after index rebuild.",
    },
  },
  result: {
    data: {
      updateResourceStatus: {
        ...INITIAL_RESOURCE,
        status: "HEALTHY",
        updatedAt: "2026-12-04T17:00:00Z",
        activities: [
          {
            __typename: "ActivityEvent",
            id: "evt-new-1",
            resourceId: "res-03",
            action: "STATUS_CHANGED",
            previousStatus: "WARNING",
            newStatus: "HEALTHY",
            message: "Replication lag resolved after index rebuild.",
            actor: "operator",
            createdAt: "2026-12-04T17:00:00Z",
          },
          ...INITIAL_RESOURCE.activities,
        ],
      },
    },
  },
};

const REFETCH_MOCKS: MockedResponse[] = [
  {
    request: { query: GET_DASHBOARD_STATS },
    result: {
      data: {
        dashboardStats: {
          __typename: "DashboardStats",
          totalResources: 20,
          healthyResources: 14,
          warningResources: 3,
          criticalResources: 3,
          byStatus: [],
          byType: [],
          byEnvironment: [],
          lastMonitoringCheckAt: "2026-12-04T17:00:00Z",
          telemetryReadingsCount: 20,
        },
      },
    },
  },
  {
    request: { query: GET_RECENT_ACTIVITY, variables: { limit: 6 } },
    result: { data: { recentActivity: [] } },
  },
  {
    request: { query: GET_RECENT_ACTIVITY, variables: { limit: 25 } },
    result: { data: { recentActivity: [] } },
  },
];

describe("ResourceDetailPage", () => {
  it("renders resource metadata, telemetry, and completes confirmed status update", async () => {
    const user = userEvent.setup();

    render(
      <MockedProvider
        mocks={[
          GET_RESOURCE_MOCK,
          GET_TELEMETRY_MOCK,
          UPDATE_STATUS_MOCK,
          ...REFETCH_MOCKS,
        ]}
      >
        <AuthProvider initialUser={ADMIN_USER}>
          <MemoryRouter initialEntries={["/resources/res-03"]}>
            <Routes>
              <Route path="/resources/:id" element={<ResourceDetailPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </MockedProvider>
    );

    expect(await screen.findByText("prod-pg-replica-eu")).toBeInTheDocument();
    expect(screen.getByText("78.9%")).toBeInTheDocument();
    expect(screen.getByText("84.1%")).toBeInTheDocument();
    expect(screen.getByText("99.82%")).toBeInTheDocument();
    expect(screen.getByText("Replication lag reached 4.2s.")).toBeInTheDocument();

    // Requires meaningful message before opening confirmation dialog
    await user.selectOptions(screen.getByLabelText("Target Status"), "HEALTHY");
    await user.click(screen.getByRole("button", { name: /^update status$/i }));
    expect(
      screen.getByText(/please enter a meaningful status-change message/i)
    ).toBeInTheDocument();

    // Enter valid message and open confirmation dialog
    await user.type(
      screen.getByLabelText(/status-change message/i),
      "Replication lag resolved after index rebuild."
    );
    await user.click(screen.getByRole("button", { name: /^update status$/i }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Confirm status update")).toBeInTheDocument();
    expect(
      within(dialog).getByText("Replication lag resolved after index rebuild.")
    ).toBeInTheDocument();

    // Confirm mutation
    await user.click(within(dialog).getByRole("button", { name: /confirm update/i }));

    expect(
      await screen.findByText(/status confirmed as healthy/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText("Replication lag resolved after index rebuild.")
    ).toBeInTheDocument();
  });

  it("hides status update controls and shows read-only notice for VIEWER users", async () => {
    render(
      <MockedProvider mocks={[GET_RESOURCE_MOCK, GET_TELEMETRY_MOCK]}>
        <AuthProvider initialUser={VIEWER_USER}>
          <MemoryRouter initialEntries={["/resources/res-03"]}>
            <Routes>
              <Route path="/resources/:id" element={<ResourceDetailPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </MockedProvider>
    );

    expect(await screen.findByText("prod-pg-replica-eu")).toBeInTheDocument();
    expect(screen.getByText(/read-only viewer access/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^update status$/i })
    ).not.toBeInTheDocument();
  });
});

