import type { WeekMenu } from '../../shared/types';

/**
 * Atomically replaces all menu data for the given week in D1.
 * Uses db.batch() to ensure DELETE + INSERT runs as a single atomic operation (BR-U08).
 * Returns the number of menu_items rows inserted.
 */
export async function saveWeekMenu(db: D1Database, weekMenu: WeekMenu): Promise<number> {
  const now = new Date().toISOString();
  const { weekId, weekStartDate, weekEndDate, days } = weekMenu;

  const statements: D1PreparedStatement[] = [
    // Upsert the week row
    db
      .prepare(
        'INSERT OR REPLACE INTO weeks (week_id, week_start, week_end, created_at) VALUES (?, ?, ?, ?)',
      )
      .bind(weekId, weekStartDate, weekEndDate, now),

    // Delete all existing items for this week (full replace — BR-U08)
    db
      .prepare('DELETE FROM menu_items WHERE week_id = ?')
      .bind(weekId),
  ];

  let itemCount = 0;

  for (const day of days) {
    for (const item of day.items) {
      statements.push(
        db
          .prepare(
            `INSERT INTO menu_items
               (week_id, day, name, price, is_vegetarian, notes, sort_order, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            weekId,
            day.day,
            item.name,
            item.price,
            item.isVegetarian ? 1 : 0,
            null,
            itemCount++,
            now,
          ),
      );
    }

    // Notes stored as dedicated rows with name='' and price=0 (BR-U09)
    for (const note of day.notes) {
      statements.push(
        db
          .prepare(
            `INSERT INTO menu_items
               (week_id, day, name, price, is_vegetarian, notes, sort_order, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(weekId, day.day, '', 0, 0, note, itemCount++, now),
      );
    }
  }

  await db.batch(statements);
  return itemCount;
}
