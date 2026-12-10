
export const STOCKOUT_TRIGGER_DAYS = 9.5;

export const NEAR_EXPIRY_TRIGGER_UNITS = 30;

export const NEAR_EXPIRY_BATCH_DAYS = 45;

export const NEAR_EXPIRY_PRIORITY_BASE = 50;
export const NEAR_EXPIRY_PRIORITY_PER_UNIT = 0.1;

export const TARGET_COVERAGE_DAYS = 12;

export const MIN_TRANSFER_UNITS = 15;

export const PROCUREMENT_COVERAGE_DAYS = 14;

export const CONTRACT_PRICE_FACTOR = 1.03;
export const EXPEDITED_PRICE_FACTOR = 1.15;
export const DEPOT_PRICE_FACTOR = 0.94;

export const MIN_CONFIDENCE_SCORE = 0.65;

const SCORE_WEIGHTS = { speed: 0.35, cost: 0.25, waste: 0.25, resilience: 0.15 } as const;

export function weightedScore(speed: number, cost: number, waste: number, resilience: number): number {
  return Math.round(
    speed * SCORE_WEIGHTS.speed +
      cost * SCORE_WEIGHTS.cost +
      waste * SCORE_WEIGHTS.waste +
      resilience * SCORE_WEIGHTS.resilience
  );
}
