import type { Context } from 'hono';
import { createLogger } from '../lib/logger';

export function errorHandler(err: Error, c: Context): Response {
  const correlationId = c.get('correlationId') as string | undefined;
  const requestId = correlationId ?? 'unknown';
  const logger = createLogger(requestId);

  logger.error('Unhandled error', {
    errorType: err.constructor.name,
  });

  return c.json(
    { error: 'An unexpected error occurred', requestId },
    500,
  );
}
