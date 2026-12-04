import { Environment, ResourceType } from "@prisma/client";
import type { TelemetrySample } from "./thresholdEvaluator.js";

export interface ResourceTelemetryContext {
  id: string;
  type: ResourceType;
  environment: Environment;
  cpuUsage: number | null;
  memoryUsage: number | null;
}

export interface TelemetryGenerator {
  nextReading(resource: ResourceTelemetryContext): TelemetrySample;
}

interface ResourceBaseline {
  cpu: number;
  memory: number;
  volatility: number;
}

const TYPE_BASELINES: Record<ResourceType, ResourceBaseline> = {
  COMPUTE: { cpu: 46, memory: 52, volatility: 7.5 },
  DATABASE: { cpu: 42, memory: 66, volatility: 5.5 },
  KUBERNETES: { cpu: 48, memory: 58, volatility: 6.5 },
  NETWORK: { cpu: 26, memory: 38, volatility: 5.0 },
  STORAGE: { cpu: 24, memory: 44, volatility: 4.5 },
};

const ENV_MULTIPLIER: Record<Environment, number> = {
  PRODUCTION: 1.08,
  STAGING: 0.92,
  DEVELOPMENT: 0.78,
};

interface SpikeState {
  remainingTicks: number;
  targetCpu: number;
  targetMemory: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Generates realistic, bounded (0-100) simulated CPU and memory readings using
 * mean-reverting resource baselines plus occasional sustained load spikes and
 * gradual recovery back toward baseline.
 */
export class RealisticTelemetryGenerator implements TelemetryGenerator {
  private readonly spikes = new Map<string, SpikeState>();
  private readonly random: () => number;

  constructor(randomFn: () => number = Math.random) {
    this.random = randomFn;
  }

  nextReading(resource: ResourceTelemetryContext): TelemetrySample {
    const base = TYPE_BASELINES[resource.type];
    const mult = ENV_MULTIPLIER[resource.environment];
    const baselineCpu = clamp(base.cpu * mult, 8, 72);
    const baselineMem = clamp(base.memory * mult, 12, 74);

    const prevCpu = resource.cpuUsage ?? baselineCpu;
    const prevMem = resource.memoryUsage ?? baselineMem;

    let spike = this.spikes.get(resource.id);

    // Occasional elevated load event (~6% chance per cycle if not already spiking)
    if (!spike && this.random() < 0.06) {
      const severe = this.random() < 0.35;
      spike = {
        remainingTicks: 3,
        targetCpu: severe ? 92 + this.random() * 6 : 78 + this.random() * 9,
        targetMemory: severe ? 88 + this.random() * 8 : 76 + this.random() * 8,
      };
      this.spikes.set(resource.id, spike);
    }

    let targetCpu = baselineCpu;
    let targetMem = baselineMem;

    if (spike) {
      targetCpu = spike.targetCpu;
      targetMem = spike.targetMemory;
      spike.remainingTicks -= 1;
      if (spike.remainingTicks <= 0) {
        this.spikes.delete(resource.id);
      }
    }

    // Smooth mean-reversion toward target (baseline or active spike) + bounded noise
    const pull = spike ? 0.55 : 0.28;
    const cpuNoise = (this.random() - 0.5) * 2 * base.volatility;
    const memNoise = (this.random() - 0.5) * 1.6 * base.volatility;

    const nextCpu = round1(
      clamp(prevCpu + (targetCpu - prevCpu) * pull + cpuNoise, 1, 99.5)
    );
    const nextMem = round1(
      clamp(prevMem + (targetMem - prevMem) * pull + memNoise, 2, 99.5)
    );

    return { cpuUsage: nextCpu, memoryUsage: nextMem };
  }
}

