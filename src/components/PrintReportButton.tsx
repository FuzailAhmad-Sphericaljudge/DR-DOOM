"use client";

export default function PrintReportButton() {
  return (
    <div className="print-hide mb-5 flex justify-end">
      <button
        type="button"
        onClick={() => window.print()}
        className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 focus:outline-none focus:ring-4 focus:ring-teal-100"
      >
        Print or save as PDF
      </button>
    </div>
  );
}
