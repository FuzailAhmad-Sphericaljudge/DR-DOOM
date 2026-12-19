import { HOURS_PER_DAY, SYSTEM } from "../config";
import type {
  HourlyScalingResult,
  ScalingSimulationResult,
} from "./types";

function roundToPaise(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function simulateElasticity(
  rpsByHour: readonly number[],
  capacityRps: number,
  hourlyRateINR: number,
): ScalingSimulationResult {
  if (rpsByHour.length !== HOURS_PER_DAY) {
    throw new RangeError(`Traffic curve must contain ${HOURS_PER_DAY} hourly values.`);
  }
  if (!Number.isFinite(capacityRps) || capacityRps <= 0) {
    throw new RangeError("Instance capacity must be a positive number.");
  }
  if (!Number.isFinite(hourlyRateINR) || hourlyRateINR < 0) {
    throw new RangeError("Hourly instance rate must be a non-negative number.");
  }

  const hourlyResults = rpsByHour.map((rps, hour): HourlyScalingResult => {
    if (!Number.isFinite(rps) || rps < 0) {
      throw new RangeError("Hourly traffic must be a non-negative number.");
    }

    const needed = Math.max(
      SYSTEM.minInstances,
      Math.ceil(rps / (capacityRps * SYSTEM.targetUtilisation)),
    );

    return {
      hour,
      rps,
      needed,
      provisioned: needed,
      cost: needed * hourlyRateINR,
    };
  });

  const totalCostWithScaling = hourlyResults.reduce(
    (total, result) => total + result.cost,
    0,
  );

  return {
    hourlyResults,
    totalCostWithScaling: roundToPaise(totalCostWithScaling),
  };
}
