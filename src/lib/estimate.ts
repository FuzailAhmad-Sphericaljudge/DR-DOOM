import {
  HOURS_PER_MONTH,
  RATE_CARD,
  SYSTEM,
} from "../config";
import {
  monthlyCostIaaSOnDemand,
  monthlyCostIaaSReserved,
  monthlyCostOnPrem,
  monthlyCostPaaS,
  monthlyCostSaaS,
  onPremServerCount,
  type IaaSSize,
  type MonthlyCostBreakdown,
} from "./pricing";
import { recommend } from "./recommend";
import { simulateElasticity } from "./elasticity";
import { optimizeMixedPlan } from "./mixed-plan";
import type {
  EstimateOption,
  EstimateResponse,
  WorkloadInput,
} from "./schemas";
import type {
  HourlyScalingResult,
  ScalingSimulationResult,
} from "./types";

const iaasSizes: IaaSSize[] = ["small", "medium", "large"];

function getRpsByHour(workload: WorkloadInput): number[] {
  return workload.hourlyTrafficCurve.map(
    (trafficShare) => workload.peakRps * trafficShare,
  );
}

function simulateFixedInstances(
  rpsByHour: readonly number[],
  capacityRps: number,
  instanceCount: number,
  hourlyRateINR: number,
): number[] {
  const hourlyResults = rpsByHour.map(
    (rps, hour): HourlyScalingResult => {
      const needed = Math.max(
        SYSTEM.minInstances,
        Math.ceil(rps / (capacityRps * SYSTEM.targetUtilisation)),
      );
      const shortfall = Math.max(
        0,
        rps - instanceCount * capacityRps * SYSTEM.targetUtilisation,
      );

      return {
        hour,
        rps,
        needed,
        provisioned: instanceCount,
        shortfall,
        cost: instanceCount * hourlyRateINR,
      };
    },
  );

  return hourlyResults
    .filter((result) => result.shortfall > 0)
    .map((result) => result.hour);
}

function createElasticOption(
  id: EstimateOption["id"],
  name: string,
  breakdown: MonthlyCostBreakdown,
  capacityPerInstanceRps: number,
  hourlyRateINR: number,
  rpsByHour: readonly number[],
  simulation = simulateElasticity(
    rpsByHour,
    capacityPerInstanceRps,
    hourlyRateINR,
  ),
): { option: EstimateOption; simulation: ScalingSimulationResult } {
  const instancesAtPeak = Math.max(
    SYSTEM.minInstances,
    ...simulation.hourlyResults.map((hour) => hour.provisioned),
  );

  return {
    option: {
      id,
      name,
      mode: "elastic",
      breakdown,
      capacityRps:
        instancesAtPeak *
        capacityPerInstanceRps *
        SYSTEM.targetUtilisation,
      instancesAtPeak,
      savingsPercent: simulation.savingsPercent,
      slaBreachHours: simulation.slaBreachHours,
    },
    simulation,
  };
}

function createReservedOption(
  size: IaaSSize,
  workload: WorkloadInput,
  rpsByHour: readonly number[],
): EstimateOption {
  const rateCard = RATE_CARD.iaas.sizes[size];
  const hourlyRateINR =
    rateCard.hourlyRateINR * (1 - RATE_CARD.iaas.reserved.discountRate);
  const slaBreachHours = simulateFixedInstances(
    rpsByHour,
    rateCard.capacityRps,
    SYSTEM.minInstances,
    hourlyRateINR,
  );
  const title = `${size[0].toUpperCase()}${size.slice(1)}`;

  return {
    id: `iaas-${size}-reserved`,
    name: `IaaS ${title} · reserved`,
    mode: "reserved",
    breakdown: monthlyCostIaaSReserved(workload, size),
    capacityRps:
      SYSTEM.minInstances *
      rateCard.capacityRps *
      SYSTEM.targetUtilisation,
    instancesAtPeak: SYSTEM.minInstances,
    savingsPercent: null,
    slaBreachHours,
  };
}

function createOnPremOption(
  workload: WorkloadInput,
  rpsByHour: readonly number[],
): EstimateOption {
  const serverCount = onPremServerCount(workload);
  const vm = RATE_CARD.onPrem;
  const monthlyCostPerServer =
    vm.oneTimePurchasePriceINR / vm.amortizationMonths +
    vm.monthlyPowerAndUpkeepINR;
  const slaBreachHours = simulateFixedInstances(
    rpsByHour,
    vm.vmSize.capacityRps,
    serverCount,
    monthlyCostPerServer / HOURS_PER_MONTH,
  );

  return {
    id: "on-prem",
    name: "On-prem Large server",
    mode: "fixed",
    breakdown: monthlyCostOnPrem(workload),
    capacityRps:
      serverCount * vm.vmSize.capacityRps * SYSTEM.targetUtilisation,
    instancesAtPeak: serverCount,
    savingsPercent: null,
    slaBreachHours,
  };
}

export function estimateWorkload(
  workload: WorkloadInput,
): EstimateResponse {
  const rpsByHour = getRpsByHour(workload);
  const costOptions: EstimateOption[] = [];

  for (const size of iaasSizes) {
    const rateCard = RATE_CARD.iaas.sizes[size];
    const title = `${size[0].toUpperCase()}${size.slice(1)}`;
    const { option: onDemandOption } = createElasticOption(
      `iaas-${size}-on-demand`,
      `IaaS ${title} · on-demand`,
      monthlyCostIaaSOnDemand(workload, size),
      rateCard.capacityRps,
      rateCard.hourlyRateINR,
      rpsByHour,
    );
    costOptions.push(onDemandOption, createReservedOption(size, workload, rpsByHour));
  }

  const paasInstance = RATE_CARD.paas.appInstance;
  const paas = createElasticOption(
    "paas",
    "PaaS app instance",
    monthlyCostPaaS(workload),
    paasInstance.capacityRps,
    paasInstance.hourlyRateINR,
    rpsByHour,
  );

  costOptions.push(
    paas.option,
    {
      id: "saas",
      name: "SaaS subscription",
      mode: "unlimited",
      breakdown: monthlyCostSaaS(workload),
      capacityRps: null,
      instancesAtPeak: null,
      savingsPercent: null,
      slaBreachHours: [],
    },
    createOnPremOption(workload, rpsByHour),
  );

  return {
    workloadName: workload.name,
    recommendation: recommend(workload),
    costOptions,
    hourlySimulation: paas.simulation,
    mixedPlan: optimizeMixedPlan(workload),
  };
}
