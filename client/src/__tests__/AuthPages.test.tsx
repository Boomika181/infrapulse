import { MockedProvider, type MockedResponse } from "@apollo/client/testing";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "../auth/AuthContext";
import { LOGIN_USER, REGISTER_USER } from "../graphql/mutations";
import { LoginPage } from "../pages/LoginPage";
import { RegisterPage } from "../pages/RegisterPage";

const MOCK_USER = {
  __typename: "User",
  id: "u-1",
  name: "Jane Admin",
  email: "jane@infrapulse.dev",
  role: "ADMIN",
  isActive: true,
  createdAt: "2026-12-04T00:00:00Z",
  updatedAt: "2026-12-04T00:00:00Z",
};

describe("LoginPage & RegisterPage", () => {
  it("submits login credentials and redirects on success", async () => {
    const user = userEvent.setup();

    const loginMock: MockedResponse = {
      request: {
        query: LOGIN_USER,
        variables: {
          email: "jane@infrapulse.dev",
          password: "ValidPassword123!",
        },
      },
      result: {
        data: {
          login: {
            __typename: "AuthPayload",
            accessToken: "mock-jwt-token",
            user: MOCK_USER,
          },
        },
      },
    };

    render(
      <MockedProvider mocks={[loginMock]}>
        <AuthProvider initialUser={null}>
          <MemoryRouter initialEntries={["/login"]}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/" element={<div>Dashboard Home</div>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </MockedProvider>
    );

    await user.type(screen.getByLabelText(/email address/i), "jane@infrapulse.dev");
    await user.type(screen.getByLabelText(/password/i), "ValidPassword123!");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    expect(await screen.findByText("Dashboard Home")).toBeInTheDocument();
  });

  it("validates short password and submits registration", async () => {
    const user = userEvent.setup();

    const registerMock: MockedResponse = {
      request: {
        query: REGISTER_USER,
        variables: {
          input: {
            name: "Jane Admin",
            email: "jane@infrapulse.dev",
            password: "StrongPassword123!",
          },
        },
      },
      result: {
        data: {
          register: {
            __typename: "AuthPayload",
            accessToken: "mock-jwt-token",
            user: MOCK_USER,
          },
        },
      },
    };

    render(
      <MockedProvider mocks={[registerMock]}>
        <AuthProvider initialUser={null}>
          <MemoryRouter initialEntries={["/register"]}>
            <Routes>
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/" element={<div>Dashboard Home</div>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </MockedProvider>
    );

    await user.type(screen.getByLabelText(/full name/i), "Jane Admin");
    await user.type(screen.getByLabelText(/email address/i), "jane@infrapulse.dev");
    await user.type(screen.getByLabelText(/password/i), "short");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(
      screen.getByText(/password must be at least 8 characters/i)
    ).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/password/i));
    await user.type(screen.getByLabelText(/password/i), "StrongPassword123!");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(await screen.findByText("Dashboard Home")).toBeInTheDocument();
  });
});

