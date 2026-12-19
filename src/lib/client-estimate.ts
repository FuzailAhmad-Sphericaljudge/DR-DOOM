import {
  estimateErrorResponseSchema,
  estimateResponseSchema,
} from "@/lib/schemas";
import type { EstimateResponse } from "@/lib/schemas";
import type { Workload } from "@/lib/types";

export async function requestEstimate(
  workload: Workload,
): Promise<EstimateResponse> {
  const response = await fetch("/api/estimate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(workload),
  });

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error("The estimate API returned invalid JSON.");
  }

  if (!response.ok) {
    const apiError = estimateErrorResponseSchema.safeParse(body);
    if (!apiError.success) {
      throw new Error(`Estimate request failed (${response.status}).`);
    }

    const details = apiError.data.issues
      ?.map((issue) => `${issue.path}: ${issue.message}`)
      .join(" ");
    throw new Error(
      details ? `${apiError.data.error} ${details}` : apiError.data.error,
    );
  }

  const estimate = estimateResponseSchema.safeParse(body);
  if (!estimate.success) {
    throw new Error("The estimate API returned an invalid response.");
  }

  return estimate.data;
}
