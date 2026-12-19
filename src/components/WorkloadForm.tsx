"use client";

import { useState, type FormEvent } from "react";
import { HOURS_PER_DAY, TRAFFIC_CURVE_PRESETS } from "@/config";
import { WORKLOAD_PRESETS } from "@/lib/presets";
import type {
  HourlyTrafficCurve,
  Workload,
  WorkloadCategory,
} from "@/lib/types";

interface WorkloadFormProps {
  isLoading: boolean;
  onAnalyze: (workload: Workload) => void;
  onEdited: () => void;
}

interface WorkloadDraft {
  name: string;
  users: string;
  peakRps: string;
  curvePercentages: string[];
  storageGB: string;
  dataOutGB: string;
  needsOsControl: boolean;
  dataMustStayOnCampus: boolean;
  sharedWithColleges: boolean;
  workloadCategory: WorkloadCategory;
}

type FormErrors = Record<string, string>;

function isWorkloadCategory(value: string): value is WorkloadCategory {
  return (
    value === "standard-web-app" ||
    value === "business-function" ||
    value === "other"
  );
}

const curveShapePresets = [
  ...WORKLOAD_PRESETS.map((preset) => ({
    id: preset.id,
    label: `${preset.label} profile`,
    curve: preset.workload.hourlyTrafficCurve,
  })),
  {
    id: "flat",
    label: "Flat all day",
    curve: TRAFFIC_CURVE_PRESETS.flat,
  },
];

function toPercentages(curve: readonly number[]): string[] {
  return curve.map((value) => String(Math.round(value * 100)));
}

function toDraft(workload: Workload): WorkloadDraft {
  return {
    name: workload.name,
    users: String(workload.users),
    peakRps: String(workload.peakRps),
    curvePercentages: toPercentages(workload.hourlyTrafficCurve),
    storageGB: String(workload.storageGB),
    dataOutGB: String(workload.dataOutGB),
    needsOsControl: workload.needsOsControl,
    dataMustStayOnCampus: workload.dataMustStayOnCampus,
    sharedWithColleges: workload.sharedWithColleges ?? false,
    workloadCategory: workload.workloadCategory ?? "other",
  };
}

function parseNumber(
  value: string,
  label: string,
  key: string,
  errors: FormErrors,
  options: { minimum: number; integer?: boolean },
): number | undefined {
  if (value.trim() === "") {
    errors[key] = `${label} is required.`;
    return undefined;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    errors[key] = `${label} must be a valid number.`;
    return undefined;
  }
  if (parsed < options.minimum) {
    errors[key] = `${label} must be at least ${options.minimum}.`;
    return undefined;
  }
  if (options.integer && !Number.isInteger(parsed)) {
    errors[key] = `${label} must be a whole number.`;
    return undefined;
  }

  return parsed;
}

function parseTrafficCurve(
  percentages: string[],
  errors: FormErrors,
): HourlyTrafficCurve | undefined {
  if (percentages.length !== HOURS_PER_DAY) {
    errors.hourlyTrafficCurve = `Enter exactly ${HOURS_PER_DAY} hourly values.`;
    return undefined;
  }

  const values: number[] = [];
  percentages.forEach((value, hour) => {
    const parsed = Number(value);
    if (value.trim() === "" || !Number.isFinite(parsed)) {
      errors[`curve-${hour}`] = "Enter a valid percentage.";
    } else if (parsed < 0 || parsed > 100) {
      errors[`curve-${hour}`] = "Use a value from 0% to 100%.";
    } else {
      values.push(parsed / 100);
    }
  });

  if (Object.keys(errors).some((key) => key.startsWith("curve-"))) {
    return undefined;
  }

  return [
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
  ];
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} className="mt-1 text-sm text-rose-700">
      {message}
    </p>
  ) : null;
}

