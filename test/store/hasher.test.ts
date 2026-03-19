import { describe, it, expect } from 'vitest';
import { computeEngramId } from '../../src/store/hasher.js';
import type { Engram } from '../../src/shared/types.js';

describe('hasher', () => {
  it('produces deterministic content-addressed IDs', () => {
    const engram: Engram = {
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

    const id1 = computeEngramId(engram);
    const id2 = computeEngramId(engram);
    expect(id1).toBe(id2);
    expect(id1).toMatch(/^[a-f0-9]{64}$/);
  });

  it('produces different IDs for different content', () => {
    const base: Engram = {
      level: 0,
      trigger: { intent: 'A', signals: ['s'], stack: { x: '1' } },
      solution: { steps: [{ action: 'run_cmd', target: 't' }] },
      pitfalls: [{ wrong: 'w', why: 'y' }],
      meta: { confidence: 0.5, created: '2026-01-01', contributor: 'test' },
    };

    const modified: Engram = {
      ...base,
      trigger: { ...base.trigger, intent: 'B' },
    };

    expect(computeEngramId(base)).not.toBe(computeEngramId(modified));
  });

  it('ignores meta and relations for ID computation', () => {
    const e1: Engram = {
      level: 0,
      trigger: { intent: 'X', signals: ['s'], stack: { a: '1' } },
      solution: { steps: [{ action: 'run_cmd', target: 't' }] },
      pitfalls: [{ wrong: 'w', why: 'y' }],
      meta: { confidence: 0.5, created: '2026-01-01', contributor: 'alice' },
    };

    const e2: Engram = {
      ...e1,
      meta: { confidence: 0.9, created: '2026-12-31', contributor: 'bob', tags: ['x'] },
    };

    expect(computeEngramId(e1)).toBe(computeEngramId(e2));
  });
});
