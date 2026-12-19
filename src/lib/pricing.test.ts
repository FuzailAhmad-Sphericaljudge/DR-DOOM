import { afterEach, describe, expect, it, vi } from "vitest";
import { WORKLOAD_PRESETS } from "./presets";
import {
  monthlyCostIaaSOnDemand,
  monthlyCostIaaSReserved,
  monthlyCostOnPrem,
  monthlyCostPaaS,
  monthlyCostSaaS,
} from "./pricing";

const workload = WORKLOAD_PRESETS[0].workload;
const oneInstancePerHour = Array.from({ length: 24 }, () => 1);

describe("monthly pricing", () => {
  afterEach(() => {
    vi.doUnmock("../config");
    vi.resetModules();
  });

  it("prices on-demand IaaS using monthly instance-hours", () => {
    expect(
      monthlyCostIaaSOnDemand(workload, "medium", oneInstancePerHour),
    ).toEqual({
      compute: 5760,
      storage: 500,
      transfer: 2500,
      total: 8760,
      notes: [
        "Repeats the selected 24-hour instance-count curve across the billing month.",
      ],
    });
  });

  it("repeats the configured instance-count stub for all 30 days", () => {
    expect(monthlyCostIaaSOnDemand(workload, "small")).toMatchObject({
      compute: 3840,
      total: 6840,
    });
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

  it("prices PaaS from the hourly instance count curve", () => {
    expect(monthlyCostPaaS(workload, oneInstancePerHour)).toEqual({
      compute: 4320,
      storage: 500,
      transfer: 2500,
      total: 7320,
      notes: [
        "Repeats the selected 24-hour instance-count curve across the billing month.",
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
    const result = pricingWithChangedConfig(
      workload,
      "medium",
      oneInstancePerHour,
    );

    expect(result.compute).toBe(7200);
  });
});
