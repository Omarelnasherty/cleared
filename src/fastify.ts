import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { createDeauthorizeHandler, type DeauthorizeOptions } from './deauthorize.js';
import { createDataDeletionHandler, type DataDeletionOptions } from './deletion.js';
import { createDeletionStatusHandler, type StatusPageOptions } from './status-page.js';

/** A Fastify route handler. */
export type FastifyHandler = (
  request: FastifyRequest,
  reply: FastifyReply,
) => Promise<FastifyReply>;

/** Options for the `callbacks` plugin. Each route is added only when its options are given. */
export interface CallbacksOptions {
  /** Served as `POST /deletion`. */
  deletion?: DataDeletionOptions;
  /** Served as `GET /deletion-status`. */
  status?: StatusPageOptions;
  /** Served as `POST /deauthorize`. */
  deauthorize?: DeauthorizeOptions;
}

const FORM = 'application/x-www-form-urlencoded';

function toBody(body: unknown, headers: Headers): BodyInit | undefined {
  if (body === undefined || body === null) return undefined;
  if (typeof body === 'string') return body;
  if (Buffer.isBuffer(body)) return new Uint8Array(body);
  if (typeof body !== 'object') return undefined;
  // A parser such as @fastify/formbody has already turned the form into an object.
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(body)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (typeof item === 'string') params.append(key, item);
    }
  }
  headers.set('content-type', FORM);
  return params;
}

function toRequest(request: FastifyRequest): Request {
  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers)) {
    // Fastify has already read the body, so the original framing headers no longer apply.
    if (value === undefined || name === 'content-length' || name === 'transfer-encoding') continue;
    for (const item of Array.isArray(value) ? value : [value]) headers.append(name, item);
  }
  const host = request.headers.host ?? 'localhost';
  const url = new URL(request.url, `${request.protocol}://${host}`);
  const method = request.method;
  const body = method === 'GET' || method === 'HEAD' ? undefined : toBody(request.body, headers);
  return new Request(url, { method, headers, ...(body === undefined ? {} : { body }) });
}

/** Wraps a Web `Request`/`Response` handler as a Fastify route handler. Errors go to Fastify's error handler. */
export function toFastify(handler: (request: Request) => Promise<Response>): FastifyHandler {
  return async (request, reply) => {
    const response = await handler(toRequest(request));
    reply.code(response.status);
    response.headers.forEach((value, name) => {
      reply.header(name, value);
    });
    return reply.send(Buffer.from(await response.arrayBuffer()));
  };
}

/** Fastify handler for the data deletion callback. Its route needs a form body parser. */
export function dataDeletion(options: DataDeletionOptions): FastifyHandler {
  return toFastify(createDataDeletionHandler(options));
}

/** Fastify handler for the deletion status page. */
export function deletionStatus(options: StatusPageOptions): FastifyHandler {
  return toFastify(createDeletionStatusHandler(options));
}

/** Fastify handler for the deauthorize callback. Its route needs a form body parser. */
export function deauthorize(options: DeauthorizeOptions): FastifyHandler {
  return toFastify(createDeauthorizeHandler(options));
}

/**
 * Fastify plugin that adds the callback routes. Register it with a `prefix`.
 * It reads form bodies in its own scope unless a form parser is already registered.
 */
export async function callbacks(app: FastifyInstance, options: CallbacksOptions): Promise<void> {
  if (!app.hasContentTypeParser(FORM)) {
    app.addContentTypeParser(FORM, { parseAs: 'string' }, (_request, body, done) => {
      done(null, body);
    });
  }
  if (options.deletion) app.post('/deletion', dataDeletion(options.deletion));
  if (options.status) app.get('/deletion-status', deletionStatus(options.status));
  if (options.deauthorize) app.post('/deauthorize', deauthorize(options.deauthorize));
}
