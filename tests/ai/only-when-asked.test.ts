import { createServer, type Server } from 'node:http';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { runComplianceGuard } from '../../src/delivery/runner.js';
import { scan } from '../../src/scan.js';

/**
 * The AI means sending code to Anthropic. Having a key on the computer is not asking for it.
 * These run the program itself against a stand-in for Anthropic that keeps all it receives.
 */
const PASSWORD = 'healthcare_prod_2024';
const SOURCE = [
  "import { Pool } from 'pg';",
  '',
  'export const pool = new Pool({',
  "  host: 'db.internal',",
  "  database: 'patients',",
  `  password: '${PASSWORD}',`,
  '  ssl: false,',
  '});',
  '',
].join('\n');

/** What was printed and what was sent, in the order it happened. */
let happened: Array<{ printed: string } | { sent: string }>;
let answer: (prompt: string) => { status: number; body: unknown };
let server: Server;
let dir: string;
let out: string;
const here = process.cwd();

const sent = () => happened.flatMap((e) => ('sent' in e ? [e.sent] : []));
// eslint-disable-next-line no-control-regex
const printed = () => happened.flatMap((e) => ('printed' in e ? [e.printed] : [])).join('\n').replace(/\u001b\[[\d;]*[mK]/g, '');

const says = (text: string, input_tokens = 1) => ({
  status: 200,
  body: { id: 'msg', type: 'message', role: 'assistant', model: 'x', content: [{ type: 'text', text }], usage: { input_tokens, output_tokens: 1 } },
});
const classifies = (classification: string) => says(JSON.stringify({ classification, confidence: 0.9, reasoning: 'Because.' }));

const COMMANDS: Record<string, { args: () => string[]; ends: string }> = {
  scan: { args: () => ['scan', dir, '-o', join(out, 'scan.json')], ends: 'Files scanned' },
  score: { args: () => ['score', dir], ends: 'Penalty Points' },
  report: { args: () => ['report', dir, '-o', join(out, 'report.html')], ends: 'Report Details' },
  baseline: { args: () => ['baseline', dir, '-o', join(out, 'baseline.json')], ends: 'Baseline saved to' },
  watch: { args: () => ['watch', dir], ends: 'Scan #1 complete' },
};
const names = Object.keys(COMMANDS);

/** Runs the program as a terminal would, until it has printed `ends`. */
async function run(args: string[], ends: string): Promise<void> {
  vi.resetModules();
  const print = (...parts: unknown[]) => void happened.push({ printed: parts.join(' ') });
  const on = vi.spyOn(process, 'on');
  const exit = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
  const spies = [
    on,
    exit,
    vi.spyOn(console, 'log').mockImplementation(print),
    vi.spyOn(console, 'warn').mockImplementation(print),
    vi.spyOn(console, 'error').mockImplementation(print),
    vi.spyOn(process.stderr, 'write').mockImplementation(((text: unknown) => (print(String(text).trimEnd()), true)) as never),
  ];
  const argv = process.argv;
  process.argv = ['node', 'vlayer', ...args];
  try {
    await import('../../src/cli.js');
    await vi.waitFor(() => expect(printed()).toContain(ends), 20_000);
    // `watch` goes on until Ctrl+C.
    for (const [event, listener] of on.mock.calls) {
      if (event !== 'SIGINT') continue;
      (listener as () => void)();
      process.removeListener('SIGINT', listener as () => void);
    }
  } finally {
    process.argv = argv;
    spies.forEach((spy) => spy.mockRestore());
  }
}
const command = (name: string, ...extra: string[]) => run([...COMMANDS[name].args(), ...extra], COMMANDS[name].ends);
const project = (ai: object) => writeFile(join(dir, '.vlayerrc.json'), JSON.stringify({ ai }));

beforeAll(async () => {
  server = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk) => (body += chunk));
    request.on('end', () => {
      happened.push({ sent: body });
      const { status, body: reply } = answer(body);
      response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(reply));
    });
  });
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
});
afterAll(() => new Promise((closed) => server.close(closed)));

