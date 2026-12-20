import { TRAFFIC_CURVE_PRESETS } from "../config";
import { WORKLOAD_PRESETS } from "./presets";
import type { Workload, WorkloadCategory } from "./types";

export interface WorkloadAutofillResult {
  workload: Workload;
  matchedPresetId: "college-erp" | "food-delivery" | null;
  notice: string;
}

function parseQuantity(
  description: string,
  pattern: RegExp,
  integer: boolean,
): number | undefined {
  const match = description.match(pattern);
  if (!match) {
    return undefined;
  }

  const value = Number(match[1].replaceAll(",", ""));
  const multiplier =
    match[2]?.toLowerCase() === "m"
      ? 1_000_000
      : match[2]?.toLowerCase() === "k"
        ? 1_000
        : 1;
  const quantity = value * multiplier;
  if (!Number.isFinite(quantity) || quantity < 0) {
    return undefined;
  }

  const roundedQuantity = integer ? Math.round(quantity) : quantity;
  return roundedQuantity <= Number.MAX_SAFE_INTEGER
    ? roundedQuantity
    : undefined;
}

function parseStorage(description: string): number | undefined {
  return (
    parseQuantity(
      description,
      /\bstorage(?:\s+(?:of|is|:))?\s*([\d,]+(?:\.\d+)?)\s*gb\b/i,
      false,
    ) ??
    parseQuantity(
      description,
      /\b([\d,]+(?:\.\d+)?)\s*gb\s*(?:of\s+)?storage\b/i,
      false,
    )
  );
}

function parseDataOut(description: string): number | undefined {
  return (
    parseQuantity(
      description,
      /\b(?:data\s+transfer\s+out|data\s+out|egress)(?:\s+(?:of|is|:))?\s*([\d,]+(?:\.\d+)?)\s*gb\b/i,
      false,
    ) ??
    parseQuantity(
      description,
      /\b([\d,]+(?:\.\d+)?)\s*gb\s*(?:of\s+)?(?:data\s+transfer\s+out|data\s+out|egress)\b/i,
      false,
    )
  );
}

export function parseWorkloadDescription(
  description: string,
): WorkloadAutofillResult {
  const lowerDescription = description.toLowerCase();
  const matchedPreset = /food|deliver|restaurant|meal|ordering/.test(
    lowerDescription,
  )
    ? WORKLOAD_PRESETS.find((preset) => preset.id === "food-delivery")
    : /college|campus|erp|student|university|admission/.test(
          lowerDescription,
        )
      ? WORKLOAD_PRESETS.find((preset) => preset.id === "college-erp")
      : undefined;
  const base = matchedPreset ?? WORKLOAD_PRESETS[0];
  const users = parseQuantity(
    description,
    /\b([\d,]+(?:\.\d+)?)\s*(k|m)?\s*(?:users?|people|customers|students)\b/i,
    true,
  );
  const peakRps = parseQuantity(
    description,
    /\b([\d,]+(?:\.\d+)?)\s*(k|m)?\s*(?:rps|requests?\s*(?:per|\/)\s*second|req\/s)\b/i,
    false,
  );
  const isSteady = /\b(?:steady|flat|constant|uniform)\b/.test(
    lowerDescription,
  );
  const workloadCategory: WorkloadCategory =
    /erp|email|payroll|student records|business/.test(lowerDescription)
      ? "business-function"
      : /web|website|app|delivery|api|platform/.test(lowerDescription)
        ? "standard-web-app"
        : matchedPreset?.workload.workloadCategory ?? "other";

  const workload: Workload = {
    ...base.workload,
    name: matchedPreset?.label ?? "Custom workload",
    users: users && users >= 1 ? users : base.workload.users,
    peakRps: peakRps ?? base.workload.peakRps,
    hourlyTrafficCurve: isSteady
      ? TRAFFIC_CURVE_PRESETS.flat
      : base.workload.hourlyTrafficCurve,
    storageGB: parseStorage(description) ?? base.workload.storageGB,
    dataOutGB: parseDataOut(description) ?? base.workload.dataOutGB,
    needsOsControl:
      /\b(?:os[\s-]?(?:level\s+)?control|root access|operating system control)\b/i.test(
        description,
      ) || (matchedPreset?.workload.needsOsControl ?? false),
    dataMustStayOnCampus:
      /\b(?:on[\s-]?campus|campus only|on[\s-]?prem|private cloud)\b/i.test(
        description,
      ) || (matchedPreset?.workload.dataMustStayOnCampus ?? false),
    sharedWithColleges:
      /\b(?:shared|multi[\s-]?tenant|multiple colleges|clubs)\b/i.test(
        description,
      ) || (matchedPreset?.workload.sharedWithColleges ?? false),
    workloadCategory,
  };

  return {
    workload,
    matchedPresetId: matchedPreset?.id === "college-erp" ||
      matchedPreset?.id === "food-delivery"
      ? matchedPreset.id
      : null,
    notice: matchedPreset
      ? `Filled from the ${matchedPreset.label} preset and detected details. Review the fields before estimating.`
      : "Filled a custom workload using the College ERP preset as a baseline. Review the fields before estimating.",
  };
}
