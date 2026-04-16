import type { Context } from 'hono';
import type { Env } from '../../shared/types';
import { getWeekWindow } from './logic';
import { getWeekMenus } from './query';

/**
 * GET /api/menu
 * Public endpoint — no authentication required (BR-11, SECURITY-08).
 * Returns current and upcoming week menus with a 1-hour edge cache (BR-05).
 */
export async function getMenuHandler(c: Context<{ Bindings: Env }>): Promise<Response> {
  const { currentWeekId, upcomingWeekId } = getWeekWindow(new Date());

  const weekMap = await getWeekMenus(c.env.DB, [currentWeekId, upcomingWeekId]);

  const body = {
    currentWeek: weekMap.get(currentWeekId) ?? null,
    upcomingWeek: weekMap.get(upcomingWeekId) ?? null,
  };

  return c.json(body, 200, {
    'Cache-Control': 'public, max-age=3600, s-maxage=3600',
  });
}
