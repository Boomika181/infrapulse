import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusBadge } from "../components/ui/StatusBadge";

describe("StatusBadge", () => {
  it("renders Healthy status with emerald styling", () => {
    render(<StatusBadge status="HEALTHY" />);
    const badge = screen.getByText("Healthy");
    expect(badge).toBeInTheDocument();
    expect(badge.className).toContain("emerald");
  });

  it("renders Warning status with amber styling", () => {
    render(<StatusBadge status="WARNING" />);
    const badge = screen.getByText("Warning");
    expect(badge).toBeInTheDocument();
    expect(badge.className).toContain("amber");
  });

  it("renders Critical status with rose styling", () => {
    render(<StatusBadge status="CRITICAL" />);
    const badge = screen.getByText("Critical");
    expect(badge).toBeInTheDocument();
    expect(badge.className).toContain("rose");
  });
});

