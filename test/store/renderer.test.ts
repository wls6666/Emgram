import { describe, it, expect } from 'vitest';
import { renderEngram } from '../../src/store/renderer.js';
import type { Engram } from '../../src/shared/types.js';

describe('renderer', () => {
  it('renders L0 Patch correctly', () => {
    const engram: Engram = {
      level: 0,
      trigger: {
        intent: 'Install package X',
        signals: ['error: module not found'],
        stack: { node: '>=20' },
      },
      solution: {
        steps: [
          { action: 'install', target: 'package-x', note: 'Use npm' },
          { action: 'run_cmd', target: 'npx package-x init' },
        ],
      },
      pitfalls: [{ wrong: 'Using yarn', why: 'Incompatible lockfile' }],
      meta: { confidence: 0.7, created: '2026-01-01', contributor: 'test', tags: ['node'] },
    };

    const rendered = renderEngram(engram);
    expect(rendered).toContain('[Patch (L0)]');
    expect(rendered).toContain('WHEN: Install package X');
    expect(rendered).toContain('SIGNALS:');
    expect(rendered).toContain('SOLUTION:');
    expect(rendered).toContain('[install] package-x');
    expect(rendered).toContain('PITFALLS:');
    expect(rendered).toContain('Using yarn');
    expect(rendered).toContain('confidence: 0.7');
  });

  it('renders L2 Principle correctly', () => {
    const engram: Engram = {
      level: 2,
      trigger: {
        intent: 'Plan architecture',
        signals: ['complexity'],
        stack: { any: '>=1' },
      },
      solution: {
        heuristic: 'Keep it simple',
        rationale: 'Complexity kills',
        exceptions: ['When performance requires it'],
      },
      pitfalls: [{ wrong: 'Over-engineering', why: 'Wastes time' }],
      meta: { confidence: 0.8, created: '2026-01-01', contributor: 'test' },
    };

    const rendered = renderEngram(engram);
    expect(rendered).toContain('[Principle (L2)]');
    expect(rendered).toContain('HEURISTIC: Keep it simple');
    expect(rendered).toContain('RATIONALE: Complexity kills');
    expect(rendered).toContain('EXCEPTIONS:');
  });
});
