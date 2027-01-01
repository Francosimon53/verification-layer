/**
 * AI Triage - Reduce false positives from static scan
 */

import { relative } from 'node:path';
import { getAIClient } from '../client.js';
import { AI_CONFIG } from '../config.js';
import { beforeSending, count, tell } from '../consent.js';
import { sanitizeCodeForLLM } from '../sanitizer.js';
import type { Finding } from '../../types.js';
import { readJson } from './read-json.js';
import type { TriageResponse, TriagedFinding } from './types.js';

// Why a finding has no answer from the AI.
export const FAILED = 'Triage failed: ';
export const OVER_THE_CAP = 'Not AI-verified (triage cap reached) — regex-flagged only';
export const NO_FILE = 'File content not available for triage';

/** Anthropic's own words, when it is the one that says no. */
function reason(error: unknown): string {
  const { status, error: answer } = error as { status?: number; error?: { error?: { message?: string } } };
  if (answer?.error?.message) return `${status} ${answer.error.message}`;
  return error instanceof Error ? error.message : 'Unknown error';
}

const TRIAGE_SYSTEM_PROMPT = `You are a HIPAA compliance expert analyzing potential security findings.
Your job is to classify findings as:
- confirmed: Definitely a real security issue
- likely: Probably real, needs review
- possible: Might be a false positive
- false_positive: Not a real issue

Common false positives to watch for:
- http://www.w3.org in XML namespaces (NOT an encryption issue)
- Variable names like "dateOfBirth" or "ssn" in forms (NOT PHI exposure unless actual data)
- Test data with fake SSNs/emails in test files
- HTTP URLs in comments or documentation
- Development/localhost URLs

Be conservative - when in doubt, classify as "likely" rather than "false_positive".`;

export async function triageFinding(
  finding: Finding,
  fileContent: string,
  filePath: string
): Promise<TriagedFinding> {
  const client = getAIClient();

  // Sanitize code before sending
  const clean = (text: string) => sanitizeCodeForLLM(text, filePath).sanitizedCode;
  const sanitizedCode = clean(fileContent);

  // Get context around the finding (±10 lines)
  const lines = sanitizedCode.split('\n');
  const line = finding.line || 1;
  const contextStart = Math.max(0, line - 10);
  const contextEnd = Math.min(lines.length, line + 10);
  const context = lines.slice(contextStart, contextEnd).join('\n');

  const userPrompt = `Finding to triage:
File: ${filePath}
Line: ${finding.line}
Category: ${finding.category}
Severity: ${finding.severity}
Title: ${clean(finding.title)}
Description: ${clean(finding.description.split('\n\nCode: ')[0])}

Code context (lines ${contextStart + 1}-${contextEnd + 1}):
\`\`\`
${context}
\`\`\`

Is this a real security issue or a false positive? Respond in JSON:
{
  "classification": "confirmed" | "likely" | "possible" | "false_positive",
  "confidence": 0.0-1.0,
  "reasoning": "brief explanation",
  "suggestedAction": "what to do about it (optional)"
}`;

  try {
    const response = await client.messages.create({
      model: AI_CONFIG.triage.model,
      max_tokens: AI_CONFIG.maxTokens,
      temperature: AI_CONFIG.temperature,
      system: TRIAGE_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userPrompt }],
    }, {
      timeout: AI_CONFIG.triage.timeoutMs,
      maxRetries: AI_CONFIG.triage.maxRetries,
    });

    const content = response.content[0];
    if (content.type !== 'text') {
      throw new Error('Unexpected response type from Claude');
    }

    const triageResult = readJson<TriageResponse>(content.text);

    return {
      ...finding,
      aiClassification: triageResult.classification,
      aiConfidence: triageResult.confidence,
      aiReasoning: triageResult.reasoning,
      source: 'static',
    };
  } catch (error) {
    // On error, return finding as-is with low confidence
    return {
      ...finding,
      aiClassification: 'likely',
      aiConfidence: 0.5,
      aiReasoning: FAILED + reason(error),
      source: 'static',
    };
  }
}

/**
 * Triage multiple findings in batch. Files are named from `root`: the folders above it can
 * name a person or a client, and the AI has no use for them.
 */
export async function triageFindings(
  findings: Finding[],
  fileContents: Map<string, string>,
  root: string
): Promise<TriagedFinding[]> {
  const cap = AI_CONFIG.triage.maxFindings;
  const concurrency = AI_CONFIG.triage.concurrency;

  // Honest fallback: a finding we did not AI-verify is returned regex-flagged,
  // never dropped, so the report stays complete.
  const notVerified = (f: Finding, reason: string): TriagedFinding => ({
    ...f,
    aiClassification: 'likely',
    aiConfidence: 0.5,
    aiReasoning: reason,
    source: 'static',
  });

  // Phase 1 (no API): decide each finding's fate in input order, preserving the
  // existing cap / no-content semantics. Only findings WITH content use a cap slot.
  const out: TriagedFinding[] = new Array(findings.length);
  const toTriage: { index: number; finding: Finding; content: string }[] = [];
  let scheduled = 0;

  findings.forEach((finding, i) => {
    if (scheduled >= cap) {
      out[i] = notVerified(finding, OVER_THE_CAP);
      return;
    }
    const content = fileContents.get(finding.file);
    if (!content) {
      out[i] = notVerified(finding, NO_FILE);
      return;
    }
    toTriage.push({ index: i, finding, content });
    scheduled++;
  });

  if (toTriage.length > 0) {
    const files = new Set(toTriage.map(({ finding }) => finding.file)).size;
    tell(beforeSending(`the lines around ${count(toTriage.length, 'finding')}, from ${count(files, 'file')}`));
  }

  // Phase 2: triage the selected findings with bounded concurrency. Each worker
  // pulls the next index synchronously (safe in JS's single-threaded loop) and
  // writes to a fixed output slot, so order is preserved.
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < toTriage.length) {
      const item = toTriage[next++];
      out[item.index] = await triageFinding(item.finding, item.content, relative(root, item.finding.file));
    }
  };
  const workers = Array.from(
    { length: Math.min(concurrency, toTriage.length) },
    () => worker()
  );
  await Promise.all(workers);

  return out;
}
