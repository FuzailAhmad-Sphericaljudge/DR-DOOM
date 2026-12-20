import {
  HOURS_PER_DAY,
  HOURS_PER_MONTH,
  RATE_CARD,
  SYSTEM,
} from "../config";
import {
  monthlyCostIaaSOnDemand,
  type IaaSSize,
  type MonthlyCostBreakdown,
} from "./pricing";
import type { WorkloadInput } from "./schemas";

export interface MixedPlanResult {
  size: IaaSSize;
  reservedInstances: number;
  onDemandPeakInstances: number;
  reservedComputeINR: number;
  onDemandComputeINR: number;
  breakdown: MonthlyCostBreakdown;
  allOnDemandMonthlyCost: number;
  savingsINR: number;
  savingsPercent: number;
  slaBreachHours: number[];
}

interface MixedSimulation {
  hourlyOnDemandInstances: number[];
  slaBreachHours: number[];
}

const iaasSizes: IaaSSize[] = ["small", "medium", "large"];

function roundToPaise(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function simulateMixedInstances(
  rpsByHour: readonly number[],
  capacityRps: number,
  reservedInstances: number,
): MixedSimulation {
  const needed = rpsByHour.map((rps) =>
    Math.max(
      SYSTEM.minInstances,
      Math.ceil(rps / (capacityRps * SYSTEM.targetUtilisation)),
    ),
  );
  const hourlyOnDemandInstances = needed.map((neededInstances, hour) => {
    const previousHour =
      (hour - SYSTEM.scaleUpDelayHours + HOURS_PER_DAY) % HOURS_PER_DAY;
    const requiredOnDemand = Math.max(0, neededInstances - reservedInstances);
    const previousOnDemand = Math.max(
      0,
      needed[previousHour] - reservedInstances,
    );

    return requiredOnDemand > previousOnDemand
      ? previousOnDemand
      : requiredOnDemand;
  });
  const hourlyTotalInstances = hourlyOnDemandInstances.map(
    (onDemandInstances) => reservedInstances + onDemandInstances,
  );
  const slaBreachHours = rpsByHour
    .map((rps, hour) =>
      rps >
      hourlyTotalInstances[hour] *
        capacityRps *
        SYSTEM.targetUtilisation
        ? hour
        : -1,
    )
    .filter((hour) => hour >= 0);

  return {
    hourlyOnDemandInstances,
    slaBreachHours,
  };
}

function getReservedCandidates(
  neededByHour: readonly number[],
  maximumInstances: number,
): number[] {
  const candidates = new Set<number>([1, maximumInstances]);

  neededByHour.forEach((neededInstances, hour) => {
    const previousHour =
      (hour - SYSTEM.scaleUpDelayHours + HOURS_PER_DAY) % HOURS_PER_DAY;
    const previousInstances = neededByHour[previousHour];
    const demandLevel =
      neededInstances > previousInstances
        ? previousInstances
        : neededInstances;

    for (const candidate of [
      demandLevel - 1,
      demandLevel,
      demandLevel + 1,
    ]) {
      if (candidate >= 1 && candidate <= maximumInstances) {
        candidates.add(candidate);
      }
    }
  });

  return [...candidates].sort((first, second) => first - second);
}

function createBreakdown(
  compute: number,
  storage: number,
  transfer: number,
  notes: string[],
): MonthlyCostBreakdown {
  const roundedCompute = roundToPaise(compute);
  const roundedStorage = roundToPaise(storage);
  const roundedTransfer = roundToPaise(transfer);

  return {
    compute: roundedCompute,
    storage: roundedStorage,
    transfer: roundedTransfer,
    total: roundToPaise(roundedCompute + roundedStorage + roundedTransfer),
    notes,
  };
}

export function optimizeMixedPlan(
  workload: WorkloadInput,
): MixedPlanResult {
  const rpsByHour = workload.hourlyTrafficCurve.map(
    (share) => workload.peakRps * share,
  );
  const daysPerMonth = HOURS_PER_MONTH / HOURS_PER_DAY;
  const storage = workload.storageGB * RATE_CARD.storage.pricePerGBMonthINR;
  const transfer =
    workload.dataOutGB * RATE_CARD.dataTransferOut.pricePerGBINR;
  const allOnDemandMonthlyCost = Math.min(
    ...iaasSizes.map(
      (size) => monthlyCostIaaSOnDemand(workload, size).total,
    ),
  );
  let bestPlan: MixedPlanResult | undefined;

  for (const size of iaasSizes) {
    const rate = RATE_CARD.iaas.sizes[size];
    const reservedHourlyRate =
      rate.hourlyRateINR * (1 - RATE_CARD.iaas.reserved.discountRate);
    const neededByHour = rpsByHour.map((rps) =>
      Math.max(
        SYSTEM.minInstances,
        Math.ceil(rps / (rate.capacityRps * SYSTEM.targetUtilisation)),
      ),
    );
    const neededAtPeak = Math.max(...neededByHour);

    for (const reservedInstances of getReservedCandidates(
      neededByHour,
      neededAtPeak,
    )) {
      const simulation = simulateMixedInstances(
        rpsByHour,
        rate.capacityRps,
        reservedInstances,
      );
      const reservedComputeINR =
        reservedInstances * reservedHourlyRate * HOURS_PER_MONTH;
      const onDemandComputeINR =
        simulation.hourlyOnDemandInstances.reduce(
          (total, instances) => total + instances * rate.hourlyRateINR,
          0,
        ) * daysPerMonth;
      const breakdown = createBreakdown(
        reservedComputeINR + onDemandComputeINR,
        storage,
        transfer,
        [
          `Reserved instances are billed for all ${HOURS_PER_MONTH} hours.`,
          "On-demand overflow follows the configured scale-up delay.",
        ],
      );
      const savingsINR = roundToPaise(
        allOnDemandMonthlyCost - breakdown.total,
      );
      const candidate: MixedPlanResult = {
        size,
        reservedInstances,
        onDemandPeakInstances: Math.max(
          0,
          ...simulation.hourlyOnDemandInstances,
        ),
        reservedComputeINR: roundToPaise(reservedComputeINR),
        onDemandComputeINR: roundToPaise(onDemandComputeINR),
        breakdown,
        allOnDemandMonthlyCost,
        savingsINR,
        savingsPercent:
          allOnDemandMonthlyCost === 0
            ? 0
            : roundToPaise((savingsINR / allOnDemandMonthlyCost) * 100),
        slaBreachHours: simulation.slaBreachHours,
      };

      if (!bestPlan || candidate.breakdown.total < bestPlan.breakdown.total) {
        bestPlan = candidate;
      }
    }
  }

  if (!bestPlan) {
    throw new Error("Unable to find a mixed reserved and on-demand plan.");
  }

  return bestPlan;
}
