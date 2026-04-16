import { Hono } from 'hono';
import {
  deleteMenuHistoryHandler,
  getMenuHistoryHandler,
  listMenuHistoryHandler,
  updateMenuHistoryHandler,
} from './features/edit-menu/route';
import { getMenuHandler } from './features/get-menu/route';
import { previewMenuHandler, saveMenuHandler } from './features/upload-menu/route';
import { createLogger } from './shared/lib/logger';
import { errorHandler } from './shared/middleware/error';
import { securityMiddleware } from './shared/middleware/security';
import type { Env } from './shared/types';

type Variables = {
  correlationId: string;
};

export function createApp(_env: Env): Hono<{ Bindings: Env; Variables: Variables }> {
  const app = new Hono<{ Bindings: Env; Variables: Variables }>();

  // Error handler — catches all unhandled errors from handlers
  app.onError(errorHandler);

  // Correlation ID generation + request logging
  app.use('*', async (c, next) => {
    const correlationId = crypto.randomUUID();
    c.set('correlationId', correlationId);
    const logger = createLogger(correlationId);
    logger.info('Request received', { method: c.req.method, path: new URL(c.req.url).pathname });
    await next();
  });

  // Security middleware — rate limiting + headers + CORS
  app.use('*', securityMiddleware);

  // --- Route stubs (filled in by Unit 2 and Unit 3) ---

  // Unit 2: Public Display
  app.get('/api/menu', getMenuHandler);

  // Unit 3: Admin + OCR
  app.post('/api/admin/menu/preview', previewMenuHandler);
  app.post('/api/admin/menu', saveMenuHandler);

  // Unit 4: Menu History & Editing
  app.get('/api/admin/history', listMenuHistoryHandler);
  app.get('/api/admin/history/:weekId', getMenuHistoryHandler);
  app.put('/api/admin/history/:weekId', updateMenuHistoryHandler);
  app.delete('/api/admin/history/:weekId', deleteMenuHistoryHandler);

  // 404 fallback for unmatched API routes
  app.notFound((c) => c.json({ error: 'Not found', requestId: c.get('correlationId') }, 404));

  return app;
}

const handler = {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Response | Promise<Response> {
    const app = createApp(env);
    return app.fetch(request, env, ctx);
  },
};

export default handler;
