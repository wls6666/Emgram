import { createHash } from 'node:crypto';
import type { Engram } from '../shared/types.js';

/**
 * Compute content-addressed ID per RFC-001 §5.1.
 * SHA-256 of JSON.stringify({level, trigger, solution, pitfalls}) with sorted keys.
 * Uses RFC 8785 JSON Canonicalization (sorted keys, no whitespace).
 */
export function computeEngramId(engram: Engram): string {
  const canonical = canonicalize({
    level: engram.level,
    trigger: engram.trigger,
    solution: engram.solution,
    pitfalls: engram.pitfalls,
  });
  return createHash('sha256').update(canonical).digest('hex');
}

/** RFC 8785 JSON Canonicalization: sorted keys recursively, no whitespace. */
function canonicalize(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean' || typeof value === 'number') return JSON.stringify(value);
  if (typeof value === 'string') return JSON.stringify(value);

  if (Array.isArray(value)) {
    return '[' + value.map(canonicalize).join(',') + ']';
  }

  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj).sort();
    const pairs = keys
      .filter((k) => obj[k] !== undefined)
      .map((k) => JSON.stringify(k) + ':' + canonicalize(obj[k]));
    return '{' + pairs.join(',') + '}';
  }

  return JSON.stringify(value);
}
