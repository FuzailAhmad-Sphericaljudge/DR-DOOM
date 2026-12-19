import { afterEach, describe, expect, it, vi } from "vitest";
import { HOURS_PER_DAY, HOURS_PER_MONTH, RATE_CARD } from "../config";
import { WORKLOAD_PRESETS } from "./presets";
import { simulateElasticity } from "./elasticity";
import {
  monthlyCostIaaSOnDemand,
  monthlyCostIaaSReserved,
  monthlyCostOnPrem,
  monthlyCostPaaS,
  monthlyCostSaaS,
} from "./pricing";

const workload = { ...WORKLOAD_PRESETS[0].workload, peakRps: 50 };

describe("monthly pricing", () => {
  afterEach(() => {
    vi.doUnmock("../config");
    vi.resetModules();
  });

  it("prices on-demand IaaS using the workload traffic curve", () => {
    expect(monthlyCostIaaSOnDemand(workload, "medium")).toEqual({
      compute: 5760,
      storage: 500,
      transfer: 2500,
      total: 8760,
      notes: [
        "Repeats the simulated 24-hour traffic curve for the billing month.",
        "No scale-up delay breaches in the daily traffic curve.",
      ],
    });
  });

  it("uses the elasticity result to price a spiky workload", () => {
    const spikyWorkload = {
      ...workload,
      peakRps: 180,
    };
    const size = RATE_CARD.iaas.sizes.medium;
    const rpsByHour = spikyWorkload.hourlyTrafficCurve.map(
      (trafficShare) => spikyWorkload.peakRps * trafficShare,
    );
    const simulation = simulateElasticity(
      rpsByHour,
      size.capacityRps,
      size.hourlyRateINR,
    );

    expect(monthlyCostIaaSOnDemand(spikyWorkload, "medium").compute).toBe(
      simulation.totalCostWithScaling * (HOURS_PER_MONTH / HOURS_PER_DAY),
    );
  });

  it("bills reserved IaaS for all 720 hours at the discounted rate", () => {
    expect(monthlyCostIaaSReserved(workload, "small")).toEqual({
      compute: 1728,
      storage: 500,
      transfer: 2500,
      total: 4728,
      notes: [
        "Reserved capacity is billed for every configured hour of the month, regardless of use.",
      ],
    });
  });

  it("prices PaaS from the workload traffic curve", () => {
    expect(monthlyCostPaaS(workload)).toEqual({
      compute: 4320,
      storage: 500,
      transfer: 2500,
      total: 7320,
      notes: [
        "Repeats the simulated 24-hour traffic curve for the billing month.",
        "No scale-up delay breaches in the daily traffic curve.",
      ],
    });
  });

  it("prices SaaS by users only", () => {
    expect(monthlyCostSaaS(workload)).toEqual({
      compute: 180000,
      storage: 0,
      transfer: 0,
      total: 180000,
      notes: [
        "Subscription-only pricing; the subscription is shown in the compute line.",
        "SaaS storage and transfer charges are excluded.",
      ],
    });
  });

  it("amortises on-prem hardware and sizes it for peak load", () => {
    expect(monthlyCostOnPrem(workload)).toEqual({
      compute: 9666.67,
      storage: 500,
      transfer: 2500,
      total: 12666.67,
      notes: ["Sized for peak with 1 Large server(s); no elasticity."],
    });
  });

  it("adds on-prem servers when peak load exceeds safe per-server capacity", () => {
    const highPeakWorkload = { ...workload, peakRps: 281 };

    expect(monthlyCostOnPrem(highPeakWorkload)).toEqual({
      compute: 19333.33,
      storage: 500,
      transfer: 2500,
      total: 22333.33,
      notes: ["Sized for peak with 2 Large server(s); no elasticity."],
    });
  });

  it("uses updated rate-card values from config", async () => {
    vi.resetModules();
    vi.doMock("../config", async (importOriginal) => {
      const actual = await importOriginal<typeof import("../config")>();

      return {
        ...actual,
        RATE_CARD: {
          ...actual.RATE_CARD,
          iaas: {
            ...actual.RATE_CARD.iaas,
            sizes: {
              ...actual.RATE_CARD.iaas.sizes,
              medium: {
                ...actual.RATE_CARD.iaas.sizes.medium,
                hourlyRateINR: 10,
              },
            },
          },
        },
      };
    });

    const { monthlyCostIaaSOnDemand: pricingWithChangedConfig } =
      await import("./pricing");
    const result = pricingWithChangedConfig(workload, "medium");

    expect(result.compute).toBe(7200);
  });
});
