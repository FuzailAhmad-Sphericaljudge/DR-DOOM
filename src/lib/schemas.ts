import { z } from "zod";
import {
  HOURS_PER_DAY,
  WORKLOAD_AUTOFILL,
  WORKLOAD_LIMITS,
} from "../config";
import type { HourlyTrafficCurve } from "./types";

const curveValueSchema = z
  .number()
  .finite()
  .min(0, "Traffic curve values cannot be negative.")
  .max(1, "Traffic curve values cannot exceed 1.");

const hourlyTrafficCurveSchema = z
  .array(curveValueSchema)
  .length(HOURS_PER_DAY, `Traffic curve must contain ${HOURS_PER_DAY} values.`)
  .transform(
    (values): HourlyTrafficCurve => [
      values[0],
      values[1],
      values[2],
      values[3],
      values[4],
      values[5],
      values[6],
      values[7],
      values[8],
      values[9],
      values[10],
      values[11],
      values[12],
      values[13],
      values[14],
      values[15],
      values[16],
      values[17],
      values[18],
      values[19],
      values[20],
      values[21],
      values[22],
      values[23],
    ],
  );

export const workloadSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Workload name is required.")
      .max(
        WORKLOAD_LIMITS.nameCharacters,
        `Workload name cannot exceed ${WORKLOAD_LIMITS.nameCharacters} characters.`,
      ),
    users: z
      .number()
      .int()
      .min(1, "Users must be at least 1.")
      .max(WORKLOAD_LIMITS.users, `Users cannot exceed ${WORKLOAD_LIMITS.users}.`),
    peakRps: z
      .number()
      .finite()
      .min(0, "Peak RPS cannot be negative.")
      .max(
        WORKLOAD_LIMITS.peakRps,
        `Peak RPS cannot exceed ${WORKLOAD_LIMITS.peakRps}.`,
      ),
    workloadCategory: z
      .enum(["standard-web-app", "business-function", "other"])
      .optional(),
    hourlyTrafficCurve: hourlyTrafficCurveSchema,
    storageGB: z
      .number()
      .finite()
      .min(0, "Storage cannot be negative.")
      .max(
        WORKLOAD_LIMITS.storageGB,
        `Storage cannot exceed ${WORKLOAD_LIMITS.storageGB} GB.`,
      ),
    dataOutGB: z
      .number()
      .finite()
      .min(0, "Data transfer out cannot be negative.")
      .max(
        WORKLOAD_LIMITS.dataOutGB,
        `Data transfer out cannot exceed ${WORKLOAD_LIMITS.dataOutGB} GB.`,
      ),
    needsOsControl: z.boolean(),
    dataMustStayOnCampus: z.boolean(),
    sharedWithColleges: z.boolean().optional(),
    budget: z
      .number()
      .finite()
      .min(0, "Budget cannot be negative.")
      .max(
        WORKLOAD_LIMITS.budgetINR,
        `Budget cannot exceed INR ${WORKLOAD_LIMITS.budgetINR}.`,
      )
      .optional(),
  })
  .strict();

const recommendationSchema = z
  .object({
    serviceModel: z.enum(["IaaS", "PaaS", "SaaS"]),
    deploymentModel: z.enum(["public", "private", "hybrid", "community"]),
    reason: z.string().min(1),
    firedRuleIds: z.array(z.string().min(1)),
  })
  .strict();

const hourlyScalingResultSchema = z
  .object({
    hour: z.number().int().min(0).max(HOURS_PER_DAY - 1),
    rps: z.number().finite().min(0),
    needed: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    provisioned: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    shortfall: z.number().finite().min(0),
    cost: z.number().finite().min(0),
  })
  .strict();

const scalingSimulationSchema = z
  .object({
    hourlyResults: z
      .array(hourlyScalingResultSchema)
      .length(HOURS_PER_DAY),
    totalCostWithScaling: z.number().finite().min(0),
    staticPeakCost: z.number().finite().min(0),
    savingsPercent: z.number().finite(),
    slaBreachHours: z
      .array(z.number().int().min(0).max(HOURS_PER_DAY - 1)),
  })
  .strict();

