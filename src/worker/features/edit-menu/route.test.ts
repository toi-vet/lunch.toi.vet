import { Hono } from 'hono';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env, WeekMenu } from '../../shared/types';
import * as command from './command';
import * as query from './query';
import {
  deleteMenuHistoryHandler,
  getMenuHistoryHandler,
  listMenuHistoryHandler,
  updateMenuHistoryHandler,
} from './route';

const VALID_WEEK_MENU: WeekMenu = {
  weekId: '2026-W14',
  weekStartDate: '2026-03-30',
  weekEndDate: '2026-04-03',
  days: [
    {
      day: 'maandag',
      items: [{ name: 'Soep', price: 1.7, isVegetarian: false }],
      notes: [],
    },
  ],
};

function makeApp() {
  const app = new Hono<{ Bindings: Env }>();
  app.get('/api/admin/history', listMenuHistoryHandler);
  app.get('/api/admin/history/:weekId', getMenuHistoryHandler);
  app.put('/api/admin/history/:weekId', updateMenuHistoryHandler);
  app.delete('/api/admin/history/:weekId', deleteMenuHistoryHandler);
  return app;
}

const fakeEnv = { DB: {} as D1Database } as Env;

function req(method: string, path: string, body?: unknown) {
  const init: RequestInit = {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
  };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
  }
  return new Request(`http://localhost${path}`, init);
}

// ── GET /api/admin/history ──────────────────────────────────────────────────

describe('listMenuHistoryHandler', () => {
  beforeEach(() => {
    vi.spyOn(query, 'listWeeks').mockResolvedValue({
      weeks: [{ weekId: '2026-W14', weekStart: '2026-03-30', weekEnd: '2026-04-03', itemCount: 5 }],
      total: 1,
      page: 1,
      hasMore: false,
    });
  });

  it('returns 200 with list result', async () => {
    const app = makeApp();
    const res = await app.fetch(req('GET', '/api/admin/history'), fakeEnv);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { total: number };
    expect(json.total).toBe(1);
  });

  it('passes page query param to listWeeks', async () => {
    const app = makeApp();
    await app.fetch(req('GET', '/api/admin/history?page=3'), fakeEnv);
    expect(query.listWeeks).toHaveBeenCalledWith(fakeEnv.DB, 3);
  });
});

// ── GET /api/admin/history/:weekId ──────────────────────────────────────────

describe('getMenuHistoryHandler', () => {
  it('returns 400 for invalid weekId format (BR-E01)', async () => {
    const app = makeApp();
    const res = await app.fetch(req('GET', '/api/admin/history/bad-id'), fakeEnv);
    expect(res.status).toBe(400);
  });

  it('returns 404 when week not found (BR-E04)', async () => {
    vi.spyOn(query, 'getWeek').mockResolvedValue(null);
    const app = makeApp();
    const res = await app.fetch(req('GET', '/api/admin/history/2026-W14'), fakeEnv);
    expect(res.status).toBe(404);
  });

  it('returns 200 with weekMenu when found', async () => {
    vi.spyOn(query, 'getWeek').mockResolvedValue(VALID_WEEK_MENU);
    const app = makeApp();
    const res = await app.fetch(req('GET', '/api/admin/history/2026-W14'), fakeEnv);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { weekMenu: { weekId: string } };
    expect(json.weekMenu.weekId).toBe('2026-W14');
  });
});

// ── PUT /api/admin/history/:weekId ──────────────────────────────────────────

describe('updateMenuHistoryHandler', () => {
  beforeEach(() => {
    vi.spyOn(query, 'getWeek').mockResolvedValue(VALID_WEEK_MENU);
    vi.spyOn(command, 'updateWeekMenu').mockResolvedValue(1);
  });

  it('returns 400 for invalid weekId format (BR-E01)', async () => {
    const app = makeApp();
    const res = await app.fetch(
      req('PUT', '/api/admin/history/bad-id', { weekMenu: VALID_WEEK_MENU }),
      fakeEnv,
    );
    expect(res.status).toBe(400);
  });

  it('returns 400 when body weekMenu.weekId mismatches path (BR-E02)', async () => {
    const app = makeApp();
    const mismatch = { ...VALID_WEEK_MENU, weekId: '2026-W99' };
    const res = await app.fetch(
      req('PUT', '/api/admin/history/2026-W14', { weekMenu: mismatch }),
      fakeEnv,
    );
    expect(res.status).toBe(400);
  });

  it('returns 404 when week does not exist (BR-E04)', async () => {
    vi.spyOn(query, 'getWeek').mockResolvedValue(null);
    const app = makeApp();
    const res = await app.fetch(
      req('PUT', '/api/admin/history/2026-W14', { weekMenu: VALID_WEEK_MENU }),
      fakeEnv,
    );
    expect(res.status).toBe(404);
  });

  it('returns 200 with itemCount on success', async () => {
    const app = makeApp();
    const res = await app.fetch(
      req('PUT', '/api/admin/history/2026-W14', { weekMenu: VALID_WEEK_MENU }),
      fakeEnv,
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as { itemCount: number };
    expect(json.itemCount).toBe(1);
  });

  it('returns 400 for missing weekMenu body (BR-E03)', async () => {
    const app = makeApp();
    const res = await app.fetch(req('PUT', '/api/admin/history/2026-W14', {}), fakeEnv);
    expect(res.status).toBe(400);
  });
});

// ── DELETE /api/admin/history/:weekId ───────────────────────────────────────

describe('deleteMenuHistoryHandler', () => {
  beforeEach(() => {
    vi.spyOn(query, 'getWeek').mockResolvedValue(VALID_WEEK_MENU);
    vi.spyOn(command, 'deleteWeek').mockResolvedValue();
  });

  it('returns 400 for invalid weekId format (BR-E01)', async () => {
    const app = makeApp();
    const res = await app.fetch(req('DELETE', '/api/admin/history/bad-id'), fakeEnv);
    expect(res.status).toBe(400);
  });

  it('returns 404 when week does not exist (BR-E04)', async () => {
    vi.spyOn(query, 'getWeek').mockResolvedValue(null);
    const app = makeApp();
    const res = await app.fetch(req('DELETE', '/api/admin/history/2026-W14'), fakeEnv);
    expect(res.status).toBe(404);
  });

  it('returns 200 with deleted:true on success', async () => {
    const app = makeApp();
    const res = await app.fetch(req('DELETE', '/api/admin/history/2026-W14'), fakeEnv);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { deleted: boolean; weekId: string };
    expect(json.deleted).toBe(true);
    expect(json.weekId).toBe('2026-W14');
  });
});
