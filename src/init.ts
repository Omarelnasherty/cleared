import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';

export type Framework = 'express' | 'next';

export interface InitOptions {
  /** The project directory, where its package.json is. */
  cwd: string;
  /** Skip detection and use this framework. */
  framework?: Framework;
  /** The public base URL of the app, like `https://example.com`. Default `https://example.com`. */
  url?: string;
}

export interface InitFile {
  /** Path relative to the project directory, with forward slashes. */
  path: string;
  content: string;
}

export interface InitPlan {
  framework: Framework;
  typescript: boolean;
  /** The public base URL used in the files, without a trailing slash. */
  url: string;
  /** Whether `url` is the placeholder because none was given. */
  placeholderUrl: boolean;
  files: InitFile[];
  /** The file with the hooks and the store to edit. */
  mainFile: string;
}

/** Thrown when the project can't be set up, with a message to show as is. */
export class InitError extends Error {}

const PLACEHOLDER_URL = 'https://example.com';

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

/** Reads the project and returns the files to add, without writing anything. */
export async function planInit(options: InitOptions): Promise<InitPlan> {
  const { cwd } = options;
  let pkg: {
    type?: string;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  try {
    pkg = JSON.parse(await readFile(join(cwd, 'package.json'), 'utf8'));
  } catch {
    throw new InitError(`No package.json in ${cwd}. Run cleared init in your project directory.`);
  }

  const deps = { ...pkg.devDependencies, ...pkg.dependencies };
  // A Next.js app with a custom Express server still gets route files.
  const framework =
    options.framework ?? ('next' in deps ? 'next' : 'express' in deps ? 'express' : undefined);
  if (!framework) {
    throw new InitError(
      'Found neither express nor next in package.json. Pass --framework express or --framework next.',
    );
  }

  const url = (options.url ?? PLACEHOLDER_URL).replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new InitError(`--url must be a full URL, like https://example.com. Got: ${url}`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new InitError(`--url must start with https://. Got: ${url}`);
  }

  const typescript = await exists(join(cwd, 'tsconfig.json'));
  const hasSrc = await exists(join(cwd, 'src'));
  const base = { framework, typescript, url, placeholderUrl: options.url === undefined };

  if (framework === 'express') {
    const commonjs = !typescript && pkg.type !== 'module';
    const path = `${hasSrc ? 'src/' : ''}meta.${typescript ? 'ts' : 'js'}`;
    return {
      ...base,
      files: [{ path, content: expressFile(url, typescript, commonjs) }],
      mainFile: path,
    };
  }

  let appDir = (await exists(join(cwd, 'src', 'app')))
    ? 'src/app'
    : (await exists(join(cwd, 'app')))
      ? 'app'
      : undefined;
  if (!appDir) {
    if ((await exists(join(cwd, 'pages'))) || (await exists(join(cwd, 'src', 'pages')))) {
      throw new InitError(
        'cleared init supports the Next.js App Router. This project uses the Pages Router: create an app/ folder, which works next to pages/, and run init again.',
      );
    }
    appDir = hasSrc ? 'src/app' : 'app';
  }
  const libDir = appDir === 'src/app' ? 'src/lib' : 'lib';
  const ext = typescript ? 'ts' : 'js';
  const lib = `${libDir}/meta.${ext}`;
  const route = (name: string, content: (importPath: string) => string): InitFile => {
    const path = `${appDir}/meta/${name}/route.${ext}`;
    const importPath = relative(dirname(path), `${libDir}/meta`).split(sep).join('/');
    return { path, content: content(importPath) };
  };

  return {
    ...base,
    files: [
      { path: lib, content: nextLibFile(url, typescript) },
      route('deletion', (from) => nextRoute('dataDeletion', 'POST', from, deletionOptions)),
      route('deletion-status', (from) => nextRoute('deletionStatus', 'GET', from, statusOptions)),
      route('deauthorize', (from) => nextRoute('deauthorize', 'POST', from, deauthorizeOptions)),
    ],
    mainFile: lib,
  };
}

export interface WrittenFile {
  path: string;
  /** `created`, `overwritten`, or `skipped` when the file exists and `force` is off. */
  result: 'created' | 'overwritten' | 'skipped';
}

/** Writes the planned files. Existing files are kept unless `force` is set. */
export async function writeInit(
  cwd: string,
  plan: InitPlan,
  options: { force?: boolean; dryRun?: boolean } = {},
): Promise<WrittenFile[]> {
  const written: WrittenFile[] = [];
  for (const file of plan.files) {
    const target = join(cwd, file.path);
    const found = await exists(target);
    if (found && !options.force) {
      written.push({ path: file.path, result: 'skipped' });
      continue;
    }
    if (!options.dryRun) {
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, file.content);
    }
    written.push({ path: file.path, result: found ? 'overwritten' : 'created' });
  }
  return written;
}