const monthlyCostBreakdownSchema = z
  .object({
    compute: z.number().finite().min(0),
    storage: z.number().finite().min(0),
    transfer: z.number().finite().min(0),
    total: z.number().finite().min(0),
    notes: z.array(z.string()),
  })
  .strict();

export const estimateOptionSchema = z
  .object({
    id: z.enum([
      "iaas-small-on-demand",
      "iaas-small-reserved",
      "iaas-medium-on-demand",
      "iaas-medium-reserved",
      "iaas-large-on-demand",
      "iaas-large-reserved",
      "paas",
      "saas",
      "on-prem",
    ]),
    name: z.string().min(1),
    mode: z.enum(["elastic", "reserved", "fixed", "unlimited"]),
    breakdown: monthlyCostBreakdownSchema,
    capacityRps: z.number().finite().min(0).nullable(),
    instancesAtPeak: z
      .number()
      .int()
      .min(1)
      .max(Number.MAX_SAFE_INTEGER)
      .nullable(),
    savingsPercent: z.number().finite().nullable(),
    slaBreachHours: z
      .array(z.number().int().min(0).max(HOURS_PER_DAY - 1)),
  })
  .strict();

const mixedPlanSchema = z
  .object({
    size: z.enum(["small", "medium", "large"]),
    reservedInstances: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
    onDemandPeakInstances: z
      .number()
      .int()
      .min(0)
      .max(Number.MAX_SAFE_INTEGER),
    reservedComputeINR: z.number().finite().min(0),
    onDemandComputeINR: z.number().finite().min(0),
    breakdown: monthlyCostBreakdownSchema,
    allOnDemandMonthlyCost: z.number().finite().min(0),
    savingsINR: z.number().finite(),
    savingsPercent: z.number().finite(),
    slaBreachHours: z
      .array(z.number().int().min(0).max(HOURS_PER_DAY - 1)),
  })
  .strict();

export const estimateResponseSchema = z
  .object({
    workloadName: z.string().min(1),
    recommendation: recommendationSchema,
    costOptions: z.array(estimateOptionSchema).min(1),
    hourlySimulation: scalingSimulationSchema,
    mixedPlan: mixedPlanSchema,
  })
  .strict();

export const estimateErrorResponseSchema = z
  .object({
    error: z.string().min(1),
    issues: z
      .array(
        z
          .object({
            path: z.string(),
            message: z.string().min(1),
          })
          .strict(),
      )
      .optional(),
  })
  .strict();

const scenarioIdSchema = z.string().regex(/^[0-9a-f]{12}$/);
const scenarioNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(WORKLOAD_LIMITS.nameCharacters);

export const createScenarioSchema = z
  .object({
    name: scenarioNameSchema.optional(),
    workload: workloadSchema,
  })
  .strict();

export const createdScenarioResponseSchema = z
  .object({
    id: scenarioIdSchema,
    name: scenarioNameSchema,
    createdAt: z.string().datetime(),
  })
  .strict();

export const scenarioResponseSchema = createdScenarioResponseSchema
  .extend({
    workload: workloadSchema,
    estimate: estimateResponseSchema,
  })
  .strict();

export const workloadAutofillRequestSchema = z
  .object({
    description: z
      .string()
      .trim()
      .min(3)
      .max(WORKLOAD_AUTOFILL.maxDescriptionCharacters),
  })
  .strict();

export const workloadAutofillResponseSchema = z
  .object({
    workload: workloadSchema,
    matchedPresetId: z.enum(["college-erp", "food-delivery"]).nullable(),
    method: z.literal("keyword"),
    notice: z.string().min(1),
  })
  .strict();

export type EstimateOption = z.infer<typeof estimateOptionSchema>;
export type EstimateResponse = z.infer<typeof estimateResponseSchema>;
export type EstimateErrorResponse = z.infer<
  typeof estimateErrorResponseSchema
>;
export type ScenarioResponse = z.infer<typeof scenarioResponseSchema>;
export type WorkloadAutofillResponse = z.infer<
  typeof workloadAutofillResponseSchema
>;
export type WorkloadInput = z.infer<typeof workloadSchema>;
