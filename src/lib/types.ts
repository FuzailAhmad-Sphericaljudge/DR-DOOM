export type HourlyTrafficCurve = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export interface Workload {
  name: string;
  users: number;
  peakRps: number;
  workloadCategory?: WorkloadCategory;
  /** 24 hourly multipliers of peakRps, each from 0 to 1. */
  hourlyTrafficCurve: HourlyTrafficCurve;
  storageGB: number;
  dataOutGB: number;
  needsOsControl: boolean;
  dataMustStayOnCampus: boolean;
  sharedWithColleges?: boolean;
  /** Optional monthly budget in INR. */
  budget?: number;
}

export type WorkloadCategory =
  | "standard-web-app"
  | "business-function"
  | "other";

export type ServiceModel = "IaaS" | "PaaS" | "SaaS";

export type DeploymentModel =
  | "public"
  | "private"
  | "hybrid"
  | "community";

export interface RecommendationResult {
  serviceModel: ServiceModel;
  deploymentModel: DeploymentModel;
  reason: string;
  firedRuleIds: string[];
}

export interface CostBreakdownResult {
  computeINR: number;
  storageINR: number;
  dataTransferOutINR: number;
  totalMonthlyINR: number;
}

export interface CostComparisonResult {
  serviceModel: ServiceModel;
  deploymentModel: DeploymentModel;
  breakdown: CostBreakdownResult;
}

export interface HourlyScalingResult {
  hour: number;
  rps: number;
  needed: number;
  provisioned: number;
  shortfall: number;
  cost: number;
}

export interface ScalingSimulationResult {
  hourlyResults: HourlyScalingResult[];
  /** Costs for the supplied 24-hour curve, in INR. */
  totalCostWithScaling: number;
  staticPeakCost: number;
  savingsPercent: number;
  slaBreachHours: number[];
}

export interface AnalysisResult {
  recommendation: RecommendationResult;
  costComparisons: CostComparisonResult[];
  scalingSimulation: ScalingSimulationResult;
}

export interface WorkloadPreset {
  id: string;
  label: string;
  description: string;
  workload: Workload;
}
