import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../index';
import type { Env } from '../../shared/types';

function makeEnv(batchResult: unknown = []): Env {
  return {
    DB: {
      prepare: () => ({
        bind: () => ({ all: async () => ({ results: [] }) }),
      }),
      batch: vi.fn().mockResolvedValue(batchResult),
    } as unknown as D1Database,
    RATE_LIMITER: {
      limit: async () => ({ success: true }),
    } as unknown as RateLimit,
    ALLOWED_ORIGIN: 'http://localhost:8787',
    ENVIRONMENT: 'development',
  };
}

const VALID_OCR = `MAANDAG
Soep van de dag (v) 1.70
Broodje kaas 2.18
Datum: 30 Maart tm 03 April`;

const VALID_WEEK_MENU = {
  weekId: '2026-W14',
  weekStartDate: '2026-03-30',
  weekEndDate: '2026-04-03',
  days: [
    {
      day: 'maandag',
      items: [{ name: 'Soep', price: 1.7, isVegetarian: true }],
      notes: [],
    },
  ],
};

// Helper: POST request with JSON body
function post(path: string, body: unknown, env: Env) {
  const app = createApp(env);
  return app.request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/admin/menu/preview', () => {
  it('returns 200 with weekMenu and parseErrors for valid OCR text', async () => {
    const res = await post('/api/admin/menu/preview', { ocrText: VALID_OCR }, makeEnv());
    expect(res.status).toBe(200);
    const body = (await res.json()) as { weekMenu: unknown; parseErrors: unknown[] };
    expect(body.weekMenu).toBeDefined();
    expect(Array.isArray(body.parseErrors)).toBe(true);
  });

  it('returns 400 when ocrText is missing', async () => {
    const res = await post('/api/admin/menu/preview', {}, makeEnv());
    expect(res.status).toBe(400);
  });

  it('returns 400 when ocrText exceeds 50 000 chars (BR-U13)', async () => {
    const res = await post('/api/admin/menu/preview', { ocrText: 'x'.repeat(50_001) }, makeEnv());
    expect(res.status).toBe(400);
  });

  it('returns 422 when OCR text has no parseable content', async () => {
    const res = await post(
      '/api/admin/menu/preview',
      { ocrText: 'lorem ipsum dolor sit amet' },
      makeEnv(),
    );
    expect(res.status).toBe(422);
  });

  it('does not write to D1 (preview only)', async () => {
    const env = makeEnv();
    await post('/api/admin/menu/preview', { ocrText: VALID_OCR }, env);
    expect((env.DB as unknown as { batch: ReturnType<typeof vi.fn> }).batch).not.toHaveBeenCalled();
  });
});

describe('POST /api/admin/menu', () => {
  it('returns 200 with weekId and itemCount for valid weekMenu', async () => {
    const res = await post('/api/admin/menu', { weekMenu: VALID_WEEK_MENU }, makeEnv());
    expect(res.status).toBe(200);
    const body = (await res.json()) as { weekId: string; itemCount: number };
    expect(body.weekId).toBe('2026-W14');
    expect(typeof body.itemCount).toBe('number');
  });

  it('returns 400 when weekMenu is missing', async () => {
    const res = await post('/api/admin/menu', {}, makeEnv());
    expect(res.status).toBe(400);
  });

  it('returns 400 for invalid weekId format', async () => {
    const res = await post(
      '/api/admin/menu',
      {
        weekMenu: { ...VALID_WEEK_MENU, weekId: 'not-a-week' },
      },
      makeEnv(),
    );
    expect(res.status).toBe(400);
  });

  it('returns 400 for item price out of range', async () => {
    const res = await post(
      '/api/admin/menu',
      {
        weekMenu: {
          ...VALID_WEEK_MENU,
          days: [
            { day: 'maandag', items: [{ name: 'X', price: 150, isVegetarian: false }], notes: [] },
          ],
        },
      },
      makeEnv(),
    );
    expect(res.status).toBe(400);
  });

  it('returns 400 for empty item name', async () => {
    const res = await post(
      '/api/admin/menu',
      {
        weekMenu: {
          ...VALID_WEEK_MENU,
          days: [
            { day: 'maandag', items: [{ name: '', price: 1.7, isVegetarian: false }], notes: [] },
          ],
        },
      },
      makeEnv(),
    );
    expect(res.status).toBe(400);
  });
});
