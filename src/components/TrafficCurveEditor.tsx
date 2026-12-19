"use client";

export interface TrafficCurveOption {
  id: string;
  label: string;
}

interface TrafficCurveEditorProps {
  values: string[];
  options: readonly TrafficCurveOption[];
  selectedShape: string;
  errors: Record<string, string>;
  onSelectShape: (id: string) => void;
  onChangeValue: (hour: number, value: string) => void;
}

export default function TrafficCurveEditor({
  values,
  options,
  selectedShape,
  errors,
  onSelectShape,
  onChangeValue,
}: TrafficCurveEditorProps) {
  return (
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
            value={selectedShape}
            onChange={(event) => onSelectShape(event.target.value)}
            className="field-control"
          >
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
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
        {values.map((percentage, hour) => (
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
                onChange={(event) => onChangeValue(hour, event.target.value)}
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
            {errors[`curve-${hour}`] && (
              <span
                id={`curve-${hour}-error`}
                className="mt-1 block text-xs text-rose-700"
              >
                {errors[`curve-${hour}`]}
              </span>
            )}
          </label>
        ))}
      </div>
    </section>
  );
}