beforeEach(async () => {
  happened = [];
  answer = () => classifies('confirmed');
  dir = await mkdtemp(join(tmpdir(), 'vlayer-ai-'));
  out = await mkdtemp(join(tmpdir(), 'vlayer-ai-out-'));
  process.chdir(out); // ai-scan keeps its answers here, and would not ask again
  await mkdir(join(dir, 'src'));
  await writeFile(join(dir, 'src', 'db.ts'), SOURCE);
  vi.stubEnv('ANTHROPIC_API_KEY', 'a-key-for-something-else');
  vi.stubEnv('VLAYER_AI_KEY', undefined);
  vi.stubEnv('ANTHROPIC_BASE_URL', `http://127.0.0.1:${(server.address() as AddressInfo).port}`);
});
afterEach(async () => {
  process.chdir(here);
  vi.unstubAllEnvs();
  await Promise.all([dir, out].map((path) => rm(path, { recursive: true, force: true })));
});

describe('with a key on the computer, and nobody asking for the AI', () => {
  it.each(names)('%s sends nothing', async (name) => {
    await command(name);
    expect(sent()).toEqual([]);
  }, 30_000);

  it('the library sends nothing', async () => {
    const { findings } = await scan({ path: dir });
    expect(findings.length).toBeGreaterThan(0);
    expect(sent()).toEqual([]);
  });

  it('scan says so, and how to ask', async () => {
    await command('scan');
    expect(printed()).toContain('Nothing was sent to an AI');
    expect(printed()).toContain('--ai');
  }, 30_000);

  it('the CI command sends nothing, even if the project asks', async () => {
    await project({ enabled: true });
    await runComplianceGuard({ path: dir });
    expect(sent()).toEqual([]);
  });
});

describe('when someone asks', () => {
  it.each(names)('%s --ai first says what it will send, and to whom', async (name) => {
    await command(name, '--ai');
    const warned = happened.findIndex((e) => 'printed' in e && /sending Anthropic the lines around \d+ findings?, from 1 file\b/.test(e.printed));
    const firstSent = happened.findIndex((e) => 'sent' in e);
    expect(warned).toBeGreaterThanOrEqual(0);
    expect(firstSent).toBeGreaterThan(warned);
  }, 30_000);

  it.each([{ enabled: true }, { enableTriage: true }])('the project can ask in .vlayerrc.json: %j', async (ai) => {
    await project(ai);
    await command('scan');
    expect(printed()).toContain('sending Anthropic');
    expect(sent().length).toBeGreaterThan(0);
  }, 30_000);

  it('it replaces the passwords, and gives the file without the folders above it', async () => {
    await command('scan', '--ai');
    expect(sent().length).toBeGreaterThan(0);
    for (const body of sent()) {
      expect(body).not.toContain(PASSWORD);
      expect(body).not.toContain(dir);
      expect(body).toContain('src/db.ts');
    }
  }, 30_000);

  it('what the AI calls a false positive leaves the report, and the rest stays', async () => {
    answer = (prompt) => classifies(prompt.includes('Title: Encryption issue: SSL disabled') ? 'false_positive' : 'confirmed');
    await command('scan', '--ai');
    const { findings } = JSON.parse(await readFile(join(out, 'scan.json'), 'utf-8')) as { findings: Array<{ title: string }> };
    const titles = findings.map(({ title }) => title);
    expect(titles).not.toContain('Encryption issue: SSL disabled');
    expect(titles).toContain('Hardcoded password detected');
    expect(printed()).toContain('AI review done: 1 likely false positive, left out of the report.');
  }, 30_000);

  it('a project can keep them in the report', async () => {
    answer = () => classifies('false_positive');
    await project({ enabled: true, filterFalsePositives: false });
    await command('scan');
    const { findings } = JSON.parse(await readFile(join(out, 'scan.json'), 'utf-8')) as { findings: Array<{ title: string }> };
    expect(findings.map(({ title }) => title)).toContain('Encryption issue: SSL disabled');
    expect(printed()).toContain(`AI review done: ${sent().length} likely false positives.`);
  }, 30_000);

  it('it understands an answer that comes inside a code block', async () => {
    answer = () => says('```json\n{"classification":"false_positive","confidence":0.9,"reasoning":"Because."}\n```');
    const { findings } = await scan({ path: dir, enableAI: true });
    expect(sent().length).toBeGreaterThan(0);
    expect(findings.filter(({ file }) => file.endsWith('db.ts'))).toEqual([]);
  });

  it('it says when the AI could not answer, and keeps every finding', async () => {
    const before = await scan({ path: dir });
    answer = () => ({ status: 401, body: { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } } });
    await command('scan', '--ai');
    const { findings } = JSON.parse(await readFile(join(out, 'scan.json'), 'utf-8')) as { findings: unknown[] };
    expect(findings).toHaveLength(before.findings.length);
    expect(printed()).toContain(`could not review ${sent().length} findings`);
    expect(printed()).toContain('The first error: 401 invalid x-api-key');
    expect(printed()).not.toContain('AI review done');
  }, 30_000);

  it('when it could answer some, it says both things', async () => {
    answer = (prompt) => (prompt.includes('SSL disabled') ? classifies('false_positive') : { status: 400, body: {} });
    await command('scan', '--ai');
    expect(printed()).toContain(`could not review ${sent().length - 1} findings`);
    expect(printed()).toContain('AI review done: 1 likely false positive, left out of the report.');
  }, 30_000);

  it('what it says stays out of a report printed on the screen', async () => {
    const write = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    const log = vi.spyOn(console, 'log').mockReturnValue();
    try {
      await scan({ path: dir, enableAI: true });
      expect(log).not.toHaveBeenCalled();
      expect(write.mock.calls.join()).toContain('sending Anthropic');
    } finally {
      write.mockRestore();
      log.mockRestore();
    }
  });

  it('without a key, it says that it needs one', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', undefined);
    await command('scan', '--ai');
    expect(printed()).toContain('needs a key');
    expect(sent()).toEqual([]);
  }, 30_000);
});

