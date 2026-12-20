import { describe, expect, it } from "vitest";
import { HOURS_PER_DAY } from "../config";
import { simulateElasticity } from "./elasticity";

const flatTraffic = (rps: number): number[] =>
  Array.from({ length: HOURS_PER_DAY }, () => rps);

describe("hourly elasticity simulation", () => {
  it("keeps a flat workload at its steady instance count", () => {
    const result = simulateElasticity(flatTraffic(70), 100, 4);

    expect(result.hourlyResults.every((hour) => hour.needed === 1)).toBe(true);
    expect(result.hourlyResults.every((hour) => hour.provisioned === 1)).toBe(
      true,
    );
    expect(result.slaBreachHours).toEqual([]);
    expect(result.totalCostWithScaling).toBe(96);
    expect(result.staticPeakCost).toBe(96);
    expect(result.savingsPercent).toBe(0);
  });

  it("uses the previous hour's capacity for a single-hour spike", () => {
    const traffic = flatTraffic(50);
    traffic[12] = 150;

    const result = simulateElasticity(traffic, 100, 5);

    expect(result.hourlyResults[12]).toMatchObject({
      rps: 150,
      needed: 3,
      provisioned: 1,
      shortfall: 80,
      cost: 5,
    });
    expect(result.slaBreachHours).toEqual([12]);
    expect(result.totalCostWithScaling).toBe(120);
    expect(result.staticPeakCost).toBe(360);
    expect(result.savingsPercent).toBe(66.67);
  });

  it("never provisions fewer than the configured minimum", () => {
    const result = simulateElasticity(flatTraffic(0), 100, 7);

    expect(result.hourlyResults.every((hour) => hour.needed === 1)).toBe(true);
    expect(result.hourlyResults.every((hour) => hour.provisioned === 1)).toBe(
      true,
    );
    expect(result.hourlyResults.every((hour) => hour.shortfall === 0)).toBe(
      true,
    );
  });

  it("keeps a flat zero-traffic day at the minimum with no SLA breaches", () => {
    const result = simulateElasticity(flatTraffic(0), 100, 7);

    expect(result.hourlyResults).toHaveLength(HOURS_PER_DAY);
    expect(result.hourlyResults.every((hour) => hour.rps === 0)).toBe(true);
    expect(result.hourlyResults.every((hour) => hour.provisioned === 1)).toBe(
      true,
    );
    expect(result.totalCostWithScaling).toBe(7 * HOURS_PER_DAY);
    expect(result.slaBreachHours).toEqual([]);
  });

  it("clears a sustained spike after the one-hour scale-up delay", () => {
    const traffic = flatTraffic(50);
    traffic[12] = 150;
    traffic[13] = 150;

    const result = simulateElasticity(traffic, 100, 5);

    expect(result.hourlyResults[12].shortfall).toBe(80);
    expect(result.hourlyResults[13]).toMatchObject({
      needed: 3,
      provisioned: 3,
      shortfall: 0,
    });
    expect(result.slaBreachHours).toEqual([12]);
    expect(result.totalCostWithScaling).toBe(130);
    expect(result.savingsPercent).toBe(63.89);
  });
});
