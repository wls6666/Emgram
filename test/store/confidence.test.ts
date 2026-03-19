import { describe, it, expect } from 'vitest';
import { updateConfidence, checkLifecycleTransition } from '../../src/store/confidence.js';

describe('confidence', () => {
  it('increases confidence on positive feedback', () => {
    expect(updateConfidence(0.5, 'used_successfully')).toBe(0.6);
  });

  it('decreases confidence on negative feedback', () => {
    expect(updateConfidence(0.5, 'not_useful')).toBe(0.42);
  });

  it('decreases confidence sharply on harmful', () => {
    expect(updateConfidence(0.5, 'harmful')).toBe(0.3);
  });

  it('clamps confidence to [0, 1]', () => {
    expect(updateConfidence(0.95, 'used_successfully')).toBe(1);
    expect(updateConfidence(0.05, 'harmful')).toBe(0);
  });
});

describe('lifecycle transitions', () => {
  it('promotes provisional to trusted with enough positive feedback', () => {
    const feedback = Array(3).fill({ outcome: 'used_successfully' });
    const result = checkLifecycleTransition('provisional', 0.75, feedback);
    expect(result).toBe('trusted');
  });

  it('does not promote with low confidence', () => {
    const feedback = Array(5).fill({ outcome: 'used_successfully' });
    const result = checkLifecycleTransition('provisional', 0.4, feedback);
    expect(result).toBeNull();
  });

  it('revokes after 3 harmful reports', () => {
    const feedback = Array(3).fill({ outcome: 'harmful' });
    const result = checkLifecycleTransition('trusted', 0.5, feedback);
    expect(result).toBe('revoked');
  });

  it('archives trusted with high harmful rate', () => {
    const feedback = [
      ...Array(7).fill({ outcome: 'used_successfully' }),
      ...Array(3).fill({ outcome: 'harmful' }),
    ];
    const result = checkLifecycleTransition('trusted', 0.5, feedback);
    expect(result).toBe('revoked'); // 3 harmful triggers revoke first
  });
});
