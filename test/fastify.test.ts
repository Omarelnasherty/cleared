import { createHmac } from 'node:crypto';
import Fastify from 'fastify';
import { describe, expect, test } from 'vitest';
import { callbacks, dataDeletion, deauthorize, deletionStatus, toFastify } from '../src/fastify.js';
import { createMemoryStatusStore } from '../src/index.js';

const secret = 'test-secret';

function sign(payload: unknown): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', secret).update(body).digest().toString('base64url');
  return `${sig}.${body}`;
}

const signed = () =>
  sign({ algorithm: 'HMAC-SHA256', issued_at: Math.floor(Date.now() / 1000), user_id: '1234' });

function form(signedRequest: string) {
  return {
    method: 'POST' as const,
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    payload: new URLSearchParams({ signed_request: signedRequest }).toString(),
  };
}

function setup() {
  const store = createMemoryStatusStore();
  const deleted: string[] = [];
  const removed: string[] = [];
  const app = Fastify();
  app.register(callbacks, {
    prefix: '/meta',
    deletion: {
      appSecret: secret,
      statusUrl: 'https://app.example/meta/deletion-status',
      store,
      onDelete: ({ userId }) => {
        deleted.push(userId);
      },
    },
    status: { store },
    deauthorize: {
      appSecret: secret,
      onDeauthorize: ({ userId }) => {
        removed.push(userId);
      },
    },
  });
  return { app, store, deleted, removed };
}

describe('cleared/fastify', () => {
  test('handles the data deletion callback through the plugin', async () => {
    const { app, store, deleted } = setup();
    const res = await app.inject({ url: '/meta/deletion', ...form(signed()) });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    const body = res.json() as { url: string; confirmation_code: string };
    expect(body.url).toBe(
      `https://app.example/meta/deletion-status?code=${body.confirmation_code}`,
    );
    expect(deleted).toEqual(['1234']);
    expect((await store.get(body.confirmation_code))?.state).toBe('completed');
  });

  test('rejects a bad signature with 400', async () => {
    const { app, deleted } = setup();
    const res = await app.inject({ url: '/meta/deletion', ...form(`x${signed()}`) });
    expect(res.statusCode).toBe(400);
    expect(deleted).toEqual([]);
  });

  test('serves the status page with query parameters', async () => {
    const { app, store } = setup();
    await store.set('abc123', { state: 'completed', createdAt: 0 });
    const res = await app.inject({ url: '/meta/deletion-status?code=abc123&lang=ar' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('text/html; charset=utf-8');
    expect(res.body).toContain('lang="ar"');
    expect(res.body).toContain('abc123');
  });

  test('handles the deauthorize callback through the plugin', async () => {
    const { app, removed } = setup();
    const res = await app.inject({ url: '/meta/deauthorize', ...form(signed()) });
    expect(res.statusCode).toBe(200);
    expect(removed).toEqual(['1234']);
  });

  test('keeps the form parser inside the plugin scope', async () => {
    const { app } = setup();
    app.post('/other', async () => 'ok');
    const res = await app.inject({ url: '/other', ...form('x') });
    expect(res.statusCode).toBe(415);
  });

  test('works with a form parser that returns an object', async () => {
    const removed: string[] = [];
    const app = Fastify();
    app.addContentTypeParser(
      'application/x-www-form-urlencoded',
      { parseAs: 'string' },
      (_request, body, done) => {
        done(null, Object.fromEntries(new URLSearchParams(body as string)));
      },
    );
    app.post(
      '/deauthorize',
      deauthorize({
        appSecret: secret,
        onDeauthorize: ({ userId }) => {
          removed.push(userId);
        },
      }),
    );
    const res = await app.inject({ url: '/deauthorize', ...form(signed()) });
    expect(res.statusCode).toBe(200);
    expect(removed).toEqual(['1234']);
  });

  test('registers the handlers on their own routes', async () => {
    const store = createMemoryStatusStore();
    const app = Fastify();
    app.register(async (scope) => {
      scope.addContentTypeParser(
        'application/x-www-form-urlencoded',
        { parseAs: 'string' },
        (_request, body, done) => {
          done(null, body);
        },
      );
      scope.post(
        '/deletion',
        dataDeletion({
          appSecret: secret,
          statusUrl: 'https://app.example/s',
          store,
          onDelete() {},
        }),
      );
    });
    app.get('/status', deletionStatus({ store }));
    const res = await app.inject({ url: '/deletion', ...form(signed()) });
    expect(res.statusCode).toBe(200);
    const { confirmation_code } = res.json() as { confirmation_code: string };
    const page = await app.inject({ url: `/status?code=${confirmation_code}` });
    expect(page.body).toContain(confirmation_code);
  });

  test('passes handler errors to the error handler', async () => {
    const app = Fastify();
    app.setErrorHandler((error: Error, _request, reply) => {
      reply.code(503).send(error.message);
    });
    app.post(
      '/boom',
      toFastify(async () => {
        throw new Error('boom');
      }),
    );
    const res = await app.inject({ method: 'POST', url: '/boom' });
    expect(res.statusCode).toBe(503);
    expect(res.body).toBe('boom');
  });
});
