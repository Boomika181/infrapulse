import { ResourceStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { DEFAULT_THRESHOLD_CONFIG } from "../monitoring/config.js";
import { evaluateStatusTransition } from "../monitoring/thresholdEvaluator.js";

describe("thresholdEvaluator", () => {
  it("does not escalate on a single CPU or memory spike (consecutive-reading guard)", () => {
    const cpuSpike = evaluateStatusTransition(
      ResourceStatus.HEALTHY,
      [
        { cpuUsage: 82, memoryUsage: 40 },
        { cpuUsage: 45, memoryUsage: 42 },
      ],
      DEFAULT_THRESHOLD_CONFIG
    );
    expect(cpuSpike.changed).toBe(false);
    expect(cpuSpike.nextStatus).toBe(ResourceStatus.HEALTHY);

    const memSpike = evaluateStatusTransition(
      ResourceStatus.HEALTHY,
      [
        { cpuUsage: 30, memoryUsage: 94 },
        { cpuUsage: 32, memoryUsage: 50 },
      ],
      DEFAULT_THRESHOLD_CONFIG
    );
    expect(memSpike.changed).toBe(false);
    expect(memSpike.nextStatus).toBe(ResourceStatus.HEALTHY);
  });

  it("escalates HEALTHY to WARNING after 2 consecutive CPU readings >= 75%", () => {
    const result = evaluateStatusTransition(
      ResourceStatus.HEALTHY,
      [
        { cpuUsage: 78.5, memoryUsage: 50 },
        { cpuUsage: 75.0, memoryUsage: 48 },
      ],
      DEFAULT_THRESHOLD_CONFIG
    );
    expect(result.changed).toBe(true);
    expect(result.nextStatus).toBe(ResourceStatus.WARNING);
    expect(result.reason).toContain("HEALTHY to WARNING");
    expect(result.reason).toContain("CPU");
  });

  it("escalates HEALTHY to WARNING after 2 consecutive Memory readings >= 75%", () => {
    const result = evaluateStatusTransition(
      ResourceStatus.HEALTHY,
      [
        { cpuUsage: 40, memoryUsage: 81.2 },
        { cpuUsage: 38, memoryUsage: 76.4 },
      ],
      DEFAULT_THRESHOLD_CONFIG
    );
    expect(result.changed).toBe(true);
    expect(result.nextStatus).toBe(ResourceStatus.WARNING);
    expect(result.reason).toContain("Memory");
  });

  it("escalates WARNING to CRITICAL after 2 consecutive readings >= 90%", () => {
    const result = evaluateStatusTransition(
      ResourceStatus.WARNING,
      [
        { cpuUsage: 92.4, memoryUsage: 80.1 },
        { cpuUsage: 88.0, memoryUsage: 91.0 },
      ],
      DEFAULT_THRESHOLD_CONFIG
    );
    expect(result.changed).toBe(true);
    expect(result.nextStatus).toBe(ResourceStatus.CRITICAL);
    expect(result.reason).toContain("WARNING to CRITICAL");
  });

  it("prevents flapping using hysteresis when recovering from WARNING", () => {
    // 68% is below warning (75%) but above recovery (65%) -> stay WARNING
    const holdWarning = evaluateStatusTransition(
      ResourceStatus.WARNING,
      [
        { cpuUsage: 68, memoryUsage: 60 },
        { cpuUsage: 67, memoryUsage: 62 },
      ],
      DEFAULT_THRESHOLD_CONFIG
    );
    expect(holdWarning.changed).toBe(false);
    expect(holdWarning.nextStatus).toBe(ResourceStatus.WARNING);

    // 2 consecutive readings below 65% -> recover to HEALTHY
    const recoverHealthy = evaluateStatusTransition(
      ResourceStatus.WARNING,
      [
        { cpuUsage: 58, memoryUsage: 61 },
        { cpuUsage: 60, memoryUsage: 63 },
      ],
      DEFAULT_THRESHOLD_CONFIG
    );
    expect(recoverHealthy.changed).toBe(true);
    expect(recoverHealthy.nextStatus).toBe(ResourceStatus.HEALTHY);
    expect(recoverHealthy.reason).toContain("WARNING to HEALTHY");
  });

  it("applies two-tier hysteresis recovery from CRITICAL", () => {
    // 84% is below 90% but above 80% critical recovery -> stay CRITICAL
    const holdCritical = evaluateStatusTransition(
      ResourceStatus.CRITICAL,
      [
        { cpuUsage: 84, memoryUsage: 70 },
        { cpuUsage: 82, memoryUsage: 72 },
      ],
      DEFAULT_THRESHOLD_CONFIG
    );
    expect(holdCritical.changed).toBe(false);
    expect(holdCritical.nextStatus).toBe(ResourceStatus.CRITICAL);

    // 2 consecutive readings below 80% (but >= 65%) -> step down to WARNING
    const stepToWarning = evaluateStatusTransition(
      ResourceStatus.CRITICAL,
      [
        { cpuUsage: 74, memoryUsage: 68 },
        { cpuUsage: 76, memoryUsage: 70 },
      ],
      DEFAULT_THRESHOLD_CONFIG
    );
    expect(stepToWarning.changed).toBe(true);
    expect(stepToWarning.nextStatus).toBe(ResourceStatus.WARNING);

    // 2 consecutive readings below 65% -> recover directly to HEALTHY
    const recoverHealthy = evaluateStatusTransition(
      ResourceStatus.CRITICAL,
      [
        { cpuUsage: 50, memoryUsage: 55 },
        { cpuUsage: 52, memoryUsage: 58 },
      ],
      DEFAULT_THRESHOLD_CONFIG
    );
    expect(recoverHealthy.changed).toBe(true);
    expect(recoverHealthy.nextStatus).toBe(ResourceStatus.HEALTHY);
  });
});

