import {
  estimateErrorResponseSchema,
  workloadAutofillResponseSchema,
} from "@/lib/schemas";
import type { WorkloadAutofillResponse } from "@/lib/schemas";

export async function requestWorkloadAutofill(
  description: string,
): Promise<WorkloadAutofillResponse> {
  const response = await fetch("/api/describe-workload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ description }),
  });

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error("The workload autofill API returned invalid JSON.");
  }

  if (!response.ok) {
    const apiError = estimateErrorResponseSchema.safeParse(body);
    if (!apiError.success) {
      throw new Error(`Autofill request failed (${response.status}).`);
    }

    const details = apiError.data.issues
      ?.map((issue) => `${issue.path}: ${issue.message}`)
      .join(" ");
    throw new Error(
      details ? `${apiError.data.error} ${details}` : apiError.data.error,
    );
  }

  const parsed = workloadAutofillResponseSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error("The workload autofill API returned an invalid response.");
  }

  return parsed.data;
}
