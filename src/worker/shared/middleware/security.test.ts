import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { securityMiddleware } from './security';

const ALLOWED_ORIGIN = 'https://lunch.toi.vet';

function buildApp() {
  const app = new Hono<{
    Bindings: {
      ALLOWED_ORIGIN: string;
      RATE_LIMITER: { limit: (opts: { key: string }) => Promise<{ success: boolean }> };
    };
    Variables: { correlationId: string };
  }>();

  app.use('*', async (c, next) => {
    c.set('correlationId', 'test-req-id');
    return securityMiddleware(c as never, next);
  });

  app.get('/', (c) => c.text('public'));
  app.get('/admin', (c) => c.text('admin'));
  app.post('/api/admin/menu', (c) => c.json({ ok: true }));

  return app;
}

const mockEnv = {
  ALLOWED_ORIGIN,
  RATE_LIMITER: { limit: async () => ({ success: true }) },
};

describe('securityMiddleware — security headers', () => {
  it('sets all 5 required security headers on public route', async () => {
    const app = buildApp();
    const res = await app.request('/', {}, mockEnv as never);
    expect(res.headers.get('Strict-Transport-Security')).toBe(
      'max-age=31536000; includeSubDomains',
    );
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    expect(res.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(res.headers.get('Content-Security-Policy')).toBeTruthy();
  });

  it('uses public CSP on /', async () => {
    const app = buildApp();
    const res = await app.request('/', {}, mockEnv as never);
    const csp = res.headers.get('Content-Security-Policy') ?? '';
    expect(csp).not.toContain('cdnjs.cloudflare.com');
  });

  it('uses admin CSP on /admin', async () => {
    const app = buildApp();
    const res = await app.request('/admin', {}, mockEnv as never);
    const csp = res.headers.get('Content-Security-Policy') ?? '';
    expect(csp).toContain('cdnjs.cloudflare.com');
    expect(csp).toContain('worker-src blob:');
  });

  it('includes X-Request-Id from correlationId', async () => {
    const app = buildApp();
    const res = await app.request('/', {}, mockEnv as never);
    expect(res.headers.get('X-Request-Id')).toBe('test-req-id');
  });
});

describe('securityMiddleware — CORS', () => {
  it('rejects OPTIONS preflight from unknown origin with 403', async () => {
    const app = buildApp();
    const res = await app.request(
      '/api/admin/menu',
      { method: 'OPTIONS', headers: { origin: 'https://evil.com' } },
      mockEnv as never,
    );
    expect(res.status).toBe(403);
  });

  it('accepts OPTIONS preflight from allowed origin', async () => {
    const app = buildApp();
    const res = await app.request(
      '/api/admin/menu',
      { method: 'OPTIONS', headers: { origin: ALLOWED_ORIGIN } },
      mockEnv as never,
    );
    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(ALLOWED_ORIGIN);
  });
});

describe('securityMiddleware — rate limiting', () => {
  it('returns 429 when rate limiter signals exceeded', async () => {
    const app = buildApp();
    const limitedEnv = {
      ...mockEnv,
      RATE_LIMITER: { limit: async () => ({ success: false }) },
    };
    const res = await app.request(
      '/api/admin/menu',
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' },
      limitedEnv as never,
    );
    expect(res.status).toBe(429);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.error).toBe('Too many requests');
  });
});
