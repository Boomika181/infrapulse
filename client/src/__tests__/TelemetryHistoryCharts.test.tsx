import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TelemetryHistoryCharts } from "../components/resources/TelemetryHistoryCharts";

describe("TelemetryHistoryCharts", () => {
  it("renders loading state when telemetry is loading with no cached readings", () => {
    render(<TelemetryHistoryCharts readings={[]} loading={true} />);
    expect(
      screen.getByRole("status", { name: /loading simulated telemetry history/i })
    ).toBeInTheDocument();
  });

  it("renders error state with retry action", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(
      <TelemetryHistoryCharts
        readings={[]}
        loading={false}
        errorMessage="GraphQL timeout"
        onRetry={onRetry}
      />
    );

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Failed to load telemetry history");
    expect(alert).toHaveTextContent("GraphQL timeout");

    await user.click(screen.getByRole("button", { name: /retry request/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("renders empty state when no telemetry readings exist", () => {
    render(<TelemetryHistoryCharts readings={[]} loading={false} />);
    expect(
      screen.getByText("No simulated telemetry history yet")
    ).toBeInTheDocument();
  });

  it("renders CPU and memory simulated telemetry charts when readings are provided", () => {
    render(
      <TelemetryHistoryCharts
        loading={false}
        readings={[
          {
            id: "tel-1",
            resourceId: "res-01",
            cpuUsage: 41.2,
            memoryUsage: 56.8,
            recordedAt: "2026-12-04T16:50:00Z",
          },
          {
            id: "tel-2",
            resourceId: "res-01",
            cpuUsage: 44.5,
            memoryUsage: 58.1,
            recordedAt: "2026-12-04T16:55:00Z",
          },
        ]}
      />
    );

    expect(screen.getByText("CPU Utilization History (%)")).toBeInTheDocument();
    expect(screen.getByText("Memory Utilization History (%)")).toBeInTheDocument();
    expect(screen.getAllByText("Simulated Telemetry")).toHaveLength(2);
    expect(screen.getByText(/showing latest/i)).toHaveTextContent("2");
  });
});

