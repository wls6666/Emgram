import type { Engram } from '../shared/types.js';

/**
 * Render an Engram to agent-readable compact text format (RFC-001 §6.1).
 * Optimized for LLM consumption — minimal tokens, maximum signal.
 */
export function renderEngram(engram: Engram): string {
  const lines: string[] = [];

  // Level label
  const levelLabel = ['Patch (L0)', 'Pattern (L1)', 'Principle (L2)'][engram.level];
  lines.push(`[${levelLabel}]`);

  // WHEN
  lines.push(`WHEN: ${engram.trigger.intent}`);

  // SIGNALS
  if (engram.trigger.signals.length > 0) {
    lines.push('SIGNALS:');
    for (const s of engram.trigger.signals) {
      lines.push(`  • ${s}`);
    }
  }

  // STACK
  const stackEntries = Object.entries(engram.trigger.stack);
  if (stackEntries.length > 0) {
    lines.push(`STACK: ${stackEntries.map(([k, v]) => `${k} ${v}`).join(', ')}`);
  }

  // SOLUTION
  lines.push('SOLUTION:');
  if (engram.level === 0) {
    const sol = engram.solution as { steps: Array<{ action: string; target: string; content?: string; note?: string }>; verification?: string };
    sol.steps.forEach((step, i) => {
      lines.push(`  ${i + 1}. [${step.action}] ${step.target}`);
      if (step.content) lines.push(`     → ${step.content}`);
      if (step.note) lines.push(`     (${step.note})`);
    });
    if (sol.verification) {
      lines.push(`  VERIFY: ${sol.verification}`);
    }
  } else if (engram.level === 1) {
    const sol = engram.solution as { decision_tree: Array<{ when: string; branches: Array<{ condition: string; action: string }> }>; default_branch?: string };
    for (const node of sol.decision_tree) {
      lines.push(`  WHEN ${node.when}:`);
      for (const branch of node.branches) {
        lines.push(`    IF ${branch.condition} → ${branch.action}`);
      }
    }
    if (sol.default_branch) {
      lines.push(`  DEFAULT → ${sol.default_branch}`);
    }
  } else {
    const sol = engram.solution as { heuristic: string; rationale: string; exceptions?: string[]; indicators?: string[] };
    lines.push(`  HEURISTIC: ${sol.heuristic}`);
    lines.push(`  RATIONALE: ${sol.rationale}`);
    if (sol.exceptions?.length) {
      lines.push('  EXCEPTIONS:');
      for (const e of sol.exceptions) {
        lines.push(`    • ${e}`);
      }
    }
    if (sol.indicators?.length) {
      lines.push('  INDICATORS:');
      for (const ind of sol.indicators) {
        lines.push(`    • ${ind}`);
      }
    }
  }

  // PITFALLS
  lines.push('PITFALLS:');
  for (const p of engram.pitfalls) {
    lines.push(`  ✗ ${p.wrong}`);
    lines.push(`    → ${p.why}`);
  }

  // CONFIDENCE + TAGS
  const meta: string[] = [];
  meta.push(`confidence: ${engram.meta.confidence}`);
  if (engram.meta.tags?.length) {
    meta.push(`tags: ${engram.meta.tags.join(', ')}`);
  }
  lines.push(meta.join(' | '));

  return lines.join('\n');
}