describe('turning it off', () => {
  it.each(names)('%s --no-ai wins over a project that asks', async (name) => {
    await project({ enabled: true, enableTriage: true });
    await command(name, '--no-ai');
    expect(sent()).toEqual([]);
  }, 30_000);

  // `"enabled": false` was in the README's example and nothing read it.
  it.each([{ enabled: false }, { enableTriage: false }])('a project that says no wins over --ai, and it says so: %j', async (ai) => {
    await project(ai);
    await command('scan', '--ai');
    expect(sent()).toEqual([]);
    expect(printed()).toContain('.vlayerrc.json turns it off');
  }, 30_000);
});

describe('ai-scan, which is asking', () => {
  const ENDS = 'AI Scan Summary';
  beforeEach(() => {
    answer = () => says('{"findings":[]}');
  });

  it('first says what it will send, and replaces the passwords', async () => {
    await run(['ai-scan', dir, '-o', join(out, 'ai.json')], ENDS);
    const warned = happened.findIndex((e) => 'printed' in e && e.printed.includes('sending Anthropic up to 1 file of code'));
    expect(warned).toBeGreaterThanOrEqual(0);
    expect(happened.findIndex((e) => 'sent' in e)).toBeGreaterThan(warned);
    expect(sent().join()).not.toContain(PASSWORD);
  }, 30_000);

  it('sends nothing in a project that turned the AI off', async () => {
    await project({ enabled: false });
    await run(['ai-scan', dir, '-o', join(out, 'ai.json')], '.vlayerrc.json turns it off');
    expect(sent()).toEqual([]);
  }, 30_000);

  // Six rules, at 3 cents each.
  it.each<[who: string, flags: string[], ai: object, calls: number]>([
    ['nobody', [], {}, 6],
    ['--budget', ['--budget', '5'], {}, 2],
    ['the project', [], { budgetCents: 5 }, 2],
    ['--budget, over the project', ['--budget', '5'], { budgetCents: 50 }, 2],
  ])('stops at the limit set by %s', async (_who, flags, ai, calls) => {
    answer = () => says('{"findings":[]}', 10_000);
    await project(ai);
    await run(['ai-scan', dir, '-o', join(out, 'ai.json'), ...flags], ENDS);
    expect(sent()).toHaveLength(calls);
  }, 30_000);

  it.each(['$1', 'one', '0', '-5'])('with a limit it cannot read, it sends nothing: %s', async (limit) => {
    await run(['ai-scan', dir, `--budget=${limit}`], 'needs a number of cents');
    expect(sent()).toEqual([]);
  }, 30_000);

  it('leaves out the files that the project leaves out', async () => {
    await mkdir(join(dir, 'sample-data'));
    await writeFile(join(dir, 'sample-data', 'real.ts'), 'export const patient = "Jane Roe";');
    await writeFile(join(dir, 'src', 'old.ts'), 'export const other = "John Roe";');
    await writeFile(join(dir, '.vlayerrc.json'), JSON.stringify({ ignorePaths: ['sample-data'], exclude: ['**/old.ts'] }));
    await run(['ai-scan', dir, '-o', join(out, 'ai.json')], ENDS);
    expect(sent().join()).toContain('src/db.ts');
    expect(sent().join()).not.toMatch(/Jane Roe|John Roe/);
  }, 30_000);
});
