import { describe, it, expect } from 'vitest';
import { validateEngram } from '../../src/store/validator.js';

describe('validator', () => {
  const validEngram = {
    level: 0,
    trigger: {
      intent: 'Test intent',
      signals: ['signal1'],
      stack: { node: '>=20' },
    },
    solution: {
      steps: [{ action: 'run_cmd', target: 'echo hello' }],
    },
    pitfalls: [{ wrong: 'Bad approach', why: 'It fails' }],
    meta: {
      confidence: 0.5,
      created: '2026-01-01',
      contributor: 'test',
    },
  };

  it('accepts a valid L0 Engram', () => {
    const result = validateEngram(validEngram);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('rejects missing pitfalls', () => {
    const result = validateEngram({ ...validEngram, pitfalls: [] });
    expect(result.valid).toBe(false);
  });

  it('rejects confidence above 0.95', () => {
    const result = validateEngram({
      ...validEngram,
      meta: { ...validEngram.meta, confidence: 0.99 },
    });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('confidence'))).toBe(true);
  });

  it('rejects empty signals', () => {
    const result = validateEngram({
      ...validEngram,
      trigger: { ...validEngram.trigger, signals: [] },
    });
    expect(result.valid).toBe(false);
  });

  it('rejects empty stack', () => {
    const result = validateEngram({
      ...validEngram,
      trigger: { ...validEngram.trigger, stack: {} },
    });
    expect(result.valid).toBe(false);
  });

  it('accepts a valid L2 Principle', () => {
    const result = validateEngram({
      level: 2,
      trigger: {
        intent: 'Architecture decision',
        signals: ['complexity'],
        stack: { any: '>=1' },
      },
      solution: {
        heuristic: 'Keep it simple',
        rationale: 'Complexity kills projects',
      },
      pitfalls: [{ wrong: 'Over-engineering', why: 'Wastes time' }],
      meta: { confidence: 0.8, created: '2026-01-01', contributor: 'test' },
    });
    expect(result.valid).toBe(true);
  });
});