const deletionComment =
  '// Delete everything you keep about this app-scoped user ID, then remove the throw.';
const deauthorizeComment = '// Sign this app-scoped user ID out everywhere, then remove the throw.';
const storeComment =
  '// Replace this with a StatusStore backed by your database before going live.';

function hooks(typescript: boolean, exported: string): string {
  const param = typescript ? 'userId: string' : 'userId';
  const ret = typescript ? ': Promise<void>' : '';
  return `${exported}async function deleteUserData(${param})${ret} {
  ${deletionComment}
  throw new Error(\`deleteUserData is not implemented yet (user \${userId})\`);
}

${exported}async function revokeSessions(${param})${ret} {
  ${deauthorizeComment}
  throw new Error(\`revokeSessions is not implemented yet (user \${userId})\`);
}
`;
}

function secretLine(typescript: boolean, exported: string): string {
  return `${exported}const appSecret = process.env.META_APP_SECRET${typescript ? '!' : ''};`;
}

function expressFile(url: string, typescript: boolean, commonjs: boolean): string {
  const imports = commonjs
    ? `const { createMemoryStatusStore } = require('@omarelnasherty/cleared');
const { dataDeletion, deauthorize, deletionStatus } = require('@omarelnasherty/cleared/express');
const { Router } = require('express');`
    : `import { createMemoryStatusStore } from '@omarelnasherty/cleared';
import { dataDeletion, deauthorize, deletionStatus } from '@omarelnasherty/cleared/express';
import { Router } from 'express';`;
  const routerDecl = commonjs
    ? 'const metaRouter = Router();'
    : `export const metaRouter${typescript ? ': Router' : ''} = Router();`;

  return `${imports}

${storeComment}
const store = createMemoryStatusStore();
${secretLine(typescript, '')}

${hooks(typescript, '')}
${routerDecl}

metaRouter.post(
  '/meta/deletion',
  dataDeletion({
    appSecret,
    statusUrl: '${url}/meta/deletion-status',
    store,
    onDelete: ({ userId }) => deleteUserData(userId),
  }),
);

metaRouter.get('/meta/deletion-status', deletionStatus({ store, appName: 'Your App' }));

metaRouter.post(
  '/meta/deauthorize',
  deauthorize({
    appSecret,
    onDeauthorize: ({ userId }) => revokeSessions(userId),
  }),
);
${commonjs ? '\nmodule.exports = { metaRouter };\n' : ''}`;
}

function nextLibFile(url: string, typescript: boolean): string {
  return `import { createMemoryStatusStore } from '@omarelnasherty/cleared';

${storeComment}
// On serverless hosts memory doesn't survive between requests.
export const store = createMemoryStatusStore();
${secretLine(typescript, 'export ')}
export const statusUrl = '${url}/meta/deletion-status';

${hooks(typescript, 'export ')}`;
}

const deletionOptions = {
  names: ['appSecret', 'deleteUserData', 'statusUrl', 'store'],
  body: `{
  appSecret,
  statusUrl,
  store,
  onDelete: ({ userId }) => deleteUserData(userId),
}`,
};
const statusOptions = { names: ['store'], body: `{ store, appName: 'Your App' }` };
const deauthorizeOptions = {
  names: ['appSecret', 'revokeSessions'],
  body: `{
  appSecret,
  onDeauthorize: ({ userId }) => revokeSessions(userId),
}`,
};

function nextRoute(
  handler: string,
  method: string,
  from: string,
  options: { names: string[]; body: string },
): string {
  return `import { ${handler} } from '@omarelnasherty/cleared/next';
import { ${options.names.join(', ')} } from '${from}';

export const { ${method} } = ${handler}(${options.body});
`;
}
