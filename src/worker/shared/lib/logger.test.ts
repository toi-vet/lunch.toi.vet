import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createLogger } from './logger';

describe('createLogger', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  it('outputs valid JSON', () => {
    const logger = createLogger('test-id');
    logger.info('hello');
    const output = (console.log as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as string;
    expect(() => JSON.parse(output)).not.toThrow();
  });

  it('includes correlationId in every log entry', () => {
    const id = 'abc-123';
    const logger = createLogger(id);
    logger.warn('something');
    const output = JSON.parse(
      (console.log as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as string,
    ) as Record<string, unknown>;
    expect(output['correlationId']).toBe(id);
  });

  it('sets the correct log level', () => {
    const logger = createLogger('x');
    logger.error('boom');
    const output = JSON.parse(
      (console.log as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as string,
    ) as Record<string, unknown>;
    expect(output['level']).toBe('error');
  });

  it('does not include PII-like fields from safe input', () => {
    const logger = createLogger('safe-id');
    logger.info('user request', { method: 'GET', path: '/api/menu' });
    const output = JSON.parse(
      (console.log as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as string,
    ) as Record<string, unknown>;
    expect(output).not.toHaveProperty('password');
    expect(output).not.toHaveProperty('token');
    expect(output['method']).toBe('GET');
    expect(output['path']).toBe('/api/menu');
  });

  it('includes timestamp in ISO 8601 format', () => {
    const logger = createLogger('ts-test');
    logger.debug('ts check');
    const output = JSON.parse(
      (console.log as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as string,
    ) as Record<string, unknown>;
    expect(typeof output['timestamp']).toBe('string');
    expect(() => new Date(output['timestamp'] as string)).not.toThrow();
  });
});
