import { EventEmitter } from 'node:events';
import type { Request, Response } from 'express';
import { afterEach, describe, expect, it } from 'vitest';
import { errorHandler } from '../src/lib/errors.js';
import { setLoggerSink, type LogEntry } from '../src/lib/logger.js';
import { requestLogger } from '../src/middleware/logger.js';

describe('backend logger', () => {
  afterEach(() => {
    setLoggerSink(null);
  });

  it('logs HTTP requests with method, path (without query), statusCode, and durationMs', () => {
    const entries: LogEntry[] = [];
    setLoggerSink((entry) => entries.push(entry));

    const req = {
      method: 'GET',
      originalUrl: '/health?token=secret',
    } as Request;
    const res = new EventEmitter() as unknown as Response & EventEmitter;
    res.statusCode = 200;

    let nextCalled = false;
    requestLogger(req, res, () => {
      nextCalled = true;
    });

    expect(nextCalled).toBe(true);
    res.emit('finish');

    expect(entries).toHaveLength(1);
    expect(entries[0].level).toBe('info');
    expect(entries[0].message).toBe('HTTP request');
    expect(entries[0].method).toBe('GET');
    expect(entries[0].path).toBe('/health');
    expect(entries[0].statusCode).toBe(200);
    expect(typeof entries[0].durationMs).toBe('number');
  });

  it('logs unexpected 500 errors in errorHandler', () => {
    const entries: LogEntry[] = [];
    setLoggerSink((entry) => entries.push(entry));

    let statusCode = 0;
    let body: unknown;
    const mockRes = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(payload: unknown) {
        body = payload;
        return this;
      },
    } as unknown as Response;

    errorHandler(new Error('boom'), {} as Request, mockRes, () => {});

    expect(statusCode).toBe(500);
    expect(body).toEqual({ error: 'Internal server error' });
    expect(entries).toHaveLength(1);
    expect(entries[0].level).toBe('error');
    expect(entries[0].message).toBe('Unhandled error');
    expect(entries[0].error).toBe('boom');
  });
});
