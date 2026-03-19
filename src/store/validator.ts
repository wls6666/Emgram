import { EngramSchema, type Engram } from '../shared/types.js';
import { MAX_SELF_REPORTED_CONFIDENCE } from '../shared/constants.js';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validate an Engram against RFC-001 §7 rules.
 */
export function validateEngram(input: unknown): ValidationResult {
  const errors: string[] = [];

  // Structural validation via Zod
  const parsed = EngramSchema.safeParse(input);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    };
  }

  const engram = parsed.data;

  // Rule 1: trigger.signals must have at least 1 entry
  if (engram.trigger.signals.length < 1) {
    errors.push('trigger.signals must have at least 1 signal');
  }

  // Rule 2: trigger.stack must have at least 1 entry
  if (Object.keys(engram.trigger.stack).length < 1) {
    errors.push('trigger.stack must have at least 1 stack entry');
  }

  // Rule 3: Level-specific solution validation
  if (engram.level === 0) {
    if (engram.solution.steps.length < 1) {
      errors.push('L0 Patch must have at least 1 solution step');
    }
  } else if (engram.level === 1) {
    if (engram.solution.decision_tree.length < 1) {
      errors.push('L1 Pattern must have at least 1 decision tree entry');
    }
  } else if (engram.level === 2) {
    if (!engram.solution.heuristic || engram.solution.heuristic.trim().length === 0) {
      errors.push('L2 Principle must have a non-empty heuristic');
    }
  }

  // Rule 7: At least one pitfall (enforced by Zod .min(1) but double-check)
  if (engram.pitfalls.length < 1) {
    errors.push('Every Engram must have at least 1 pitfall');
  }

  // Rule: Confidence cap
  if (engram.meta.confidence > MAX_SELF_REPORTED_CONFIDENCE) {
    errors.push(`Self-reported confidence cannot exceed ${MAX_SELF_REPORTED_CONFIDENCE}`);
  }

  // Rule: Each pitfall must have both wrong and why
  for (let i = 0; i < engram.pitfalls.length; i++) {
    const p = engram.pitfalls[i];
    if (!p.wrong.trim()) errors.push(`pitfalls[${i}].wrong must not be empty`);
    if (!p.why.trim()) errors.push(`pitfalls[${i}].why must not be empty`);
  }

  return { valid: errors.length === 0, errors };
}

/** Parse and return a validated Engram, or throw. */
export function parseEngram(input: unknown): Engram {
  const result = validateEngram(input);
  if (!result.valid) {
    throw new Error(`Invalid Engram: ${result.errors.join('; ')}`);
  }
  return EngramSchema.parse(input);
}
