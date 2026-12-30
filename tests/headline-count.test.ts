import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Finding } from '../src/types.js';

/**
 * One scanner is registered under two categories, so it reports the same line twice and
 * the scan drops the copy. The headline used to count before that, and promised more
 * locations than the list had.
 */
const SOURCE = [
  'export function handler(patient: any) {',
  '  console.error(`Accessed patient ${patient.name}, SSN: ${patient.ssn}`);',
  '  throw new Error(`Failed for patient ${patient.name}`);',
  '}',
  '',
].join('\n');

interface JsonReport {
  headline: string;
  stats: { total: number };
  rawFindingsCount: number;
  findings: Finding[];
}

let dir: string;
let terminal: string;
let report: JsonReport;

/** The number of places a headline promises. */
const places = (text: string) => Number(/across (\d+) locations/.exec(text)?.[1]);

beforeAll(async () => {
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.VLAYER_AI_KEY;
  dir = await mkdtemp(join(tmpdir(), 'vlayer-headline-'));
  await writeFile(join(dir, 'route.ts'), SOURCE);
  const out = join(dir, 'report.json');

  // The program itself, as it runs in a terminal. It ends with 1 when it finds something critical.
  const lines: string[] = [];
  const log = vi.spyOn(console, 'log').mockImplementation((...parts) => void lines.push(parts.join(' ')));
  const exit = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
  const argv = process.argv;
  process.argv = ['node', 'vlayer', 'scan', dir, '--no-ai', '-f', 'json', '-o', out];
  try {
    await import('../src/cli.js');
    await vi.waitFor(() => expect(lines.join('\n')).toContain('individual locations'), 20_000);
  } finally {
    process.argv = argv;
    log.mockRestore();
    exit.mockRestore();
  }
  // eslint-disable-next-line no-control-regex
  terminal = lines.join('\n').replace(/\u001b\[\d+m/g, '');
  report = JSON.parse(await readFile(out, 'utf-8')) as JsonReport;
}, 30_000);

afterAll(() => rm(dir, { recursive: true, force: true }));

describe('the number in the headline', () => {
  it('is the length of the list, in the terminal', () => {
    expect(report.findings.length).toBeGreaterThan(0);
    expect(places(terminal)).toBe(report.findings.length);
    expect(terminal).toContain(`to see all ${report.findings.length} individual locations`);
  });

  it('is the same everywhere in the JSON report', () => {
    expect(places(report.headline)).toBe(report.findings.length);
    expect(report.stats.total).toBe(report.findings.length);
    expect(report.rawFindingsCount).toBe(report.findings.length);
  });

  it('still counts two different problems on one line as two', () => {
    const onLine2 = report.findings.filter((f) => f.line === 2);
    expect(new Set(onLine2.map((f) => f.id)).size).toBeGreaterThan(1);
    const different = new Set(report.findings.map((f) => `${f.id}|${f.file}|${f.line}`));
    expect(places(report.headline)).toBe(different.size);
  });
});
