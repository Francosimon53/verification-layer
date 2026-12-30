import { readFileSync } from 'node:fs';

/** The version people installed. semantic-release writes it into package.json when it publishes. */
export const VERSION: string = (
  JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf-8')) as { version: string }
).version;
