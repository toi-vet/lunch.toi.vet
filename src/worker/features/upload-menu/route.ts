import type { Context } from 'hono';
import type { Env, WeekMenu } from '../../shared/types';
import { DAY_ORDER } from '../../shared/types';
import { parseOcrText } from './parser';
import { saveWeekMenu } from './command';

const MAX_OCR_TEXT_LENGTH = 50_000;
const MAX_ITEM_NAME_LENGTH = 200;
const WEEK_ID_PATTERN = /^\d{4}-W\d{2}$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const VALID_DAYS = new Set<string>(DAY_ORDER);

/**
 * POST /api/admin/menu/preview
 * Parses raw OCR text and returns a structured WeekMenu — no D1 write.
 * Protected by CF Access at the edge.
 */
export async function previewMenuHandler(c: Context<{ Bindings: Env }>): Promise<Response> {
  const body = await c.req.json<{ ocrText?: unknown }>().catch(() => ({})) as { ocrText?: unknown };

  if (typeof body.ocrText !== 'string' || body.ocrText.length === 0) {
    return c.json({ error: 'ocrText is required and must be a non-empty string' }, 400);
  }
  if (body.ocrText.length > MAX_OCR_TEXT_LENGTH) {
    return c.json({ error: `ocrText exceeds maximum length of ${MAX_OCR_TEXT_LENGTH} characters` }, 400);
  }

  const result = parseOcrText(body.ocrText);

  if (!result.success || !result.weekMenu) {
    return c.json({ error: 'Could not parse menu from OCR text', parseErrors: result.errors ?? [] }, 422);
  }

  return c.json({ weekMenu: result.weekMenu, parseErrors: result.errors ?? [] }, 200);
}

/**
 * POST /api/admin/menu
 * Validates and persists a (possibly admin-edited) WeekMenu to D1.
 * Protected by CF Access at the edge.
 */
export async function saveMenuHandler(c: Context<{ Bindings: Env }>): Promise<Response> {
  const body = await c.req.json<{ weekMenu?: unknown }>().catch(() => ({})) as { weekMenu?: unknown };

  const validationError = validateWeekMenu(body.weekMenu);
  if (validationError) {
    return c.json({ error: validationError }, 400);
  }

  const weekMenu = body.weekMenu as WeekMenu;
  const itemCount = await saveWeekMenu(c.env.DB, weekMenu);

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

