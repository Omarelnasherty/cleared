import { createHmac } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { afterEach, describe, expect, test } from 'vitest';
import { main } from '../src/cli.js';
import { planInit, writeInit } from '../src/init.js';

// Projects live inside the repo so the new files resolve express from its node_modules.
const tmpRoot = fileURLToPath(new URL('./.tmp/', import.meta.url));
const dirs: string[] = [];
const servers: Server[] = [];

afterEach(async () => {
  for (const server of servers.splice(0)) server.close();
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
});

async function project(files: Record<string, string>): Promise<string> {
  await mkdir(tmpRoot, { recursive: true });
  const dir = await mkdtemp(join(tmpRoot, 'project-'));
  dirs.push(dir);
  for (const [path, content] of Object.entries(files)) {
    await mkdir(join(dir, path, '..'), { recursive: true });
    await writeFile(join(dir, path), content);
  }
  return dir;
}

const pkg = (deps: Record<string, string>, extra: object = {}) =>
  JSON.stringify({ name: 'app', dependencies: deps, ...extra });

async function run(argv: string[], cwd: string) {
  let stdout = '';
  let stderr = '';
  const code = await main(argv, {
    env: {},
    isTTY: false,
    cwd,
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  });
  return { code, stdout, stderr };
}

function signed(secret: string, userId: string): string {
  const body = Buffer.from(
    JSON.stringify({
      algorithm: 'HMAC-SHA256',
      issued_at: Math.floor(Date.now() / 1000),
      user_id: userId,
    }),
  ).toString('base64url');
  return `${createHmac('sha256', secret).update(body).digest('base64url')}.${body}`;
}

function form(signedRequest: string): RequestInit {
  return {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ signed_request: signedRequest }),
  };
}

