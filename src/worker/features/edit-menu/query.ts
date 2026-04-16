import type { DayMenu, DayOfWeek, MenuItem, WeekMenu } from '../../shared/types';
import { DAY_ORDER } from '../../shared/types';

const PAGE_SIZE = 10;

export interface WeekSummary {
  weekId: string;
  weekStart: string;
  weekEnd: string;
  itemCount: number;
}

export interface HistoryListResult {
  weeks: WeekSummary[];
  total: number;
  page: number;
  hasMore: boolean;
}

interface WeekListRow {
  week_id: string;
  week_start: string;
  week_end: string;
  item_count: number;
}

interface MenuItemRow {
  day: string;
  name: string;
  price: number;
  is_vegetarian: number;
  notes: string | null;
  sort_order: number;
  week_start: string;
  week_end: string;
}

/**
 * Returns a paginated list of all weeks, newest first (BR-E05, BR-E06, BR-E07).
 */
export async function listWeeks(db: D1Database, page: number): Promise<HistoryListResult> {
  const safePage = Math.max(1, Number.isFinite(page) ? Math.floor(page) : 1);
  const offset = (safePage - 1) * PAGE_SIZE;

  const [countResult, listResult] = await db.batch<{ total: number } | WeekListRow>([
    db.prepare('SELECT COUNT(*) AS total FROM weeks'),
    db
      .prepare(
        `SELECT
           w.week_id,
           w.week_start,
           w.week_end,
           COUNT(CASE WHEN mi.name != '' THEN 1 END) AS item_count
         FROM weeks w
         LEFT JOIN menu_items mi ON mi.week_id = w.week_id
         GROUP BY w.week_id
         ORDER BY w.week_id DESC
         LIMIT ? OFFSET ?`,
      )
      .bind(PAGE_SIZE, offset),
  ]);

  const total = (countResult?.results?.[0] as { total: number } | undefined)?.total ?? 0;
  const rows = (listResult?.results ?? []) as WeekListRow[];

  return {
    weeks: rows.map((r) => ({
      weekId: r.week_id,
      weekStart: r.week_start,
      weekEnd: r.week_end,
      itemCount: r.item_count,
    })),
    total,
    page: safePage,
    hasMore: offset + PAGE_SIZE < total,
  };
}

/**
 * Fetches the full WeekMenu for a single week. Returns null if not found.
 */
export async function getWeek(db: D1Database, weekId: string): Promise<WeekMenu | null> {
  const { results } = await db
    .prepare(
      `SELECT
         mi.day,
         mi.name,
         mi.price,
         mi.is_vegetarian,
         mi.notes,
         mi.sort_order,
         w.week_start,
         w.week_end
       FROM menu_items mi
       JOIN weeks w ON w.week_id = mi.week_id
       WHERE mi.week_id = ?
       ORDER BY mi.sort_order`,
    )
    .bind(weekId)
    .all<MenuItemRow>();

  if (!results || results.length === 0) {
    // Distinguish "week exists but has no items" from "week not found"
    const weekRow = await db
      .prepare('SELECT week_id, week_start, week_end FROM weeks WHERE week_id = ?')
      .bind(weekId)
      .first<{ week_id: string; week_start: string; week_end: string }>();

    if (!weekRow) return null;

    return {
      weekId: weekRow.week_id,
      weekStartDate: weekRow.week_start,
      weekEndDate: weekRow.week_end,
      days: [],
    };
  }

  return assembleWeekMenu(weekId, results);
}

function assembleWeekMenu(weekId: string, rows: MenuItemRow[]): WeekMenu {
  const dayMap = new Map<DayOfWeek, DayMenu>();

  for (const row of rows) {
    const day = row.day as DayOfWeek;
    if (!dayMap.has(day)) {
      dayMap.set(day, { day, items: [], notes: [] });
    }
    const dayEntry = dayMap.get(day) as DayMenu;

    if (row.name !== '') {
      const item: MenuItem = {
        name: row.name,
        price: row.price,
        isVegetarian: row.is_vegetarian === 1,
      };
      dayEntry.items.push(item);
    } else if (row.notes !== null && !dayEntry.notes.includes(row.notes)) {
      dayEntry.notes.push(row.notes);
    }
  }

  const [firstRow] = rows;
  if (!firstRow) throw new Error('assembleWeekMenu called with empty rows');
  const days = DAY_ORDER.filter((d) => dayMap.has(d)).map((d) => dayMap.get(d) as DayMenu);

  return {
    weekId,
    weekStartDate: firstRow.week_start,
    weekEndDate: firstRow.week_end,
    days,
  };
}
