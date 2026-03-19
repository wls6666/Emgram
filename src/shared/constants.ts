// Thresholds and defaults for the Engram system

// Server
export const DEFAULT_PORT = 3333;
export const DEFAULT_DB_PATH = './engram.db';
export const DEFAULT_MODEL = 'Xenova/all-MiniLM-L6-v2';

// Retrieval pipeline
export const RRF_K = 60; // Reciprocal Rank Fusion constant (RFC-002 §3.1)
export const DEFAULT_SEARCH_LIMIT = 5;
export const STAGE1_CANDIDATE_LIMIT = 100;

// Confidence
export const DEFAULT_CONFIDENCE = 0.5;
export const MAX_SELF_REPORTED_CONFIDENCE = 0.95;

// Bayesian update weights (RFC-002 §7.2)
export const FEEDBACK_WEIGHTS = {
  used_successfully: 0.1,
  used_partially: 0.03,
  not_useful: -0.08,
  harmful: -0.2,
} as const;

// Lifecycle transition thresholds (RFC-003 §4.2)
export const LIFECYCLE_THRESHOLDS = {
  provisional_to_trusted: { min_feedback: 3, min_confidence: 0.7 },
  trusted_to_archived: { min_feedback: 10, harmful_rate: 0.3 },
  any_to_revoked: { harmful_count: 3 },
} as const;

// Embedding dimensions for all-MiniLM-L6-v2
export const EMBEDDING_DIM = 384;
