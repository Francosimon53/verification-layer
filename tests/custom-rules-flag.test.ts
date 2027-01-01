import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { scan } from '../src/scan.js';

const RULES = `version: "1.0"
rules:
  - id: no-fax
    name: Fax number in code
    description: We do not send faxes
    category: phi-exposure
    severity: high
    pattern: "faxNumber"
    recommendation: Remove it
`;

// `scan --rules my-rules.yaml` was in the help and the docs, but the scan never read the file
// and didn't say so: whoever wrote their own rules saw a clean scan.
describe('scan --rules', () => {
  let dir: string;
  let rules: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'vlayer-rules-'));
    rules = join(dir, 'my-rules.yaml');
    await mkdir(join(dir, 'src'));
    await writeFile(join(dir, 'src', 'a.ts'), "const faxNumber = 'none';\n");
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  it('uses the rules in the file it is given', async () => {
    await writeFile(rules, RULES);
    const { findings } = await scan({ path: join(dir, 'src'), rulesFile: rules, enableAI: false });
    expect(findings.map((f) => f.title)).toContain('Fax number in code');
  });

  it('stops if the file does not exist', async () => {
    await expect(scan({ path: join(dir, 'src'), rulesFile: rules, enableAI: false })).rejects.toThrow('not found');
  });

  it('stops if the file is not valid, and says why', async () => {
    await writeFile(rules, RULES.replace('version: "1.0"\n', ''));
    await expect(scan({ path: join(dir, 'src'), rulesFile: rules, enableAI: false })).rejects.toThrow('version');
  });

  it('gets the file from the command', () => {
    const cli = readFileSync(new URL('../src/cli.ts', import.meta.url), 'utf-8');
    expect(cli).toMatch(/rulesFile: options\.rules \? resolve\(options\.rules\) : undefined/);
  });
});
