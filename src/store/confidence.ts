import { FEEDBACK_WEIGHTS, LIFECYCLE_THRESHOLDS } from '../shared/constants.js';
import type { LifecycleState } from '../shared/types.js';

/**
 * Bayesian confidence update (RFC-002 §7.2).
 * Adjusts confidence based on feedback outcome, clamped to [0, 1].
 */
export function updateConfidence(
  currentConfidence: number,
  outcome: keyof typeof FEEDBACK_WEIGHTS,
): number {
  const delta = FEEDBACK_WEIGHTS[outcome];
  return Math.max(0, Math.min(1, currentConfidence + delta));
}

/**
 * Check if lifecycle state should transition based on feedback history.
 * Returns new lifecycle state if transition is warranted, null otherwise.
 */
export function checkLifecycleTransition(
  currentLifecycle: LifecycleState,
  confidence: number,
  feedbackHistory: Array<{ outcome: string }>,
): LifecycleState | null {
  const totalFeedback = feedbackHistory.length;
  const harmfulCount = feedbackHistory.filter((f) => f.outcome === 'harmful').length;
  const harmfulRate = totalFeedback > 0 ? harmfulCount / totalFeedback : 0;

  // Any state → revoked: too many harmful reports
  if (harmfulCount >= LIFECYCLE_THRESHOLDS.any_to_revoked.harmful_count) {
    return 'revoked';
  }

  // provisional → trusted: enough positive feedback + high confidence
  if (currentLifecycle === 'provisional') {
    const { min_feedback, min_confidence } = LIFECYCLE_THRESHOLDS.provisional_to_trusted;
    if (totalFeedback >= min_feedback && confidence >= min_confidence) {
      return 'trusted';
    }
  }

  // trusted → archived: many feedbacks but high harmful rate
  if (currentLifecycle === 'trusted') {
    const { min_feedback, harmful_rate } = LIFECYCLE_THRESHOLDS.trusted_to_archived;
    if (totalFeedback >= min_feedback && harmfulRate >= harmful_rate) {
      return 'archived';
    }
  }

  return null;
}
