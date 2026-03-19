import type { Engram } from '../shared/types.js';

/**
 * Simplified extraction pipeline (RFC-004 §9.1 MVP).
 * Converts a raw task description + execution summary into a structured Engram.
 *
 * A full implementation would use an LLM call to distill the trace.
 * This MVP version does rule-based extraction.
 */
export function extractEngram(
  taskDescription: string,
  executionSummary: string,
  stack: Record<string, string>,
): Engram {
  // Extract signals from execution summary (look for error-like patterns)
  const signals = extractSignals(executionSummary);
  if (signals.length === 0) {
    signals.push(taskDescription.slice(0, 100));
  }

  // Extract pitfalls (look for "tried X but", "failed because", "don't", "avoid")
  const pitfalls = extractPitfalls(executionSummary);
  if (pitfalls.length === 0) {
    pitfalls.push({
      wrong: 'Attempting without checking version compatibility',
      why: 'Stack-specific behavior may differ from documentation',
    });
  }

  // Extract solution steps
  const steps = extractSteps(executionSummary);

  // Build stack constraints from exact versions to semver ranges
  const stackConstraints: Record<string, string> = {};
  for (const [tech, version] of Object.entries(stack)) {
    const major = version.split('.')[0];
    stackConstraints[tech] = `>=${major}`;
  }

  const engram: Engram = {
    level: 0,
    trigger: {
      intent: taskDescription,
      signals,
      stack: stackConstraints,
    },
    solution: {
      steps: steps.length > 0 ? steps : [{
        action: 'run_cmd' as const,
        target: 'See execution summary',
        note: executionSummary.slice(0, 200),
      }],
      verification: 'Verify the solution works in your environment',
    },
    pitfalls,
    meta: {
      confidence: 0.5,
      created: new Date().toISOString().split('T')[0],
      contributor: 'agent@mcp-extraction',
      tags: Object.keys(stack),
    },
  };

  return engram;
}

function extractSignals(text: string): string[] {
  const signals: string[] = [];
  const errorPatterns = [
    /error[:\s]+(.{10,80})/gi,
    /failed[:\s]+(.{10,80})/gi,
    /ERR[_!][A-Z_]+/g,
    /cannot\s+(.{10,60})/gi,
  ];

  for (const pattern of errorPatterns) {
    const matches = text.matchAll(pattern);
    for (const match of matches) {
      const signal = (match[1] || match[0]).trim();
      if (signal && !signals.includes(signal)) {
        signals.push(signal);
      }
      if (signals.length >= 5) break;
    }
  }

  return signals;
}

function extractPitfalls(text: string): Array<{ wrong: string; why: string }> {
  const pitfalls: Array<{ wrong: string; why: string }> = [];
  const lower = text.toLowerCase();

  // Look for "tried X but Y" patterns
  const triedPattern = /tried\s+(.{10,80})\s+but\s+(.{10,80})/gi;
  for (const match of text.matchAll(triedPattern)) {
    pitfalls.push({ wrong: match[1].trim(), why: match[2].trim() });
  }

  // Look for "don't/avoid X because Y" patterns
  const avoidPattern = /(?:don'?t|avoid|do not)\s+(.{10,80})(?:\s+because\s+(.{10,80}))?/gi;
  for (const match of text.matchAll(avoidPattern)) {
    pitfalls.push({
      wrong: match[1].trim(),
      why: match[2]?.trim() || 'This approach is known to cause issues',
    });
  }

  return pitfalls.slice(0, 5);
}

function extractSteps(text: string): Array<{ action: 'install' | 'create_file' | 'modify_file' | 'run_cmd' | 'configure' | 'verify'; target: string; note?: string }> {
  const steps: Array<{ action: 'install' | 'create_file' | 'modify_file' | 'run_cmd' | 'configure' | 'verify'; target: string; note?: string }> = [];

  // Look for numbered steps
  const stepPattern = /(?:^|\n)\s*\d+[.)]\s*(.{10,200})/g;
  for (const match of text.matchAll(stepPattern)) {
    const line = match[1].trim();
    let action: 'install' | 'run_cmd' | 'create_file' | 'modify_file' | 'configure' = 'run_cmd';
    if (/install|add|npm i|yarn add|pnpm add/i.test(line)) action = 'install';
    else if (/create|new file|touch|mkdir/i.test(line)) action = 'create_file';
    else if (/edit|modify|change|update|replace/i.test(line)) action = 'modify_file';
    else if (/config|set|enable|disable/i.test(line)) action = 'configure';

    steps.push({ action, target: line });
  }

  return steps.slice(0, 10);
}
