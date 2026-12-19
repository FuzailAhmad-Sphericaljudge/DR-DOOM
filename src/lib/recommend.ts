import { SYSTEM } from "../config";
import type { ServiceModel, Workload } from "./types";

export interface ServiceRecommendationRule {
  id: string;
  condition: string;
  reason: string;
  serviceModel: ServiceModel;
  matches: (workload: Workload) => boolean;
}

function isBurstyTraffic(workload: Workload): boolean {
  const average =
    workload.hourlyTrafficCurve.reduce((total, value) => total + value, 0) /
    workload.hourlyTrafficCurve.length;
  const peak = Math.max(...workload.hourlyTrafficCurve);

  return average > 0 && peak / average >= SYSTEM.burstyTrafficRatio;
}

const serviceSpecificMatchers = [
  (workload: Workload) => workload.needsOsControl,
  (workload: Workload) =>
    workload.workloadCategory === "standard-web-app" &&
    !workload.needsOsControl &&
    isBurstyTraffic(workload),
  (workload: Workload) =>
    workload.workloadCategory === "business-function" &&
    !workload.needsOsControl,
];

export const SERVICE_RULES: readonly ServiceRecommendationRule[] = [
  {
    id: "R1",
    condition: "The workload needs operating-system control.",
    reason: "IaaS provides control over the operating system and virtual machines.",
    serviceModel: "IaaS",
    matches: serviceSpecificMatchers[0],
  },
  {
    id: "R2",
    condition: `A standard web app needs no OS control and has traffic peaking at least ${SYSTEM.burstyTrafficRatio} times its daily average.`,
    reason: "PaaS avoids operating-system management while accommodating variable demand.",
    serviceModel: "PaaS",
    matches: serviceSpecificMatchers[1],
  },
  {
    id: "R3",
    condition: "The workload is a generic business function, such as email or ERP, with no OS-control requirement.",
    reason: "SaaS suits standard business functions and charges by user.",
    serviceModel: "SaaS",
    matches: serviceSpecificMatchers[2],
  },
  {
    id: "R8",
    condition: "No service-model rule above applies.",
    reason: "PaaS is the default for workloads without a specific OS-control or business-function signal.",
    serviceModel: "PaaS",
    matches: (workload) =>
      !serviceSpecificMatchers.some((matches) => matches(workload)),
  },
];

export function recommendServiceModel(workload: Workload): {
  serviceModel: ServiceModel;
  ruleId: string;
  reason: string;
} {
  const matchedRule = SERVICE_RULES.find((rule) => rule.matches(workload));

  if (!matchedRule) {
    throw new Error("No service-model rule matched the workload.");
  }

  return {
    serviceModel: matchedRule.serviceModel,
    ruleId: matchedRule.id,
    reason: matchedRule.reason,
  };
}