describe('cleared init', () => {
  test('adds a router to a TypeScript Express project', async () => {
    const dir = await project({
      'package.json': pkg({ express: '^5.0.0' }, { type: 'module' }),
      'tsconfig.json': '{}',
      'src/index.ts': '',
    });
    const { code, stdout } = await run(['init', '--url', 'https://app.example/'], dir);
    expect(code).toBe(0);
    expect(stdout).toContain('(Express, TypeScript)');
    expect(stdout).toContain('Created src/meta.ts');
    expect(stdout).toContain('app.use(metaRouter)');
    expect(stdout).toContain('doctor --deletion-url https://app.example/meta/deletion');
    expect(stdout).not.toContain('example.com');

    const content = await readFile(join(dir, 'src/meta.ts'), 'utf8');
    expect(content).toContain("from '@omarelnasherty/cleared/express'");
    expect(content).toContain("statusUrl: 'https://app.example/meta/deletion-status'");
    expect(content).toContain('process.env.META_APP_SECRET!');
  });

  test('the Express router from init serves the three routes', async () => {
    const dir = await project({
      'package.json': pkg({ express: '^5.0.0' }, { type: 'module' }),
      'tsconfig.json': '{}',
    });
    await run(['init'], dir);
    process.env.META_APP_SECRET = 'test-secret';
    try {
      const { metaRouter } = await import(join(dir, 'meta.ts'));
      const app = express();
      app.use(metaRouter);
      const server = app.listen(0);
      servers.push(server);
      await new Promise((resolve) => server.once('listening', resolve));
      const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

      expect((await fetch(`${base}/meta/deletion`, form('bad.sig'))).status).toBe(400);
      // The hooks throw until they are written, so a valid request fails loudly.
      expect((await fetch(`${base}/meta/deletion`, form(signed('test-secret', '1')))).status).toBe(
        500,
      );
      expect((await fetch(`${base}/meta/deletion-status?code=nope`)).status).toBe(404);
      expect((await fetch(`${base}/meta/deauthorize`, form('bad.sig'))).status).toBe(400);
    } finally {
      delete process.env.META_APP_SECRET;
    }
  });

  test('writes CommonJS for a JavaScript Express project without "type": "module"', async () => {
    const dir = await project({ 'package.json': pkg({ express: '^4.21.0' }) });
    const plan = await planInit({ cwd: dir });
    expect(plan.files.map((f) => f.path)).toEqual(['meta.js']);
    const content = plan.files[0]?.content ?? '';
    expect(content).toContain("require('@omarelnasherty/cleared/express')");
    expect(content).toContain('module.exports = { metaRouter };');
    expect(content).not.toContain('import ');
    expect(content).not.toContain('META_APP_SECRET!');
  });

  test('adds route files to a Next.js App Router project', async () => {
    const dir = await project({
      'package.json': pkg({ next: '^15.0.0', express: '^5.0.0' }),
      'tsconfig.json': '{}',
      'src/app/page.tsx': '',
    });
    const { code, stdout } = await run(['init', '--url', 'https://app.example'], dir);
    expect(code).toBe(0);
    expect(stdout).toContain('(Next.js, TypeScript)');
    expect(stdout).not.toContain('app.use');
    for (const path of [
      'src/lib/meta.ts',
      'src/app/meta/deletion/route.ts',
      'src/app/meta/deletion-status/route.ts',
      'src/app/meta/deauthorize/route.ts',
    ]) {
      expect(stdout).toContain(`Created ${path}`);
    }
    const route = await readFile(join(dir, 'src/app/meta/deletion/route.ts'), 'utf8');
    expect(route).toContain("from '../../../lib/meta'");
    expect(route).toContain('export const { POST } = dataDeletion(');

    process.env.META_APP_SECRET = 'test-secret';
    try {
      const { POST } = await import(join(dir, 'src/app/meta/deletion/route.ts'));
      const response = await POST(
        new Request('https://app.example/meta/deletion', form('bad.sig')),
      );
      expect(response.status).toBe(400);
      const status = await import(join(dir, 'src/app/meta/deletion-status/route.ts'));
      const page = await status.GET(new Request('https://app.example/meta/deletion-status?code=x'));
      expect(page.status).toBe(404);
    } finally {
      delete process.env.META_APP_SECRET;
    }
  });

  test('uses app/ and JavaScript when the project has them', async () => {
    const dir = await project({ 'package.json': pkg({ next: '^15.0.0' }), 'app/page.js': '' });
    const plan = await planInit({ cwd: dir });
    expect(plan.files.map((f) => f.path)).toEqual([
      'lib/meta.js',
      'app/meta/deletion/route.js',
      'app/meta/deletion-status/route.js',
      'app/meta/deauthorize/route.js',
    ]);
    expect(plan.files[0]?.content).not.toContain(': string');
  });

  test('refuses the Pages Router, unknown frameworks and a missing package.json', async () => {
    const pages = await project({ 'package.json': pkg({ next: '^15.0.0' }), 'pages/index.js': '' });
    const result = await run(['init'], pages);
    expect(result.code).toBe(2);
    expect(result.stderr).toContain('App Router');

    const none = await project({ 'package.json': pkg({ koa: '^2.0.0' }) });
    expect((await run(['init'], none)).stderr).toContain('--framework express');
    expect((await run(['init', '--framework', 'express'], none)).code).toBe(0);
    expect((await run(['init', '--framework', 'koa'], none)).code).toBe(2);

    const empty = await project({});
    expect((await run(['init'], empty)).stderr).toContain('No package.json');
    expect((await run(['init', '--url', 'not a url'], none)).code).toBe(2);
  });

  test('keeps existing files unless --force, and --dry-run writes nothing', async () => {
    const dir = await project({
      'package.json': pkg({ express: '^5.0.0' }, { type: 'module' }),
      'meta.js': 'mine',
    });
    const kept = await run(['init'], dir);
    expect(kept.stdout).toContain('Kept meta.js, it already exists');
    expect(kept.stdout).toContain('The URLs use https://example.com');
    expect(await readFile(join(dir, 'meta.js'), 'utf8')).toBe('mine');

    const dry = await run(['init', '--force', '--dry-run'], dir);
    expect(dry.stdout).toContain('Would write meta.js');
    expect(await readFile(join(dir, 'meta.js'), 'utf8')).toBe('mine');

    expect((await run(['init', '--force'], dir)).stdout).toContain('Overwrote meta.js');
    expect(await readFile(join(dir, 'meta.js'), 'utf8')).toContain('metaRouter');
  });

  test('writeInit creates missing directories', async () => {
    const dir = await project({ 'package.json': pkg({ next: '^15.0.0' }) });
    const plan = await planInit({ cwd: dir });
    const written = await writeInit(dir, plan);
    expect(written.every((file) => file.result === 'created')).toBe(true);
    expect(await readFile(join(dir, 'app/meta/deauthorize/route.js'), 'utf8')).toContain(
      'export const { POST } = deauthorize(',
    );
  });
});
