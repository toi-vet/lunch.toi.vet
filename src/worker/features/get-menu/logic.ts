/**
 * Pure week-window calculation functions for the GetMenu feature.
 * No I/O, no side effects — deterministic given the same input date.
 */

/**
 * Returns the ISO week ID string (e.g. "2026-W14") for the given UTC date.
 * ISO week 1 is the week containing the first Thursday of the year.
 * Monday is the first day of the ISO week.
 */
export function getWeekId(date: Date): string {
  const dayOfWeek = date.getUTCDay(); // 0=Sun, 1=Mon, ..., 6=Sat

  // Move to the Thursday of the same ISO week
  // dayOfWeek: 0→+4, 1→+3, 2→+2, 3→+1, 4→0, 5→-1, 6→-2
  const daysToThursday = 4 - (dayOfWeek === 0 ? 7 : dayOfWeek);
  const thursday = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + daysToThursday),
  );

  const year = thursday.getUTCFullYear();
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const dayOfYear = Math.floor((thursday.getTime() - yearStart.getTime()) / 86_400_000) + 1;
  const week = Math.ceil(dayOfYear / 7);

  return `${year}-W${String(week).padStart(2, '0')}`;
}

/**
 * Returns the current and upcoming week IDs to query.
 * On Saturday or Sunday, rolls forward to the next Monday's week (BR-01).
 */
export function getWeekWindow(now: Date): { currentWeekId: string; upcomingWeekId: string } {
  const dayOfWeek = now.getUTCDay(); // 0=Sun, 6=Sat

  let referenceDate: Date;
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    // Weekend: advance to next Monday
    const daysUntilMonday = dayOfWeek === 6 ? 2 : 1;
    referenceDate = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysUntilMonday),
    );
  } else {
    referenceDate = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
  }

  const nextWeek = new Date(referenceDate);
  nextWeek.setUTCDate(nextWeek.getUTCDate() + 7);

  return {
    currentWeekId: getWeekId(referenceDate),
    upcomingWeekId: getWeekId(nextWeek),
  };
}
