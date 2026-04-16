import type { WeekMenu } from '../../shared/types';

/**
 * Full replace of an existing week's menu items (BR-E11).
 * Reuses the same batch DELETE + INSERT pattern as upload-menu/command.ts.
 * Does NOT update weeks.created_at — preserves original upload timestamp (BR-E12).
 * Returns the number of menu_items rows inserted.
 */
export async function updateWeekMenu(db: D1Database, weekMenu: WeekMenu): Promise<number> {
  const now = new Date().toISOString();
  const { weekId, weekStartDate, weekEndDate, days } = weekMenu;

  const statements: D1PreparedStatement[] = [
    // Update week date range only (preserve created_at — BR-E12)
    db
      .prepare('UPDATE weeks SET week_start = ?, week_end = ? WHERE week_id = ?')
      .bind(weekStartDate, weekEndDate, weekId),

    // Full replace: delete all existing items (BR-E11)
    db
      .prepare('DELETE FROM menu_items WHERE week_id = ?')
      .bind(weekId),
  ];

  let sortOrder = 0;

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
            sortOrder++,
            now,
          ),
      );
    }

    for (const note of day.notes) {
      statements.push(
        db
          .prepare(
            `INSERT INTO menu_items
               (week_id, day, name, price, is_vegetarian, notes, sort_order, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(weekId, day.day, '', 0, 0, note, sortOrder++, now),
      );
    }
  }

  await db.batch(statements);
  return sortOrder;
}

/**
 * Deletes a week and all its menu_items (cascade handled by FK — BR-E08).
 */
export async function deleteWeek(db: D1Database, weekId: string): Promise<void> {
  await db.prepare('DELETE FROM weeks WHERE week_id = ?').bind(weekId).run();
}
