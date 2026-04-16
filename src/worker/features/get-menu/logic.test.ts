import { describe, it, expect } from 'vitest';
import { getWeekId, getWeekWindow } from './logic';

describe('getWeekId', () => {
  it('returns correct week ID for a Monday (2026-03-30 = W14)', () => {
    expect(getWeekId(new Date('2026-03-30T09:00:00Z'))).toBe('2026-W14');
  });

  it('returns correct week ID for a Friday in the same week', () => {
    expect(getWeekId(new Date('2026-04-03T09:00:00Z'))).toBe('2026-W14');
  });

  it('returns correct week ID for a Wednesday', () => {
    expect(getWeekId(new Date('2026-04-01T12:00:00Z'))).toBe('2026-W14');
  });

  it('handles Saturday — returns current (soon-to-end) week', () => {
    // Saturday 2026-04-04 is still in W14
    expect(getWeekId(new Date('2026-04-04T10:00:00Z'))).toBe('2026-W14');
  });

  it('handles Sunday — returns current (soon-to-end) week', () => {
    // Sunday 2026-04-05 is still in W14
    expect(getWeekId(new Date('2026-04-05T10:00:00Z'))).toBe('2026-W14');
  });

  it('handles year-boundary week (2026-01-01 is a Thursday → W01)', () => {
    expect(getWeekId(new Date('2026-01-01T00:00:00Z'))).toBe('2026-W01');
  });

  it('handles week 53 / year crossover (2026-01-01 belongs to 2026-W01, not 2025-W53)', () => {
    // 2025-12-29 is a Monday — ISO week: year 2026 W01 (Thursday is 2026-01-01)
    expect(getWeekId(new Date('2025-12-29T00:00:00Z'))).toBe('2026-W01');
  });

  it('handles a week clearly in the previous year (2025-12-22 = W52)', () => {
    expect(getWeekId(new Date('2025-12-22T00:00:00Z'))).toBe('2025-W52');
  });
});

describe('getWeekWindow', () => {
  it('Monday → uses current week and next week', () => {
    const result = getWeekWindow(new Date('2026-03-30T09:00:00Z'));
    expect(result.currentWeekId).toBe('2026-W14');
    expect(result.upcomingWeekId).toBe('2026-W15');
  });

  it('Friday → uses current week and next week', () => {
    const result = getWeekWindow(new Date('2026-04-03T17:00:00Z'));
    expect(result.currentWeekId).toBe('2026-W14');
    expect(result.upcomingWeekId).toBe('2026-W15');
  });

  it('Saturday → rolls forward to next Monday\'s week (BR-01)', () => {
    // Saturday 2026-04-04 → next Monday 2026-04-06 → W15; upcoming = W16
    const result = getWeekWindow(new Date('2026-04-04T10:00:00Z'));
    expect(result.currentWeekId).toBe('2026-W15');
    expect(result.upcomingWeekId).toBe('2026-W16');
  });

  it('Sunday → rolls forward to next Monday\'s week (BR-01)', () => {
    // Sunday 2026-04-05 → next Monday 2026-04-06 → W15; upcoming = W16
    const result = getWeekWindow(new Date('2026-04-05T10:00:00Z'));
    expect(result.currentWeekId).toBe('2026-W15');
    expect(result.upcomingWeekId).toBe('2026-W16');
  });

  it('year-boundary: Saturday 2025-12-27 → rolls to Mon 2025-12-29 → 2026-W01', () => {
    const result = getWeekWindow(new Date('2025-12-27T10:00:00Z'));
    expect(result.currentWeekId).toBe('2026-W01');
    expect(result.upcomingWeekId).toBe('2026-W02');
  });

  it('currentWeekId and upcomingWeekId are always different', () => {
    const dates = [
      '2026-03-30', '2026-04-01', '2026-04-03', '2026-04-04', '2026-04-05',
    ];
    for (const d of dates) {
      const result = getWeekWindow(new Date(`${d}T12:00:00Z`));
      expect(result.currentWeekId).not.toBe(result.upcomingWeekId);
    }
  });
});