export default function WorkloadForm({
  isLoading,
  onAnalyze,
  onEdited,
}: WorkloadFormProps) {
  const firstPreset = WORKLOAD_PRESETS[0];
  const [selectedPreset, setSelectedPreset] = useState(firstPreset.id);
  const [selectedCurveShape, setSelectedCurveShape] = useState(firstPreset.id);
  const [draft, setDraft] = useState(() => toDraft(firstPreset.workload));
  const [errors, setErrors] = useState<FormErrors>({});

  function updateDraft(patch: Partial<WorkloadDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
    setSelectedPreset("custom");
    setErrors({});
    onEdited();
  }

  function selectWorkloadPreset(id: string) {
    setSelectedPreset(id);
    setErrors({});
    onEdited();

    if (id === "custom") {
      return;
    }

    const preset = WORKLOAD_PRESETS.find((item) => item.id === id);
    if (!preset) {
      setErrors({ preset: "The selected workload preset is unavailable." });
      return;
    }

    setDraft(toDraft(preset.workload));
    setSelectedCurveShape(preset.id);
  }

  function selectCurveShape(id: string) {
    setSelectedCurveShape(id);
    setSelectedPreset("custom");
    setErrors({});
    onEdited();

    if (id === "custom") {
      return;
    }

    const shape = curveShapePresets.find((item) => item.id === id);
    if (!shape) {
      setErrors({ hourlyTrafficCurve: "The selected curve is unavailable." });
      return;
    }

    setDraft((current) => ({
      ...current,
      curvePercentages: toPercentages(shape.curve),
    }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: FormErrors = {};

    const name = draft.name.trim();
    if (!name) {
      nextErrors.name = "Workload name is required.";
    }

    const users = parseNumber(
      draft.users,
      "Users",
      "users",
      nextErrors,
      { minimum: 1, integer: true },
    );
    const peakRps = parseNumber(
      draft.peakRps,
      "Peak requests per second",
      "peakRps",
      nextErrors,
      { minimum: 0 },
    );
    const storageGB = parseNumber(
      draft.storageGB,
      "Storage",
      "storageGB",
      nextErrors,
      { minimum: 0 },
    );
    const dataOutGB = parseNumber(
      draft.dataOutGB,
      "Data transfer out",
      "dataOutGB",
      nextErrors,
      { minimum: 0 },
    );
    const hourlyTrafficCurve = parseTrafficCurve(
      draft.curvePercentages,
      nextErrors,
    );

    if (
      Object.keys(nextErrors).length > 0 ||
      users === undefined ||
      peakRps === undefined ||
      storageGB === undefined ||
      dataOutGB === undefined ||
      hourlyTrafficCurve === undefined
    ) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    onAnalyze({
      name,
      users,
      peakRps,
      hourlyTrafficCurve,
      storageGB,
      dataOutGB,
      needsOsControl: draft.needsOsControl,
      dataMustStayOnCampus: draft.dataMustStayOnCampus,
      sharedWithColleges: draft.sharedWithColleges,
      workloadCategory: draft.workloadCategory,
    });
  }

  const errorList = Object.entries(errors);

  return (
    <form
      className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
      noValidate
      onSubmit={submit}
    >
      <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-teal-700">01 / Workload</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight">
            Describe what you are building
          </h2>
        </div>
        <div className="w-full sm:w-64">
          <label
            htmlFor="workload-preset"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Use-case preset
          </label>
          <select
            id="workload-preset"
            value={selectedPreset}
            onChange={(event) => selectWorkloadPreset(event.target.value)}
            className="field-control"
          >
            <option value="college-erp">College ERP</option>
            <option value="food-delivery">Food delivery</option>
            <option value="custom">Custom workload</option>
          </select>
        </div>
      </div>

      {errorList.length > 0 && (
        <div
          className="mb-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
          role="alert"
        >
          <p className="font-semibold">Please correct these inputs:</p>
          <ul className="mt-2 list-inside list-disc">
            {errorList.map(([key, message]) => (
              <li key={key}>{message}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="workload-name" className="field-label">
            Workload name
          </label>
          <input
            id="workload-name"
            value={draft.name}
            onChange={(event) => updateDraft({ name: event.target.value })}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "workload-name-error" : undefined}
            className="field-control"
            autoComplete="off"
          />
          <FieldError id="workload-name-error" message={errors.name} />
        </div>

        <div>
          <label htmlFor="workload-category" className="field-label">
            Workload type
          </label>
          <select
            id="workload-category"
            value={draft.workloadCategory}
            onChange={(event) => {
              const { value } = event.target;
              if (isWorkloadCategory(value)) {
                updateDraft({ workloadCategory: value });
              } else {
                setErrors({
                  workloadCategory: "Select a valid workload type.",
                });
              }
            }}
            className="field-control"
          >
            <option value="standard-web-app">Standard web app</option>
            <option value="business-function">Business function (email/ERP)</option>
            <option value="other">Other / not sure</option>
          </select>
        </div>

        <div>
          <label htmlFor="users" className="field-label">
            Users
          </label>
          <input
            id="users"
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            value={draft.users}
            onChange={(event) => updateDraft({ users: event.target.value })}
            aria-invalid={Boolean(errors.users)}
            aria-describedby={errors.users ? "users-error" : undefined}
            className="field-control"
          />
          <FieldError id="users-error" message={errors.users} />
        </div>

        <div>
          <label htmlFor="peak-rps" className="field-label">
            Peak requests per second
          </label>
          <input
            id="peak-rps"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={draft.peakRps}
            onChange={(event) => updateDraft({ peakRps: event.target.value })}
            aria-invalid={Boolean(errors.peakRps)}
            aria-describedby={errors.peakRps ? "peak-rps-error" : undefined}
            className="field-control"
          />
          <FieldError id="peak-rps-error" message={errors.peakRps} />
        </div>

        <div>
          <label htmlFor="storage-gb" className="field-label">
            Storage (GB)
          </label>
          <input
            id="storage-gb"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={draft.storageGB}
            onChange={(event) => updateDraft({ storageGB: event.target.value })}
            aria-invalid={Boolean(errors.storageGB)}
            aria-describedby={errors.storageGB ? "storage-error" : undefined}
            className="field-control"
          />
          <FieldError id="storage-error" message={errors.storageGB} />
        </div>

        <div>
          <label htmlFor="data-out-gb" className="field-label">
            Monthly data transfer out (GB)
          </label>
          <input
            id="data-out-gb"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={draft.dataOutGB}
            onChange={(event) =>
              updateDraft({ dataOutGB: event.target.value })
            }
            aria-invalid={Boolean(errors.dataOutGB)}
            aria-describedby={errors.dataOutGB ? "data-out-error" : undefined}
            className="field-control"
          />
          <FieldError id="data-out-error" message={errors.dataOutGB} />
        </div>
      </div>

      <section
        className="mt-7 rounded-2xl bg-slate-50 p-4 sm:p-5"
        aria-labelledby="traffic-curve-heading"
      >
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 id="traffic-curve-heading" className="font-semibold">
              24-hour traffic curve
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Each value is a percentage of your peak RPS.
            </p>
          </div>
          <div className="w-full sm:w-64">
            <label htmlFor="curve-shape" className="sr-only">
              Traffic curve preset shape
            </label>
            <select
              id="curve-shape"
              value={selectedCurveShape}
              onChange={(event) => selectCurveShape(event.target.value)}
              className="field-control"
            >
              {curveShapePresets.map((shape) => (
                <option key={shape.id} value={shape.id}>
                  {shape.label}
                </option>
              ))}
              <option value="custom">Custom / edit values</option>
            </select>
          </div>
        </div>

        {errors.hourlyTrafficCurve && (
          <p className="mb-3 text-sm text-rose-700" role="alert">
            {errors.hourlyTrafficCurve}
          </p>
        )}

        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
          {draft.curvePercentages.map((percentage, hour) => (
            <label
              key={hour}
              className="rounded-lg border border-slate-200 bg-white p-2"
            >
              <span className="mb-1 block text-xs font-medium text-slate-500">
                {String(hour).padStart(2, "0")}:00
              </span>
              <span className="flex items-center gap-1">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  inputMode="numeric"
                  value={percentage}
                  onChange={(event) => {
                    const curvePercentages = [...draft.curvePercentages];
                    curvePercentages[hour] = event.target.value;
                    updateDraft({ curvePercentages });
                    setSelectedCurveShape("custom");
                  }}
                  aria-label={`Traffic at ${String(hour).padStart(2, "0")}:00 as a percentage of peak`}
                  aria-invalid={Boolean(errors[`curve-${hour}`])}
                  aria-describedby={
                    errors[`curve-${hour}`] ? `curve-${hour}-error` : undefined
                  }
                  className="w-full rounded-md border border-slate-200 px-2 py-1 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100"
                />
                <span aria-hidden="true" className="text-xs text-slate-500">
                  %
                </span>
              </span>
              <FieldError
                id={`curve-${hour}-error`}
                message={errors[`curve-${hour}`]}
              />
            </label>
          ))}
        </div>
      </section>

      <fieldset className="mt-7">
        <legend className="font-semibold">Deployment requirements</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="toggle-card">
            <input
              type="checkbox"
              checked={draft.needsOsControl}
              onChange={(event) =>
                updateDraft({ needsOsControl: event.target.checked })
              }
              className="size-4 accent-teal-700"
            />
            <span>Need OS-level control?</span>
          </label>
          <label className="toggle-card">
            <input
              type="checkbox"
              checked={draft.dataMustStayOnCampus}
              onChange={(event) =>
                updateDraft({ dataMustStayOnCampus: event.target.checked })
              }
              className="size-4 accent-teal-700"
            />
            <span>Data must stay on campus?</span>
          </label>
          <label className="toggle-card">
            <input
              type="checkbox"
              checked={draft.sharedWithColleges}
              onChange={(event) =>
                updateDraft({ sharedWithColleges: event.target.checked })
              }
              className="size-4 accent-teal-700"
            />
            <span>Shared with colleges/clubs?</span>
          </label>
        </div>
      </fieldset>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-slate-500">
          Estimates use ABES Cloud&apos;s fictional rate card.
        </p>
        <button
          type="submit"
          disabled={isLoading}
          className="rounded-xl bg-teal-800 px-6 py-3 font-semibold text-white transition hover:bg-teal-900 focus:outline-none focus:ring-4 focus:ring-teal-200 disabled:cursor-wait disabled:opacity-70"
        >
          {isLoading ? "Calculating..." : "Analyze workload"}
        </button>
      </div>
    </form>
  );
}
