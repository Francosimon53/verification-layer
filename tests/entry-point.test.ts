import { existsSync, readFileSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { generateReport } from '../src/reporters/index.js';
import { scan } from '../src/scan.js';
import { VERSION } from '../src/version.js';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf-8');
const pkg = JSON.parse(read('../package.json')) as {
  name: string;
  version: string;
  bin: Record<string, string>;
};

describe('how people start it', () => {
  // With several programs in `bin`, `npx verification-layer` runs the one named after the
  // package, and stops with "could not determine executable to run" if there is none.
  // 0.28.0 added two programs and broke every `npx` command in the docs that way.
  it('has a program named after the package', () => {
    expect(pkg.bin[pkg.name]).toBeDefined();
    expect(pkg.bin[pkg.name]).toBe(pkg.bin.vlayer);
  });

  it('points every program at a file that gets built', () => {
    for (const target of Object.values(pkg.bin)) {
      const source = target.replace(/^dist\//, '../src/').replace(/\.js$/, '.ts');
      expect(existsSync(new URL(source, import.meta.url)), target).toBe(true);
    }
  });
});

describe('the version it reports', () => {
  it('is the one in package.json', () => {
    expect(VERSION).toBe(pkg.version);
  });

  it('is what --version prints', () => {
    expect(/\.version\(VERSION\)/.test(read('../src/cli.ts'))).toBe(true);
  });

  it('is on the HTML report', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'vlayer-version-'));
    try {
      await writeFile(join(dir, 'a.ts'), 'export const a = 1;\n');
      const result = await scan({ path: dir, enableAI: false });
      const out = join(dir, 'report.html');
      await generateReport(result, dir, { format: 'html', outputPath: out });
      expect(await readFile(out, 'utf-8')).toContain(`<strong>vlayer</strong> v${VERSION}`);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
