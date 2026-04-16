import { describe, it, expect } from 'vitest';
import { Hono } from 'hono';
import type { Env } from '../types';
import { errorHandler } from './error';

function buildApp() {
  const app = new Hono<{ Bindings: Env; Variables: { correlationId: string } }>();

  app.use('*', async (c, next) => {
    c.set('correlationId', 'test-correlation');
    await next();
  });

  app.onError(errorHandler);

  return app;
}

describe('errorHandler', () => {
  it('passes through successful responses unchanged', async () => {
    const app = buildApp();
    app.get('/ok', (c) => c.json({ ok: true }));

    const res = await app.request('/ok');
    expect(res.status).toBe(200);
  });

  it('returns 500 with generic message when handler throws', async () => {
    const app = buildApp();
    app.get('/boom', () => {
      throw new Error('internal secret detail');
    });

    const res = await app.request('/boom');
    expect(res.status).toBe(500);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body['error']).toBe('An unexpected error occurred');
  });

  it('does not expose stack trace or internal details in response', async () => {
    const app = buildApp();
    app.get('/leak', () => {
      throw new Error('secret path /home/user/app/src/worker/index.ts');
    });

    const res = await app.request('/leak');
    const text = await res.text();
    expect(text).not.toContain('/home/user');
    expect(text).not.toContain('index.ts');
    expect(text).not.toContain('secret path');
  });

  it('includes requestId in error response body', async () => {
    const app = buildApp();
    app.get('/err', () => {
      throw new Error('oops');
    });

    const res = await app.request('/err');
    const body = (await res.json()) as Record<string, unknown>;
    expect(body['requestId']).toBe('test-correlation');
  });
});
