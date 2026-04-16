import type { WeekMenu, DayMenu, MenuItem, DayOfWeek } from '../../shared/types';
import { DAY_ORDER } from '../../shared/types';

interface MenuItemRow {
  week_id: string;
  day: string;
  name: string;
  price: number;
  is_vegetarian: number; // 0 | 1 (SQLite boolean)
  notes: string | null;
  sort_order: number;
  week_start: string;
  week_end: string;
}

/**
 * Fetches menu data for the given week IDs in a single parameterized query.
 * Returns a Map keyed by weekId — absent entry means no data for that week (BR-03).
 * Uses SELECT only — no mutations (SECURITY-05, SECURITY-06).
 */
export async function getWeekMenus(
  db: D1Database,
  weekIds: string[],
): Promise<Map<string, WeekMenu>> {
  if (weekIds.length === 0) return new Map();

  // Single round-trip: fetch all rows for both weeks ordered for assembly
  const placeholders = weekIds.map(() => '?').join(', ');
  const { results } = await db
    .prepare(
      `SELECT
         mi.week_id,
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
       WHERE mi.week_id IN (${placeholders})
       ORDER BY mi.week_id, mi.sort_order`,
    )
    .bind(...weekIds)
    .all<MenuItemRow>();

  return assembleWeekMenus(results ?? []);
}

function assembleWeekMenus(rows: MenuItemRow[]): Map<string, WeekMenu> {
  const weekMap = new Map<string, WeekMenu>();

  for (const row of rows) {
    if (!weekMap.has(row.week_id)) {
      weekMap.set(row.week_id, {
        weekId: row.week_id,
        weekStartDate: row.week_start,
        weekEndDate: row.week_end,
        days: [],
      });
    }

    const week = weekMap.get(row.week_id) as WeekMenu;
    let dayEntry = week.days.find((d) => d.day === row.day);

    if (!dayEntry) {
      dayEntry = { day: row.day as DayOfWeek, items: [], notes: [] };
      week.days.push(dayEntry);
    }

    // Collect item (rows with a price are menu items)
    if (row.price !== null && row.name) {
      const item: MenuItem = {
        name: row.name,
        price: row.price,
        isVegetarian: row.is_vegetarian === 1,
      };
      dayEntry.items.push(item);
    }

    // Collect day note — deduplicate (BR-06)
    if (row.notes !== null && !dayEntry.notes.includes(row.notes)) {
      dayEntry.notes.push(row.notes);
    }
  }

  // Sort days in each week to canonical DAY_ORDER (BR-04)
  for (const week of weekMap.values()) {
    week.days.sort((a, b) => DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day));
  }

  return weekMap;
}
