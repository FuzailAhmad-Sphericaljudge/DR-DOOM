import { SYSTEM } from "../config";
import type {
  DeploymentModel,
  RecommendationResult,
  ServiceModel,
  Workload,
} from "./types";

export interface RecommendationRule {
  id: string;
  dimension: "service" | "deployment";
  condition: string;
  reason: string;
  serviceModel?: ServiceModel;
  deploymentModel?: DeploymentModel;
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

export const SERVICE_RULES: readonly RecommendationRule[] = [
  {
    id: "R1",
    dimension: "service",
    condition: "The workload needs operating-system control.",
    reason: "IaaS provides control over the operating system and virtual machines.",
    serviceModel: "IaaS",
    matches: serviceSpecificMatchers[0],
  },
  {
    id: "R2",
    dimension: "service",
    condition: `A standard web app needs no OS control and has traffic peaking at least ${SYSTEM.burstyTrafficRatio} times its daily average.`,
    reason: "PaaS avoids operating-system management while accommodating variable demand.",
    serviceModel: "PaaS",
    matches: serviceSpecificMatchers[1],
  },
  {
    id: "R3",
    dimension: "service",
    condition: "The workload is a generic business function, such as email or ERP, with no OS-control requirement.",
    reason: "SaaS suits standard business functions and charges by user.",
    serviceModel: "SaaS",
    matches: serviceSpecificMatchers[2],
  },
  {
    id: "R8",
    dimension: "service",
    condition: "No service-model rule above applies.",
    reason: "PaaS is the default for workloads without a specific OS-control or business-function signal.",
    serviceModel: "PaaS",
    matches: (workload) =>
      !serviceSpecificMatchers.some((matches) => matches(workload)),
  },
];

const deploymentSpecificMatchers = [
  (workload: Workload) =>
    workload.dataMustStayOnCampus && isBurstyTraffic(workload),
  (workload: Workload) =>
    workload.dataMustStayOnCampus && !isBurstyTraffic(workload),
  (workload: Workload) =>
    workload.sharedWithColleges === true && !workload.dataMustStayOnCampus,
];

export const DEPLOYMENT_RULES: readonly RecommendationRule[] = [
  {
    id: "R4",
    dimension: "deployment",
    condition: `Data must stay on campus and traffic peaks at least ${SYSTEM.burstyTrafficRatio} times its daily average.`,
    reason: "Hybrid keeps campus data on-site while providing public-cloud capacity for bursts.",
    deploymentModel: "hybrid",
    matches: deploymentSpecificMatchers[0],
  },
  {
    id: "R5",
    dimension: "deployment",
    condition: `Data must stay on campus and traffic peaks less than ${SYSTEM.burstyTrafficRatio} times its daily average.`,
    reason: "Private deployment keeps campus-required data within controlled infrastructure.",
    deploymentModel: "private",
    matches: deploymentSpecificMatchers[1],
  },
  {
    id: "R6",
    dimension: "deployment",
    condition: "The workload is shared with other colleges or clubs and is not restricted to one campus.",
    reason: "Community deployment shares infrastructure with colleges or clubs that have common needs.",
    deploymentModel: "community",
    matches: deploymentSpecificMatchers[2],
  },
  {
    id: "R7",
    dimension: "deployment",
    condition: "No on-campus data residency or shared-community requirement is set.",
    reason: "Public deployment is the default when no campus or community constraint applies.",
    deploymentModel: "public",
    matches: (workload) =>
      !deploymentSpecificMatchers.some((matches) => matches(workload)),
  },
];

export const RECOMMENDATION_RULES: readonly RecommendationRule[] = [
  ...SERVICE_RULES,
  ...DEPLOYMENT_RULES,
].sort(
  (left, right) => Number(left.id.slice(1)) - Number(right.id.slice(1)),
);

export function recommendServiceModel(workload: Workload): {
  serviceModel: ServiceModel;
  ruleId: string;
  reason: string;
} {
  const matchedRule = SERVICE_RULES.find((rule) => rule.matches(workload));

  if (!matchedRule?.serviceModel) {
    throw new Error("No service-model rule matched the workload.");
  }

  return {
    serviceModel: matchedRule.serviceModel,
    ruleId: matchedRule.id,
    reason: matchedRule.reason,
  };
}

export function recommendDeploymentModel(workload: Workload): {
  deploymentModel: DeploymentModel;
  ruleId: string;
  reason: string;
} {
  const matchedRule = DEPLOYMENT_RULES.find((rule) => rule.matches(workload));

  if (!matchedRule?.deploymentModel) {
    throw new Error("No deployment-model rule matched the workload.");
  }

  return {
    deploymentModel: matchedRule.deploymentModel,
    ruleId: matchedRule.id,
    reason: matchedRule.reason,
  };
}

export function recommend(workload: Workload): RecommendationResult {
  const service = recommendServiceModel(workload);
  const deployment = recommendDeploymentModel(workload);
  const selectedRuleIds = new Set([service.ruleId, deployment.ruleId]);

  return {
    serviceModel: service.serviceModel,
    deploymentModel: deployment.deploymentModel,
    reason: `${service.reason} ${deployment.reason}`,
    firedRuleIds: RECOMMENDATION_RULES
      .filter((rule) => selectedRuleIds.has(rule.id))
      .map((rule) => rule.id),
  };
}
