import { describe, expect, it } from 'vitest';
import { createApp } from '../../index';
import type { Env } from '../../shared/types';

function makeEnv(rows: object[] = []): Env {
  return {
    DB: {
      prepare: () => ({
        bind: () => ({
          all: async () => ({ results: rows }),
        }),
      }),
    } as unknown as D1Database,
    RATE_LIMITER: {
      limit: async () => ({ success: true }),
    } as unknown as RateLimit,
    ALLOWED_ORIGIN: 'http://localhost:8787',
    ENVIRONMENT: 'development',
  };
}

const MENU_ROW = {
  week_id: '2026-W14',
  day: 'maandag',
  name: 'Soep van de dag',
  price: 1.7,
  is_vegetarian: 0,
  notes: null,
  sort_order: 1,
  week_start: '2026-03-30',
  week_end: '2026-04-03',
};

describe('GET /api/menu', () => {
  it('returns 200 with currentWeek and upcomingWeek fields', async () => {
    const app = createApp(makeEnv([MENU_ROW]));
    const res = await app.request('/api/menu');
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(Object.keys(body)).toContain('currentWeek');
    expect(Object.keys(body)).toContain('upcomingWeek');
  });

  it('sets Cache-Control header (BR-05)', async () => {
    const app = createApp(makeEnv([MENU_ROW]));
    const res = await app.request('/api/menu');
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=3600');
  });

  it('returns null currentWeek when no DB rows exist (BR-03)', async () => {
    const app = createApp(makeEnv([]));
    const res = await app.request('/api/menu');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { currentWeek: unknown; upcomingWeek: unknown };
    expect(body.currentWeek).toBeNull();
    expect(body.upcomingWeek).toBeNull();
  });

  it('does not require an Authorization header (BR-11)', async () => {
    const app = createApp(makeEnv([]));
    const res = await app.request('/api/menu');
    expect(res.status).not.toBe(401);
    expect(res.status).not.toBe(403);
  });
});
