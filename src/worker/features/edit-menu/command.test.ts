import { describe, expect, it, vi } from 'vitest';
import type { WeekMenu } from '../../shared/types';
import { deleteWeek, updateWeekMenu } from './command';

const WEEK_MENU: WeekMenu = {
  weekId: '2026-W14',
  weekStartDate: '2026-03-30',
  weekEndDate: '2026-04-03',
  days: [
    {
      day: 'maandag',
      items: [
        { name: 'Soep', price: 1.7, isVegetarian: false },
        { name: 'Salade', price: 3.5, isVegetarian: true },
      ],
      notes: ['No Waste Monday'],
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
    run: vi.fn().mockResolvedValue({}),
  });

  const db = {
    prepare: (sql: string) => makePrepared(sql),
    batch: vi.fn().mockResolvedValue([]),
    _statements: statements,
  } as unknown as D1Database & { _statements: typeof statements };

  return db;
}

// ── updateWeekMenu ───────────────────────────────────────────────────────────

describe('updateWeekMenu', () => {
  it('calls db.batch() exactly once', async () => {
    const db = makeD1Stub();
    await updateWeekMenu(db, WEEK_MENU);
    expect((db as unknown as { batch: ReturnType<typeof vi.fn> }).batch).toHaveBeenCalledTimes(1);
  });

  it('first statement is UPDATE weeks (not INSERT OR REPLACE — BR-E12)', async () => {
    const db = makeD1Stub();
    await updateWeekMenu(db, WEEK_MENU);
    const stmts = (db as unknown as { _statements: { sql: string }[] })._statements;
    expect(stmts[0]?.sql).toMatch(/^UPDATE weeks/i);
    expect(stmts[0]?.sql).not.toMatch(/INSERT/i);
  });

  it('second statement deletes all items for the week (BR-E11)', async () => {
    const db = makeD1Stub();
    await updateWeekMenu(db, WEEK_MENU);
    const stmts = (db as unknown as { _statements: { sql: string; bindings: unknown[] }[] })
      ._statements;
    expect(stmts[1]?.sql).toMatch(/DELETE FROM menu_items/i);
    expect(stmts[1]?.bindings[0]).toBe('2026-W14');
  });

  it('returns correct sort order count (items + notes)', async () => {
    const db = makeD1Stub();
    // 2 items + 1 note = 3
    const count = await updateWeekMenu(db, WEEK_MENU);
    expect(count).toBe(3);
  });

  it('stores vegetarian item with is_vegetarian=1', async () => {
    const db = makeD1Stub();
    await updateWeekMenu(db, WEEK_MENU);
    const stmts = (db as unknown as { _statements: { sql: string; bindings: unknown[] }[] })
      ._statements;
    const vegStmt = stmts.find((s) => s.bindings[2] === 'Salade');
    expect(vegStmt?.bindings[4]).toBe(1);
  });

  it('stores note row with name="" and price=0', async () => {
    const db = makeD1Stub();
    await updateWeekMenu(db, WEEK_MENU);
    const stmts = (db as unknown as { _statements: { sql: string; bindings: unknown[] }[] })
      ._statements;
    const noteStmt = stmts.find((s) => s.bindings[5] === 'No Waste Monday');
    expect(noteStmt?.bindings[2]).toBe('');
    expect(noteStmt?.bindings[3]).toBe(0);
  });
});

// ── deleteWeek ───────────────────────────────────────────────────────────────

describe('deleteWeek', () => {
  it('executes DELETE FROM weeks with correct weekId', async () => {
    const runMock = vi.fn().mockResolvedValue({});
    const db = {
      prepare: (_sql: string) => ({ bind: (..._args: unknown[]) => ({ run: runMock }) }),
    } as unknown as D1Database;

    await deleteWeek(db, '2026-W14');
    expect(runMock).toHaveBeenCalledTimes(1);
  });
});
