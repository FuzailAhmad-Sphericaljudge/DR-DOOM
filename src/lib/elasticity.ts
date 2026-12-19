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

  const neededByHour = rpsByHour.map((rps) => {
    if (!Number.isFinite(rps) || rps < 0) {
      throw new RangeError("Hourly traffic must be a non-negative number.");
    }

    return Math.max(
      SYSTEM.minInstances,
      Math.ceil(rps / (capacityRps * SYSTEM.targetUtilisation)),
    );
  });

  const hourlyResults = rpsByHour.map((rps, hour): HourlyScalingResult => {
    const needed = neededByHour[hour];
    // The 24-hour profile repeats daily, so hour 0 follows hour 23.
    const previousHour =
      (hour - SYSTEM.scaleUpDelayHours + HOURS_PER_DAY) % HOURS_PER_DAY;
    const previousNeeded = neededByHour[previousHour];
    const provisioned =
      needed > previousNeeded
        ? Math.max(SYSTEM.minInstances, previousNeeded)
        : Math.max(SYSTEM.minInstances, needed);
    const shortfall = Math.max(
      0,
      rps - provisioned * capacityRps * SYSTEM.targetUtilisation,
    );

    return {
      hour,
      rps,
      needed,
      provisioned,
      shortfall,
      cost: provisioned * hourlyRateINR,
    };
  });

  const totalCostWithScaling = hourlyResults.reduce(
    (total, result) => total + result.cost,
    0,
  );
  const slaBreachHours = hourlyResults
    .filter((result) => result.shortfall > 0)
    .map((result) => result.hour);
  const peakInstances = Math.max(SYSTEM.minInstances, ...neededByHour);
  const staticPeakCost = peakInstances * hourlyRateINR * HOURS_PER_DAY;
  const savingsPercent =
    staticPeakCost === 0
      ? 0
      : ((staticPeakCost - totalCostWithScaling) / staticPeakCost) * 100;

  return {
    hourlyResults,
    totalCostWithScaling: roundToPaise(totalCostWithScaling),
    staticPeakCost: roundToPaise(staticPeakCost),
    savingsPercent: roundToPaise(savingsPercent),
    slaBreachHours,
  };
}
