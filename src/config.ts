export const HOURS_PER_MONTH = 720 as const;

export const SYSTEM = {
  targetUtilisation: 0.70,
  minInstances: 1,
  scaleUpDelayHours: 1,
} as const;
