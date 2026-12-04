import { MockedProvider, type MockedResponse } from "@apollo/client/testing";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "../App";
import { AuthProvider } from "../auth/AuthContext";
import { notifyAuthExpired } from "../auth/tokenStorage";
import {
  GET_DASHBOARD_STATS,
  GET_RECENT_ACTIVITY,
  GET_USERS,
} from "../graphql/queries";

const ADMIN_USER = {
  id: "u-admin",
  name: "Admin User",
  email: "admin@infrapulse.dev",
  role: "ADMIN" as const,
  isActive: true,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
};

const VIEWER_USER = {
  id: "u-viewer",
  name: "Viewer User",
  email: "viewer@infrapulse.dev",
  role: "VIEWER" as const,
  isActive: true,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
};

const ACTIVITY_MOCK: MockedResponse = {
  request: { query: GET_RECENT_ACTIVITY, variables: { limit: 25 } },
  result: { data: { recentActivity: [] } },
};

const DASHBOARD_MOCKS: MockedResponse[] = [
  {
    request: { query: GET_DASHBOARD_STATS },
    result: {
      data: {
        dashboardStats: {
          __typename: "DashboardStats",
          totalResources: 2,
          healthyResources: 2,
          warningResources: 0,
          criticalResources: 0,
          byStatus: [],
          byType: [],
          byEnvironment: [],
          lastMonitoringCheckAt: null,
          telemetryReadingsCount: 0,
        },
      },
    },
  },
  {
    request: { query: GET_RECENT_ACTIVITY, variables: { limit: 6 } },
    result: { data: { recentActivity: [] } },
  },
];

const USERS_MOCK: MockedResponse = {
  request: { query: GET_USERS },
  result: {
    data: {
      users: [{ __typename: "User", ...ADMIN_USER }],
    },
  },
};

describe("AppRoutes (protected routes, RBAC navigation, logout & session expiry)", () => {
  it("redirects unauthenticated users to /login", async () => {
    render(
      <MockedProvider mocks={[]}>
        <AuthProvider initialUser={null}>
          <MemoryRouter initialEntries={["/activity"]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </MockedProvider>
    );

    expect(
      await screen.findByText(/sign in to infrastructure control/i)
    ).toBeInTheDocument();
  });

  it("loads /activity for authenticated users, shows ADMIN nav & Users page, and supports logout", async () => {
    const user = userEvent.setup();

    render(
      <MockedProvider mocks={[ACTIVITY_MOCK, USERS_MOCK]}>
        <AuthProvider initialUser={ADMIN_USER}>
          <MemoryRouter initialEntries={["/activity"]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </MockedProvider>
    );

    expect(
      await screen.findByText("Audit & Telemetry Stream")
    ).toBeInTheDocument();

    // ADMIN sees Users link in sidebar and can access /users
    const usersLink = screen.getByRole("link", { name: /^users$/i });
    expect(usersLink).toBeInTheDocument();
    await user.click(usersLink);
    expect(
      await screen.findByText(/access control & user accounts/i)
    ).toBeInTheDocument();

    // Logout redirects to /login
    await user.click(screen.getByRole("button", { name: /sign out/i }));
    expect(
      await screen.findByText(/sign in to infrastructure control/i)
    ).toBeInTheDocument();
  });

  it("hides Users nav and redirects VIEWER away from /users", async () => {
    render(
      <MockedProvider mocks={DASHBOARD_MOCKS}>
        <AuthProvider initialUser={VIEWER_USER}>
          <MemoryRouter initialEntries={["/users"]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </MockedProvider>
    );

    expect(
      await screen.findByText("Simulated Monitoring Engine")
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /^users$/i })
    ).not.toBeInTheDocument();
  });

  it("handles expired session event by logging out and showing notice on /login", async () => {
    render(
      <MockedProvider mocks={[ACTIVITY_MOCK]}>
        <AuthProvider initialUser={VIEWER_USER}>
          <MemoryRouter initialEntries={["/activity"]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </MockedProvider>
    );

    expect(
      await screen.findByText("Audit & Telemetry Stream")
    ).toBeInTheDocument();

    await act(async () => {
      notifyAuthExpired("Session expired. Please sign in again.");
    });

    expect(
      await screen.findByText("Session expired. Please sign in again.")
    ).toBeInTheDocument();
  });
});
