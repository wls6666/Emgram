import * as semver from 'semver';
import type { EngramRow } from '../db.js';
import type { Engram } from '../../shared/types.js';

export interface StackFilterResult {
  engram: EngramRow;
  score: number;
}

/**
 * Stage 2: Stack Filter (RFC-002 §3.2)
 * Hard constraint filtering via semver range matching.
 * Eliminates candidates whose stack constraints don't match the agent's versions.
 */
export function stackFilter(
  candidates: Array<{ engram: EngramRow; score: number }>,
  agentStack: Record<string, string>,
): StackFilterResult[] {
  if (Object.keys(agentStack).length === 0) return candidates;

  return candidates.filter(({ engram }) => {
    const content: Engram = JSON.parse(engram.content);
    const engramStack = content.trigger.stack;

    for (const [tech, constraint] of Object.entries(engramStack)) {
      const agentVersion = agentStack[tech] || agentStack[tech.toLowerCase()];
      if (!agentVersion) continue; // Agent doesn't declare this tech — no conflict

      // Clean version strings (remove leading 'v', etc.)
      const cleanVersion = semver.coerce(agentVersion);
      if (!cleanVersion) continue;

      // Check if agent's version satisfies the engram's constraint
      const range = semver.validRange(constraint);
      if (range && !semver.satisfies(cleanVersion, range)) {
        return false; // Hard filter: version mismatch
      }
    }

    return true;
  });
}
