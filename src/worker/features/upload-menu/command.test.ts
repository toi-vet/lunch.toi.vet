import { describe, expect, it, vi } from 'vitest';
import type { WeekMenu } from '../../shared/types';
import { saveWeekMenu } from './command';

const WEEK_MENU: WeekMenu = {
  weekId: '2026-W14',
  weekStartDate: '2026-03-30',
  weekEndDate: '2026-04-03',
  days: [
    {
      day: 'maandag',
      items: [
        { name: 'Soep', price: 1.7, isVegetarian: false },
        { name: 'Broodje', price: 2.18, isVegetarian: true },
      ],
      notes: ['No Waste Monday'],
    },
    {
      day: 'vrijdag',
      items: [],
      notes: ['No-Waste Friday!', 'team Appel catering'],
    },
  ],
};

function makeD1Stub() {
  const statements: { sql: string; bindings: unknown[] }[] = [];

  const makePrepared = (sql: string) => ({
    bind: (...args: unknown[]) => {
      const entry = { sql, bindings: args };
      statements.push(entry);
      return entry as unknown as D1PreparedStatement;
    },
  });

  const db = {
    prepare: (sql: string) => makePrepared(sql),
    batch: vi.fn().mockResolvedValue([]),
    _statements: statements,
  } as unknown as D1Database & { _statements: typeof statements };

  return db;
}

describe('saveWeekMenu', () => {
  it('calls db.batch() exactly once', async () => {
    const db = makeD1Stub();
    await saveWeekMenu(db, WEEK_MENU);
    expect((db as unknown as { batch: ReturnType<typeof vi.fn> }).batch).toHaveBeenCalledTimes(1);
  });

  it('first statement is INSERT OR REPLACE INTO weeks', async () => {
    const db = makeD1Stub();
    await saveWeekMenu(db, WEEK_MENU);
    const stmts = (db as unknown as { _statements: { sql: string }[] })._statements;
    expect(stmts[0]?.sql).toMatch(/INSERT OR REPLACE INTO weeks/i);
  });

  it('second statement is DELETE FROM menu_items for the week', async () => {
    const db = makeD1Stub();
    await saveWeekMenu(db, WEEK_MENU);
    const stmts = (db as unknown as { _statements: { sql: string; bindings: unknown[] }[] })
      ._statements;
    expect(stmts[1]?.sql).toMatch(/DELETE FROM menu_items/i);
    expect(stmts[1]?.bindings[0]).toBe('2026-W14');
  });

  it('returns correct itemCount (items + notes rows)', async () => {
    const db = makeD1Stub();
    // maandag: 2 items + 1 note = 3; vrijdag: 0 items + 2 notes = 2 → total 5
    const count = await saveWeekMenu(db, WEEK_MENU);
    expect(count).toBe(5);
  });

  it('stores note rows with name="" and price=0 (BR-U09)', async () => {
    const db = makeD1Stub();
    await saveWeekMenu(db, WEEK_MENU);
    const stmts = (db as unknown as { _statements: { sql: string; bindings: unknown[] }[] })
      ._statements;
    const noteStmt = stmts.find((s) => s.bindings[5] === 'No Waste Monday');
    expect(noteStmt).toBeDefined();
    expect(noteStmt?.bindings[2]).toBe(''); // name = ''
    expect(noteStmt?.bindings[3]).toBe(0); // price = 0
  });

  it('stores vegetarian items with is_vegetarian=1', async () => {
    const db = makeD1Stub();
    await saveWeekMenu(db, WEEK_MENU);
    const stmts = (db as unknown as { _statements: { sql: string; bindings: unknown[] }[] })
      ._statements;
    const vegStmt = stmts.find((s) => s.bindings[2] === 'Broodje');
    expect(vegStmt?.bindings[4]).toBe(1);
  });

  it('stores non-vegetarian items with is_vegetarian=0', async () => {
    const db = makeD1Stub();
    await saveWeekMenu(db, WEEK_MENU);
    const stmts = (db as unknown as { _statements: { sql: string; bindings: unknown[] }[] })
      ._statements;
    const nonVegStmt = stmts.find((s) => s.bindings[2] === 'Soep');
    expect(nonVegStmt?.bindings[4]).toBe(0);
  });
});
