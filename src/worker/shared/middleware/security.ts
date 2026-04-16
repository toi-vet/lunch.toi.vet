import type { Context, Next } from 'hono';
import type { Env } from '../types';

const PUBLIC_CSP =
  "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'";

const ADMIN_CSP =
  "default-src 'self'; style-src 'self'; script-src 'self' https://cdn.jsdelivr.net; script-src-elem 'self' https://cdn.jsdelivr.net; worker-src blob:; img-src 'self' blob: data:; font-src 'self'; connect-src 'self' https://cdn.jsdelivr.net; frame-ancestors 'none'";

function isAdminPath(path: string): boolean {
  return path.startsWith('/admin') || path.startsWith('/api/admin');
}

export async function securityMiddleware(
  c: Context<{ Bindings: Env }>,
  next: Next,
): Promise<Response | undefined> {
  const path = new URL(c.req.url).pathname;

  // Rate limit admin upload endpoints — checked before body parsing (BR-U14)
  const isAdminPost =
    c.req.method === 'POST' && (path === '/api/admin/menu' || path === '/api/admin/menu/preview');
  if (isAdminPost) {
    const { success } = await c.env.RATE_LIMITER.limit({
      key: c.req.header('cf-connecting-ip') ?? 'unknown',
    });
    if (!success) {
      return c.json({ error: 'Too many requests' }, 429);
    }
  }

  // CORS preflight
  const origin = c.req.header('origin');
  if (c.req.method === 'OPTIONS') {
    if (!origin || origin !== c.env.ALLOWED_ORIGIN) {
      return new Response(null, { status: 403 });
    }
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': c.env.ALLOWED_ORIGIN,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
      },
    });
  }

  await next();

  // Set security headers on the response via c.header() — mutates c.res.headers in place
  const csp = isAdminPath(path) ? ADMIN_CSP : PUBLIC_CSP;
  c.header('Content-Security-Policy', csp);
  c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');

  const correlationId = (c as unknown as { get(key: string): unknown }).get('correlationId') as
    | string
    | undefined;
  if (correlationId) {
    c.header('X-Request-Id', correlationId);
  }

  if (origin && origin === c.env.ALLOWED_ORIGIN) {
    c.header('Access-Control-Allow-Origin', c.env.ALLOWED_ORIGIN);
  }
}
