import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { RULE_CATALOG } from '../src/rules/catalog.js';
import { trainingModules } from '../src/training/modules.js';
import { questions } from '../src/training/questions.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path: string) => readFileSync(join(root, path), 'utf-8');

/** Everything a reader can see: the program's own text, its templates and samples, the README and the docs. */
function published(): string[] {
  const inside = (dir: string): string[] =>
    readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? inside(join(dir, entry.name)) : [join(dir, entry.name)],
    );
  return [
    'README.md',
    ...inside('docs').filter((file) => file.endsWith('.md')),
    ...inside('templates').filter((file) => file.endsWith('.md')),
    ...inside('samples').filter((file) => file.endsWith('.html')),
    ...inside('src').filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts')),
  ];
}

// Sentences this project once published and could not back up.
const NEVER_AGAIN: Array<[RegExp, string]> = [
  [/HIPAA[^.\n]{0,30}(recommends?|recommendation|requires?|mandates?|best practice)[^.\n]{0,40}\b15\b/i, 'HIPAA gives no number of minutes for a session'],
  [/\b15[- ]min[^.\n]{0,40}(HIPAA recommend|for HIPAA compliance)/i, 'HIPAA gives no number of minutes for a session'],
  [/HIPAA[^.\n]{0,20}requires?[^.\n]{0,60}\b(PHI|patient|audit logs?)\b[^.\n]{0,60}\b(6|six) years/i, 'the 6 years are for HIPAA documentation'],
  [/(associate|associates)[^\n]{0,60}within 24 hours of disc/i, 'a business associate has up to 60 days to report a breach (45 CFR 164.410)'],
  [/ePHI must be encrypted at rest using AES-256/i, 'HIPAA names no algorithm'],
  [/HIPAA 2026|(new|proposed) 2026 (HIPAA )?Security Rule|enforcement: May 2026/i, 'the change was proposed in January 2025 and is not final'],
  [/\$1\.5 ?(M|million)|\$100-\$50(K|,000)|\$2M average/i, 'those fines are out of date, or have no source'],
  [/zero existing scanners|first HIPAA-focused|no PHI sent to API/i, 'nobody can check that'],
  [/digital signature|verifiable certificate|integrity of this document|auditor-ready|ready for audit/i, 'a file cannot prove on its own that nobody changed it'],
  [/45\+ (quiz )?questions/i, 'the training has the questions it has'],
];

describe('what we say about HIPAA', () => {
  it.each(NEVER_AGAIN)('never says %s', (sentence, why) => {
    const found = published().flatMap((file) =>
      read(file)
        .split('\n')
        .flatMap((line, i) => (sentence.test(line) ? [`${relative(root, join(root, file))}:${i + 1} (${why})`] : [])),
    );
    expect(found).toEqual([]);
  });
});

describe('the numbers in the README', () => {
  const readme = read('README.md');

  it('gives each category as many rules as the catalog has', () => {
    const counts: Record<string, number> = {};
    for (const rule of RULE_CATALOG) counts[rule.category] = (counts[rule.category] ?? 0) + 1;

    const table = readme.slice(readme.indexOf('| Category | Rules |'), readme.indexOf('The six AI rules'));
    const inReadme = Object.fromEntries(
      [...table.matchAll(/^\| \*\*(.+?)\*\* \| (\d+) \|/gm)].map((row) => [
        row[1].toLowerCase().replace(/ /g, '-'),
        Number(row[2]),
      ]),
    );
    expect(inReadme).toEqual(counts);
  });

  it('gives the training its real size', () => {
    expect(readme).toContain(`**${trainingModules.length} interactive modules**`);
    expect(readme).toContain(`**${questions.length} quiz questions**`);
  });
});

describe('the quiz', () => {
  it('has a right answer among the options of every question', () => {
    for (const q of questions) expect(q.options[q.correctAnswer], q.question).toBeDefined();
  });

  it('gives a business associate 60 days to report a breach', () => {
    const q = questions.find((one) => one.question.includes('Business Associate have to notify'));
    expect(q?.options[q.correctAnswer]).toContain('60 days');
  });
});

describe('the report', () => {
  it('says how to check the file, and shows no hash that it computed itself', () => {
    const report = read('src/reporters/auditor-report.ts');
    expect(report).toContain('<code>shasum -a 256</code>');
    expect(report).not.toContain('crypto.subtle');
  });
});

describe('the marketplace', () => {
  it('is closed, and says so instead of failing without a reason', () => {
    const cli = read('src/cli.ts');
    expect(cli).toContain("console.log(chalk.yellow('The marketplace is closed.'))");
    expect(cli).not.toMatch(/downloads|\(\$\{rule\.reviews\} reviews\)/);
  });
});
