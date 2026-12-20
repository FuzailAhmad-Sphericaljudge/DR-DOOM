"use client";

import { useState, type FormEvent } from "react";
import {
  HOURS_PER_DAY,
  TRAFFIC_CURVE_PRESETS,
  WORKLOAD_AUTOFILL,
  WORKLOAD_LIMITS,
} from "@/config";
import { WORKLOAD_PRESETS } from "@/lib/presets";
import { requestWorkloadAutofill } from "@/lib/client-autofill";
import type {
  HourlyTrafficCurve,
  Workload,
  WorkloadCategory,
} from "@/lib/types";
import TrafficCurveEditor from "@/components/TrafficCurveEditor";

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
  options: { minimum: number; maximum: number; integer?: boolean },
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
  if (parsed > options.maximum) {
    errors[key] = `${label} cannot exceed ${options.maximum}.`;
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
  const [description, setDescription] = useState("");
  const [autofillNotice, setAutofillNotice] = useState<string | null>(null);
  const [autofillError, setAutofillError] = useState<string | null>(null);
  const [isAutoFilling, setIsAutoFilling] = useState(false);

  function updateDraft(patch: Partial<WorkloadDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
    setSelectedPreset("custom");
    setErrors({});
    setAutofillNotice(null);
    onEdited();
  }

  async function autoFillFromDescription() {
    setAutofillError(null);
    setAutofillNotice(null);
    setIsAutoFilling(true);

    try {
      const result = await requestWorkloadAutofill(description);
      setDraft(toDraft(result.workload));
      setSelectedPreset(result.matchedPresetId ?? "custom");
      const curveShape = curveShapePresets.find(({ curve }) =>
        curve.every(
          (value, hour) => value === result.workload.hourlyTrafficCurve[hour],
        ),
      );
      setSelectedCurveShape(curveShape?.id ?? "custom");
      setErrors({});
      setAutofillNotice(result.notice);
      onEdited();
    } catch (error) {
      setAutofillError(
        error instanceof Error
          ? error.message
          : "The description could not be converted. Check it and try again.",
      );
    } finally {
      setIsAutoFilling(false);
    }
  }

  function selectWorkloadPreset(id: string) {
    setSelectedPreset(id);
    setErrors({});
    setAutofillNotice(null);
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
    setAutofillNotice(null);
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

  function updateCurveValue(hour: number, value: string) {
    const curvePercentages = [...draft.curvePercentages];
    curvePercentages[hour] = value;
    updateDraft({ curvePercentages });
    setSelectedCurveShape("custom");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: FormErrors = {};

    const name = draft.name.trim();
    if (!name) {
      nextErrors.name = "Workload name is required.";
    } else if (name.length > WORKLOAD_LIMITS.nameCharacters) {
      nextErrors.name = `Workload name cannot exceed ${WORKLOAD_LIMITS.nameCharacters} characters.`;
    }

    const users = parseNumber(
      draft.users,
      "Users",
      "users",
      nextErrors,
      {
        minimum: 1,
        maximum: WORKLOAD_LIMITS.users,
        integer: true,
      },
    );
    const peakRps = parseNumber(
      draft.peakRps,
      "Peak requests per second",
      "peakRps",
      nextErrors,
      { minimum: 0, maximum: WORKLOAD_LIMITS.peakRps },
    );
    const storageGB = parseNumber(
      draft.storageGB,
      "Storage",
      "storageGB",
      nextErrors,
      { minimum: 0, maximum: WORKLOAD_LIMITS.storageGB },
    );
    const dataOutGB = parseNumber(
      draft.dataOutGB,
      "Data transfer out",
      "dataOutGB",
      nextErrors,
      { minimum: 0, maximum: WORKLOAD_LIMITS.dataOutGB },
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

      <section className="mb-6 rounded-2xl border border-teal-100 bg-teal-50/70 p-4">
        <label htmlFor="workload-description" className="field-label">
          Describe it in plain English
        </label>
        <p className="mb-2 text-sm text-slate-600">
          Keyword autofill runs on this app. No external AI service or API key
          is used; review the suggested fields before analyzing.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <textarea
            id="workload-description"
            rows={3}
            maxLength={WORKLOAD_AUTOFILL.maxDescriptionCharacters}
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              setAutofillError(null);
              setAutofillNotice(null);
            }}
            disabled={isLoading || isAutoFilling}
            placeholder="Example: Food delivery app for 2,500 users, 90 RPS, 250 GB storage..."
            className="field-control min-h-24 flex-1"
          />
          <button
            type="button"
            onClick={autoFillFromDescription}
            disabled={isLoading || isAutoFilling}
            className="self-start rounded-xl border border-teal-800 bg-white px-4 py-2.5 text-sm font-semibold text-teal-900 hover:bg-teal-100 focus:outline-none focus:ring-4 focus:ring-teal-100 disabled:cursor-wait disabled:opacity-60"
          >
            {isAutoFilling ? "Filling..." : "Auto-fill fields"}
          </button>
        </div>
        {autofillError && (
          <p className="mt-2 text-sm text-rose-800" role="alert">
            {autofillError}
          </p>
        )}
        {autofillNotice && (
          <p className="mt-2 text-sm text-teal-900" role="status">
            {autofillNotice}
          </p>
        )}
      </section>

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

      <fieldset
        disabled={isLoading || isAutoFilling}
        aria-label="Workload inputs"
        className="contents"
      >
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="workload-name" className="field-label">
            Workload name
          </label>
          <input
            id="workload-name"
            maxLength={WORKLOAD_LIMITS.nameCharacters}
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
            max={WORKLOAD_LIMITS.users}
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
            max={WORKLOAD_LIMITS.peakRps}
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
            max={WORKLOAD_LIMITS.storageGB}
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
            max={WORKLOAD_LIMITS.dataOutGB}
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

      <TrafficCurveEditor
        values={draft.curvePercentages}
        options={curveShapePresets.map(({ id, label }) => ({ id, label }))}
        selectedShape={selectedCurveShape}
        errors={errors}
        onSelectShape={selectCurveShape}
        onChangeValue={updateCurveValue}
      />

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
      </fieldset>
    </form>
  );
}
