import { describe, expect, it } from 'vitest';
import { getWeekMenus } from './query';

// Minimal D1Database stub for unit tests
function makeD1Stub(rows: object[]): D1Database {
  return {
    prepare: () => ({
      bind: () => ({
        all: async () => ({ results: rows }),
      }),
    }),
  } as unknown as D1Database;
}

const BASE_ROW = {
  week_id: '2026-W14',
  day: 'maandag',
  name: 'Soep',
  price: 1.7,
  is_vegetarian: 0,
  notes: null,
  sort_order: 1,
  week_start: '2026-03-30',
  week_end: '2026-04-03',
};

describe('getWeekMenus', () => {
  it('returns empty Map when weekIds is empty', async () => {
    const db = makeD1Stub([]);
    const result = await getWeekMenus(db, []);
    expect(result.size).toBe(0);
  });

  it('returns empty Map when D1 returns no rows (BR-03)', async () => {
    const db = makeD1Stub([]);
    const result = await getWeekMenus(db, ['2026-W14', '2026-W15']);
    expect(result.size).toBe(0);
  });

  it('assembles a single menu item into the correct week and day', async () => {
    const db = makeD1Stub([BASE_ROW]);
    const result = await getWeekMenus(db, ['2026-W14', '2026-W15']);

    expect(result.has('2026-W14')).toBe(true);
    const week = result.get('2026-W14');
    if (!week) throw new Error('expected 2026-W14 in result');
    expect(week.weekId).toBe('2026-W14');
    expect(week.weekStartDate).toBe('2026-03-30');
    expect(week.days).toHaveLength(1);
    expect(week.days[0]?.day).toBe('maandag');
    expect(week.days[0]?.items).toHaveLength(1);
    expect(week.days[0]?.items[0]).toEqual({ name: 'Soep', price: 1.7, isVegetarian: false });
  });

  it('maps is_vegetarian=1 to isVegetarian:true', async () => {
    const db = makeD1Stub([{ ...BASE_ROW, is_vegetarian: 1 }]);
    const result = await getWeekMenus(db, ['2026-W14']);
    expect(result.get('2026-W14')?.days[0]?.items[0]?.isVegetarian).toBe(true);
  });

  it('sorts days in DAY_ORDER regardless of row order (BR-04)', async () => {
    const rows = [
      { ...BASE_ROW, day: 'vrijdag', sort_order: 1 },
      { ...BASE_ROW, day: 'maandag', sort_order: 2 },
      { ...BASE_ROW, day: 'woensdag', sort_order: 3 },
    ];
    const db = makeD1Stub(rows);
    const result = await getWeekMenus(db, ['2026-W14']);
    const days = result.get('2026-W14')?.days.map((d) => d.day);
    expect(days).toEqual(['maandag', 'woensdag', 'vrijdag']);
  });

  it('collects day notes and deduplicates them (BR-06)', async () => {
    const rows = [
      { ...BASE_ROW, notes: 'No Waste Friday' },
      { ...BASE_ROW, sort_order: 2, name: 'Salade', notes: 'No Waste Friday' },
      { ...BASE_ROW, sort_order: 3, name: 'Dessert', notes: 'Speciale actie' },
    ];
    const db = makeD1Stub(rows);
    const result = await getWeekMenus(db, ['2026-W14']);
    const notes = result.get('2026-W14')?.days[0]?.notes;
    expect(notes).toEqual(['No Waste Friday', 'Speciale actie']);
  });

  it('handles two weeks in the same result set', async () => {
    const rows = [
      { ...BASE_ROW, week_id: '2026-W14', week_start: '2026-03-30', week_end: '2026-04-03' },
      {
        ...BASE_ROW,
        week_id: '2026-W15',
        week_start: '2026-04-06',
        week_end: '2026-04-10',
        sort_order: 1,
      },
    ];
    const db = makeD1Stub(rows);
    const result = await getWeekMenus(db, ['2026-W14', '2026-W15']);
    expect(result.has('2026-W14')).toBe(true);
    expect(result.has('2026-W15')).toBe(true);
  });

  it('absent weekId in result means null for that week (BR-03)', async () => {
    const db = makeD1Stub([BASE_ROW]); // Only W14
    const result = await getWeekMenus(db, ['2026-W14', '2026-W15']);
    expect(result.has('2026-W15')).toBe(false);
  });
});
