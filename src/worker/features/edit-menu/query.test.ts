import { describe, expect, it } from 'vitest';
import { getWeek, listWeeks } from './query';

// ── D1 stub helpers ─────────────────────────────────────────────────────────

function makeD1Stub(batchResults: unknown[][], firstResults?: unknown[]) {
  return {
    batch: async () => batchResults.map((results) => ({ results })),
    prepare: (_sql: string) => ({
      bind: (..._args: unknown[]) => ({
        all: async () => ({ results: firstResults ?? [] }),
        first: async () => firstResults?.[0] ?? null,
      }),
      first: async () => firstResults?.[0] ?? null,
      all: async () => ({ results: firstResults ?? [] }),
    }),
  } as unknown as D1Database;
}

// ── listWeeks ───────────────────────────────────────────────────────────────

describe('listWeeks', () => {
  const weekRows = [
    { week_id: '2026-W14', week_start: '2026-03-30', week_end: '2026-04-03', item_count: 5 },
    { week_id: '2026-W13', week_start: '2026-03-23', week_end: '2026-03-27', item_count: 3 },
  ];

  it('returns mapped week summaries', async () => {
    const db = makeD1Stub([[{ total: 2 }], weekRows]);
    const result = await listWeeks(db, 1);
    expect(result.weeks).toHaveLength(2);
    expect(result.weeks[0]).toEqual({
      weekId: '2026-W14',
      weekStart: '2026-03-30',
      weekEnd: '2026-04-03',
      itemCount: 5,
    });
  });

  it('sets hasMore=false when all weeks fit on first page', async () => {
    const db = makeD1Stub([[{ total: 2 }], weekRows]);
    const result = await listWeeks(db, 1);
    expect(result.total).toBe(2);
    expect(result.hasMore).toBe(false);
  });

  it('sets hasMore=true when more pages exist', async () => {
    const db = makeD1Stub([[{ total: 15 }], weekRows]);
    const result = await listWeeks(db, 1);
    expect(result.hasMore).toBe(true);
  });

  it('clamps page to 1 for invalid values (BR-E05)', async () => {
    const db = makeD1Stub([[{ total: 0 }], []]);
    const result = await listWeeks(db, -5);
    expect(result.page).toBe(1);
  });

  it('clamps page to 1 for NaN (BR-E05)', async () => {
    const db = makeD1Stub([[{ total: 0 }], []]);
    const result = await listWeeks(db, Number.NaN);
    expect(result.page).toBe(1);
  });

  it('returns empty list when no weeks stored', async () => {
    const db = makeD1Stub([[{ total: 0 }], []]);
    const result = await listWeeks(db, 1);
    expect(result.weeks).toHaveLength(0);
    expect(result.hasMore).toBe(false);
  });
});

// ── getWeek ─────────────────────────────────────────────────────────────────

describe('getWeek', () => {
  const itemRows = [
    {
      day: 'maandag',
      name: 'Soep',
      price: 1.7,
      is_vegetarian: 0,
      notes: null,
      sort_order: 0,
      week_start: '2026-03-30',
      week_end: '2026-04-03',
    },
    {
      day: 'maandag',
      name: 'Broodje',
      price: 2.18,
      is_vegetarian: 1,
      notes: null,
      sort_order: 1,
      week_start: '2026-03-30',
      week_end: '2026-04-03',
    },
    {
      day: 'maandag',
      name: '',
      price: 0,
      is_vegetarian: 0,
      notes: 'No Waste Monday',
      sort_order: 2,
      week_start: '2026-03-30',
      week_end: '2026-04-03',
    },
  ];

  function makeGetWeekDb(rows: unknown[], weekRow?: unknown) {
    return {
      prepare: (_sql: string) => ({
        bind: (..._args: unknown[]) => ({
          all: async () => ({ results: rows }),
          first: async () => weekRow ?? null,
        }),
      }),
    } as unknown as D1Database;
  }

  it('assembles WeekMenu from item rows', async () => {
    const db = makeGetWeekDb(itemRows);
    const result = await getWeek(db, '2026-W14');
    expect(result).not.toBeNull();
    expect(result?.weekId).toBe('2026-W14');
    expect(result?.days).toHaveLength(1);
    expect(result?.days[0]?.items).toHaveLength(2);
    expect(result?.days[0]?.notes).toEqual(['No Waste Monday']);
  });

  it('maps is_vegetarian=1 to isVegetarian:true', async () => {
    const db = makeGetWeekDb(itemRows);
    const result = await getWeek(db, '2026-W14');
    const broodje = result?.days[0]?.items.find((i) => i.name === 'Broodje');
    expect(broodje?.isVegetarian).toBe(true);
  });

  it('maps is_vegetarian=0 to isVegetarian:false', async () => {
    const db = makeGetWeekDb(itemRows);
    const result = await getWeek(db, '2026-W14');
    const soep = result?.days[0]?.items.find((i) => i.name === 'Soep');
    expect(soep?.isVegetarian).toBe(false);
  });

  it('returns null when week does not exist', async () => {
    const db = makeGetWeekDb([], null);
    const result = await getWeek(db, '2026-W99');
    expect(result).toBeNull();
  });

  it('returns empty days array when week exists but has no items', async () => {
    const db = makeGetWeekDb([], {
      week_id: '2026-W14',
      week_start: '2026-03-30',
      week_end: '2026-04-03',
    });
    const result = await getWeek(db, '2026-W14');
    expect(result).not.toBeNull();
    expect(result?.days).toHaveLength(0);
  });

  it('deduplicates notes within a day', async () => {
    const rows = [
      ...itemRows,
      {
        day: 'maandag',
        name: '',
        price: 0,
        is_vegetarian: 0,
        notes: 'No Waste Monday',
        sort_order: 3,
        week_start: '2026-03-30',
        week_end: '2026-04-03',
      },
    ];
    const db = makeGetWeekDb(rows);
    const result = await getWeek(db, '2026-W14');
    expect(result?.days[0]?.notes).toHaveLength(1);
  });
});
