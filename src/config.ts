export const HOURS_PER_MONTH = 720 as const;
export const HOURS_PER_DAY = 24 as const;
export const SCENARIO_STORAGE = {
  retryAttempts: 1,
  retryDelayMs: 300,
} as const;

export const WORKLOAD_AUTOFILL = {
  maxDescriptionCharacters: 500,
} as const;

export const WORKLOAD_LIMITS = {
  nameCharacters: 120,
  users: 10_000_000,
  peakRps: 1_000_000,
  storageGB: 1_000_000,
  dataOutGB: 1_000_000,
  budgetINR: 1_000_000_000_000,
} as const;

export const TRAFFIC_CURVE_PRESETS = {
  flat: [
    1, 1, 1, 1, 1, 1, 1, 1,
    1, 1, 1, 1, 1, 1, 1, 1,
    1, 1, 1, 1, 1, 1, 1, 1,
  ],
} as const;

export const SYSTEM = {
  targetUtilisation: 0.70,
  minInstances: 1,
  scaleUpDelayHours: 1,
  burstyTrafficRatio: 2,
} as const;

const IAAS_SMALL = {
  vcpu: 2,
  memoryGB: 4,
  hourlyRateINR: 4,
  capacityRps: 100,
} as const;

const IAAS_MEDIUM = {
  vcpu: 4,
  memoryGB: 8,
  hourlyRateINR: 8,
  capacityRps: 200,
} as const;

const IAAS_LARGE = {
  vcpu: 8,
  memoryGB: 16,
  hourlyRateINR: 16,
  capacityRps: 400,
} as const;

export const RATE_CARD = {
  iaas: {
    sizes: {
      small: IAAS_SMALL,
      medium: IAAS_MEDIUM,
      large: IAAS_LARGE,
    },
    reserved: {
      discountRate: 0.40,
      billedHoursPerMonth: HOURS_PER_MONTH,
    },
  },
  paas: {
    appInstance: {
      hourlyRateINR: 6,
      instancesPerScaleUp: 1,
      capacityRps: 150,
    },
  },
  saas: {
    monthlyRatePerUserINR: 150,
    capacityRps: "unlimited",
  },
  onPrem: {
    vmSize: IAAS_LARGE,
    oneTimePurchasePriceINR: 240000,
    amortizationMonths: 36,
    monthlyPowerAndUpkeepINR: 3000,
  },
  storage: {
    pricePerGBMonthINR: 2,
  },
  dataTransferOut: {
    pricePerGBINR: 5,
  },
} as const;
