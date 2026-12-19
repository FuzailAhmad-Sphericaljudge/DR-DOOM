import { estimateWorkload } from "../../../lib/estimate";
import {
  estimateResponseSchema,
  workloadSchema,
} from "../../../lib/schemas";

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

  const parsed = workloadSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        error: "Workload input is invalid.",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join(".") || "workload",
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  const estimate = estimateResponseSchema.parse(
    estimateWorkload(parsed.data),
  );
  return Response.json(estimate);
}
