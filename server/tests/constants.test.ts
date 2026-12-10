import { describe, expect, it } from 'vitest';
import { weightedScore } from '../engine/constants.ts';

describe('weightedScore', () => {
  it('returns the input when all components are equal (weights sum to 1)', () => {
    expect(weightedScore(80, 80, 80, 80)).toBe(80);
  });

  it('weights speed above resilience', () => {
    expect(weightedScore(100, 0, 0, 0)).toBe(35);
    expect(weightedScore(0, 0, 0, 100)).toBe(15);
  });
});
