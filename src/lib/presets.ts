import type { WorkloadPreset } from "@/lib/types";

export const WORKLOAD_PRESETS: readonly WorkloadPreset[] = [
  {
    id: "college-erp",
    label: "College ERP",
    description: "Campus ERP with class-hour peaks and student records.",
    workload: {
      name: "College ERP",
      users: 1200,
      peakRps: 180,
      workloadCategory: "business-function",
      hourlyTrafficCurve: [
        0.05, 0.04, 0.04, 0.04, 0.05, 0.08,
        0.18, 0.42, 0.75, 0.92, 0.96, 1.00,
        0.85, 0.80, 0.88, 0.96, 0.90, 0.62,
        0.38, 0.26, 0.18, 0.12, 0.08, 0.06,
      ],
      storageGB: 250,
      dataOutGB: 500,
      needsOsControl: false,
      dataMustStayOnCampus: true,
      sharedWithColleges: false,
      budget: 8000,
    },
  },
  {
    id: "food-delivery",
    label: "Food delivery",
    description: "Food ordering workload with lunch and dinner peaks.",
    workload: {
      name: "Food delivery",
      users: 800,
      peakRps: 220,
      workloadCategory: "standard-web-app",
      hourlyTrafficCurve: [
        0.08, 0.06, 0.05, 0.04, 0.05, 0.08,
        0.14, 0.28, 0.42, 0.50, 0.55, 0.68,
        0.75, 0.60, 0.45, 0.38, 0.50, 0.76,
        0.92, 1.00, 0.95, 0.72, 0.42, 0.18,
      ],
      storageGB: 120,
      dataOutGB: 1500,
      needsOsControl: false,
      dataMustStayOnCampus: false,
      sharedWithColleges: false,
      budget: 12000,
    },
  },
];
