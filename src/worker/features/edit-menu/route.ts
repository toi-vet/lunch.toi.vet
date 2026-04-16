import type { Context } from 'hono';
import type { Env, WeekMenu } from '../../shared/types';
import { DAY_ORDER } from '../../shared/types';
import { listWeeks, getWeek } from './query';
import { updateWeekMenu, deleteWeek } from './command';

const WEEK_ID_PATTERN = /^\d{4}-W\d{2}$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ITEM_NAME_LENGTH = 200;
const VALID_DAYS = new Set<string>(DAY_ORDER);

/**
 * GET /api/admin/history?page=N
 * Returns a paginated list of all stored weeks, newest first.
 */
export async function listMenuHistoryHandler(c: Context<{ Bindings: Env }>): Promise<Response> {
  const pageParam = Number(c.req.query('page') ?? '1');
  const result = await listWeeks(c.env.DB, pageParam);
  return c.json(result, 200);
}

/**
 * GET /api/admin/history/:weekId
 * Returns the full WeekMenu for the given week.
 */
export async function getMenuHistoryHandler(c: Context<{ Bindings: Env }>): Promise<Response> {
  const weekId = c.req.param('weekId');

  if (!WEEK_ID_PATTERN.test(weekId)) {
    return c.json({ error: 'Invalid week ID format' }, 400);
  }

  const weekMenu = await getWeek(c.env.DB, weekId);
  if (!weekMenu) {
    return c.json({ error: 'Week not found' }, 404);
  }

  return c.json({ weekMenu }, 200);
}

/**
 * PUT /api/admin/history/:weekId
 * Full replace of a week's menu (BR-E11). Body weekMenu.weekId must match path (BR-E02).
 */
export async function updateMenuHistoryHandler(c: Context<{ Bindings: Env }>): Promise<Response> {
  const weekId = c.req.param('weekId');

  if (!WEEK_ID_PATTERN.test(weekId)) {
    return c.json({ error: 'Invalid week ID format' }, 400);
  }

  const body = await c.req.json<{ weekMenu?: unknown }>().catch(() => ({})) as { weekMenu?: unknown };
  const validationError = validateWeekMenu(body.weekMenu);
  if (validationError) {
    return c.json({ error: validationError }, 400);
  }

  const weekMenu = body.weekMenu as WeekMenu;
  if (weekMenu.weekId !== weekId) {
    return c.json({ error: 'weekMenu.weekId does not match path parameter' }, 400);
  }

  const existing = await getWeek(c.env.DB, weekId);
  if (!existing) {
    return c.json({ error: 'Week not found' }, 404);
  }

  const itemCount = await updateWeekMenu(c.env.DB, weekMenu);

  return c.json(
    {
      weekId: weekMenu.weekId,
      weekStartDate: weekMenu.weekStartDate,
      weekEndDate: weekMenu.weekEndDate,
      itemCount,
    },
    200,
  );
}

/**
 * DELETE /api/admin/history/:weekId
 * Deletes the week and all its items (cascade).
 */
export async function deleteMenuHistoryHandler(c: Context<{ Bindings: Env }>): Promise<Response> {
  const weekId = c.req.param('weekId');

  if (!WEEK_ID_PATTERN.test(weekId)) {
    return c.json({ error: 'Invalid week ID format' }, 400);
  }

  const existing = await getWeek(c.env.DB, weekId);
  if (!existing) {
    return c.json({ error: 'Week not found' }, 404);
  }

  await deleteWeek(c.env.DB, weekId);
  return c.json({ weekId, deleted: true }, 200);
}

// ── Validation (mirrors upload-menu/route.ts) ─────────────────────────────

function validateWeekMenu(value: unknown): string | null {
  if (!value || typeof value !== 'object') return 'weekMenu is required';
  const wm = value as Record<string, unknown>;

  if (typeof wm['weekId'] !== 'string' || !WEEK_ID_PATTERN.test(wm['weekId'])) {
    return 'weekMenu.weekId must match YYYY-WNN format';
  }
  if (typeof wm['weekStartDate'] !== 'string' || !ISO_DATE_PATTERN.test(wm['weekStartDate'])) {
    return 'weekMenu.weekStartDate must be YYYY-MM-DD';
  }
  if (typeof wm['weekEndDate'] !== 'string' || !ISO_DATE_PATTERN.test(wm['weekEndDate'])) {
    return 'weekMenu.weekEndDate must be YYYY-MM-DD';
  }
  if (!Array.isArray(wm['days'])) return 'weekMenu.days must be an array';

  for (const day of wm['days'] as unknown[]) {
    if (!day || typeof day !== 'object') return 'each day must be an object';
    const d = day as Record<string, unknown>;
    if (typeof d['day'] !== 'string' || !VALID_DAYS.has(d['day'])) {
      return `invalid day: ${String(d['day'])}`;
    }
    if (!Array.isArray(d['items'])) return 'day.items must be an array';
    for (const item of d['items'] as unknown[]) {
      const err = validateMenuItem(item);
      if (err) return err;
    }
    if (!Array.isArray(d['notes'])) return 'day.notes must be an array';
  }

  return null;
}

function validateMenuItem(value: unknown): string | null {
  if (!value || typeof value !== 'object') return 'each item must be an object';
  const item = value as Record<string, unknown>;

  if (typeof item['name'] !== 'string' || item['name'].trim().length === 0) {
    return 'item.name must be a non-empty string';
  }
  if (item['name'].length > MAX_ITEM_NAME_LENGTH) {
    return `item.name exceeds maximum length of ${MAX_ITEM_NAME_LENGTH}`;
  }
  if (typeof item['price'] !== 'number' || item['price'] < 0 || item['price'] > 99.99) {
    return 'item.price must be a number between 0 and 99.99';
  }
  if (typeof item['isVegetarian'] !== 'boolean') {
    return 'item.isVegetarian must be a boolean';
  }

  return null;
}
