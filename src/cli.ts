import { parseArgs } from 'node:util';
import { formatReport, runDoctor } from './doctor.js';
import { version } from './index.js';
import { type Framework, InitError, planInit, writeInit } from './init.js';
import { formatPlaybook, getPlaybook, listPlaybooks } from './playbooks.js';
import { formatPrivacyPolicyChecklist, privacyPolicyChecklist } from './privacy-policy.js';

export interface CliIo {
  env: Record<string, string | undefined>;
  stdout: (text: string) => void;
  stderr: (text: string) => void;
  /** Whether stdout is a terminal, to decide on colors. */
  isTTY: boolean;
  /** The fetch used for Graph API calls. Default the global fetch. */
  fetch?: typeof globalThis.fetch;
  /** The directory `init` works in. Default the process working directory. */
  cwd?: string;
}

const USAGE = `Usage: cleared <command> [options]

Commands:
  doctor                 Check your app before you submit it for Meta App Review
  init                   Add the callbacks to an Express or Next.js project
  playbook [permission]  Show what to prepare for a permission, or list them all
  privacy-policy         Show what a reviewer looks for in your privacy policy

Options:
  --json                Print the output as JSON
  --deletion-url <url>  Send a signed test request to your data deletion callback
  --url <url>           init: the public URL of your app, like https://example.com
  --framework <name>    init: express or next, when it can't be detected
  --dry-run             init: show the files without writing them
  --force               init: overwrite files that already exist
  -h, --help            Show this help
  -v, --version         Show the version

The doctor reads META_APP_ID and META_APP_SECRET from the environment
and reads your app settings through the Graph API.
`;

function useColor(io: CliIo): boolean {
  if (io.env.NO_COLOR) return false;
  if (io.env.FORCE_COLOR && io.env.FORCE_COLOR !== '0') return true;
  return io.isTTY && io.env.TERM !== 'dumb';
}

/** Runs the CLI and returns the exit code: 0 when done, 1 on blocking issues, 2 on bad usage. */
export async function main(argv: string[], io: CliIo): Promise<number> {
  let parsed: ReturnType<typeof parse>;
  try {
    parsed = parse(argv);
  } catch (error) {
    io.stderr(`${(error as Error).message}\n\n${USAGE}`);
    return 2;
  }
  const { values, positionals } = parsed;

  if (values.version) {
    io.stdout(`${version}\n`);
    return 0;
  }
  const [command, ...rest] = positionals;
  if (values.help || !command) {
    io.stdout(USAGE);
    return 0;
  }
  if (command === 'playbook' && rest.length <= 1) {
    return playbook(rest[0], values.json === true, io);
  }
  if (command === 'init' && rest.length === 0) {
    return init(values, io);
  }
  if (command === 'privacy-policy' && rest.length === 0) {
    io.stdout(
      values.json
        ? `${JSON.stringify(privacyPolicyChecklist(), null, 2)}\n`
        : formatPrivacyPolicyChecklist({ color: useColor(io) }),
    );
    return 0;
  }
  if (command !== 'doctor' || rest.length > 0) {
    io.stderr(`Unknown command: ${positionals.join(' ')}\n\n${USAGE}`);
    return 2;
  }

  const report = await runDoctor({
    env: io.env,
    ...(io.fetch && { fetch: io.fetch }),
    ...(values['deletion-url'] !== undefined && { deletionUrl: values['deletion-url'] }),
  });
  io.stdout(
    values.json
      ? `${JSON.stringify(report, null, 2)}\n`
      : formatReport(report, { color: useColor(io) }),
  );
  return report.summary.blocking > 0 ? 1 : 0;
}

function playbook(permission: string | undefined, json: boolean, io: CliIo): number {
  if (permission === undefined) {
    const playbooks = listPlaybooks();
    io.stdout(
      json
        ? `${JSON.stringify(playbooks, null, 2)}\n`
        : `Playbooks:\n${playbooks.map((p) => `  ${p.permission.padEnd(36)} ${p.product}`).join('\n')}\n\nRun: cleared playbook <permission>\n`,
    );
    return 0;
  }
  const found = getPlaybook(permission);
  if (!found) {
    const names = listPlaybooks().map((p) => p.permission);
    io.stderr(`No playbook for ${permission} yet. Available: ${names.join(', ')}\n`);
    return 2;
  }
  io.stdout(
    json ? `${JSON.stringify(found, null, 2)}\n` : formatPlaybook(found, { color: useColor(io) }),
  );
  return 0;
}

const PAINT = { green: '43;214;123', amber: '242;169;59' };

async function init(values: ReturnType<typeof parse>['values'], io: CliIo): Promise<number> {
  const framework = values.framework;
  if (framework !== undefined && framework !== 'express' && framework !== 'next') {
    io.stderr(`--framework must be express or next. Got: ${framework}\n`);
    return 2;
  }
  const cwd = io.cwd ?? process.cwd();
  const color = useColor(io);
  const paint = (rgb: string, text: string) => (color ? `\x1b[38;2;${rgb}m${text}\x1b[39m` : text);

  try {
    const plan = await planInit({
      cwd,
      ...(framework && { framework: framework as Framework }),
      ...(values.url !== undefined && { url: values.url }),
    });
    const written = await writeInit(cwd, plan, {
      force: values.force === true,
      dryRun: values['dry-run'] === true,
    });

    const name = plan.framework === 'next' ? 'Next.js' : 'Express';
    const lang = plan.typescript ? 'TypeScript' : 'JavaScript';
    const lines = [`cleared init ${version} (${name}, ${lang})`, ''];
    for (const file of written) {
      if (file.result === 'skipped') {
        lines.push(
          `  ${paint(PAINT.amber, '!')} Kept ${file.path}, it already exists. Use --force to overwrite it.`,
        );
      } else {
        const verb = values['dry-run']
          ? 'Would write'
          : file.result === 'created'
            ? 'Created'
            : 'Overwrote';
        lines.push(`  ${paint(PAINT.green, '✓')} ${verb} ${file.path}`);
      }
    }
    if (plan.placeholderUrl) {
      lines.push(
        `  ${paint(PAINT.amber, '!')} The URLs use ${plan.url}. Run again with --url and --force, or edit them.`,
      );
    }

    const steps = [
      ...(plan.framework === 'express'
        ? [`Mount the router from ${plan.mainFile} in your app: app.use(metaRouter)`]
        : []),
      `Write deleteUserData and revokeSessions in ${plan.mainFile}. Until then they throw and the callbacks answer 500.`,
      `Replace the in-memory store in ${plan.mainFile} with one backed by your database.`,
      'Set META_APP_SECRET in the environment of your server.',
      `In the App Dashboard, set the data deletion callback URL to ${plan.url}/meta/deletion and the deauthorize callback URL to ${plan.url}/meta/deauthorize.`,
      `Deploy, then test: npx @omarelnasherty/cleared doctor --deletion-url ${plan.url}/meta/deletion`,
    ];
    lines.push('', 'Next steps:', ...steps.map((step, i) => `  ${i + 1}. ${step}`), '');
    io.stdout(`${lines.join('\n')}\n`);
    return 0;
  } catch (error) {
    if (error instanceof InitError) {
      io.stderr(`${error.message}\n`);
      return 2;
    }
    throw error;
  }
}

function parse(argv: string[]) {
  return parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      json: { type: 'boolean' },
      'deletion-url': { type: 'string' },
      url: { type: 'string' },
      framework: { type: 'string' },
      'dry-run': { type: 'boolean' },
      force: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
    },
  });
}
