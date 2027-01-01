import type { VlayerConfig } from '../types.js';

/**
 * Did anyone ask for the AI? It sends code to Anthropic, so finding a key is not enough:
 * it takes `--ai`, or the project's own .vlayerrc.json. A "no" in either place wins.
 */
export function aiAnswer(flag: boolean | undefined, config: VlayerConfig['ai']): 'yes' | 'no' | 'nobody asked' {
  const answers = [flag, config?.enabled, config?.enableTriage];
  if (answers.includes(false)) return 'no';
  return answers.includes(true) ? 'yes' : 'nobody asked';
}

export const OFF_IN_PROJECT = 'The AI was not used: .vlayerrc.json turns it off in this project.';
export const NO_KEY = 'The AI was not used: it needs a key in ANTHROPIC_API_KEY or VLAYER_AI_KEY.';

/** What to say before any code leaves the computer. */
export const beforeSending = (what: string) =>
  `🤖 AI review: sending Anthropic ${what}. What looks like a password, a key or patient data is replaced first. It can miss some.`;

export const count = (n: number, thing: string) => `${n} ${thing}${n === 1 ? '' : 's'}`;

/** Talks to whoever is running it, on stderr, so that a report printed on stdout stays clean. */
export function tell(text: string): void {
  // The spinner may be on this line.
  process.stderr.write(`${process.stderr.isTTY ? '\r\u001b[K' : ''}${text}\n`);
}
