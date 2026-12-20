import {
  workloadAutofillRequestSchema,
  workloadAutofillResponseSchema,
} from "../../../lib/schemas";
import { parseWorkloadDescription } from "../../../lib/workload-autofill";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Request body must contain valid JSON." },
      { status: 400 },
    );
  }

  const parsed = workloadAutofillRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        error: "Description is invalid.",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join(".") || "description",
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  const result = parseWorkloadDescription(parsed.data.description);
  return Response.json(
    workloadAutofillResponseSchema.parse({
      ...result,
      method: "keyword",
    }),
  );
}
