import { z } from 'zod';

// --- Engram Levels (RFC-001 §3) ---

export const EngramLevel = {
  Patch: 0,
  Pattern: 1,
  Principle: 2,
} as const;

export type EngramLevel = (typeof EngramLevel)[keyof typeof EngramLevel];

// --- Trigger Schema (RFC-001 §4.1) ---

export const TriggerSchema = z.object({
  intent: z.string().min(1),
  signals: z.array(z.string().min(1)).min(1),
  stack: z.record(z.string(), z.string()),
  context: z.array(z.string()).optional(),
});

// --- Solution Schemas per Level (RFC-001 §4.1) ---

const StepActionSchema = z.enum([
  'install',
  'create_file',
  'modify_file',
  'run_cmd',
  'configure',
  'verify',
]);

const PatchStepSchema = z.object({
  action: StepActionSchema,
  target: z.string(),
  content: z.string().optional(),
  note: z.string().optional(),
});

const PatchSolutionSchema = z.object({
  steps: z.array(PatchStepSchema).min(1),
  verification: z.string().optional(),
});

const BranchSchema: z.ZodType<{
  condition: string;
  action: string;
  steps?: Array<{ action: string; target: string; content?: string; note?: string }>;
}> = z.object({
  condition: z.string(),
  action: z.string(),
  steps: z.array(z.object({
    action: z.string(),
    target: z.string(),
    content: z.string().optional(),
    note: z.string().optional(),
  })).optional(),
});

const PatternSolutionSchema = z.object({
  decision_tree: z.array(z.object({
    when: z.string(),
    branches: z.array(BranchSchema).min(1),
  })).min(1),
  default_branch: z.string().optional(),
});

const PrincipleSolutionSchema = z.object({
  heuristic: z.string().min(1),
  rationale: z.string().min(1),
  exceptions: z.array(z.string()).optional(),
  indicators: z.array(z.string()).optional(),
});

// --- Pitfall Schema (RFC-001 §4.1) ---

export const PitfallSchema = z.object({
  wrong: z.string().min(1),
  why: z.string().min(1),
});

// --- Relations Schema (RFC-001 §4.1) ---

export const RelationsSchema = z.object({
  derived_from: z.string().nullable().optional(),
  related: z.array(z.string()).optional(),
});

// --- Meta Schema (RFC-001 §4.1) ---

export const MetaSchema = z.object({
  confidence: z.number().min(0).max(0.95),
  verified_env: z.object({
    os: z.string(),
    runtime: z.string(),
    package_manager: z.string().optional(),
  }).optional(),
  created: z.string(),
  contributor: z.string(),
  tags: z.array(z.string()).optional(),
});

// --- Full Engram Schema (RFC-001 §4) ---

export const EngramSchema = z.discriminatedUnion('level', [
  z.object({
    level: z.literal(0),
    trigger: TriggerSchema,
    solution: PatchSolutionSchema,
    pitfalls: z.array(PitfallSchema).min(1),
    relations: RelationsSchema.optional(),
    meta: MetaSchema,
  }),
  z.object({
    level: z.literal(1),
    trigger: TriggerSchema,
    solution: PatternSolutionSchema,
    pitfalls: z.array(PitfallSchema).min(1),
    relations: RelationsSchema.optional(),
    meta: MetaSchema,
  }),
  z.object({
    level: z.literal(2),
    trigger: TriggerSchema,
    solution: PrincipleSolutionSchema,
    pitfalls: z.array(PitfallSchema).min(1),
    relations: RelationsSchema.optional(),
    meta: MetaSchema,
  }),
]);

export type Engram = z.infer<typeof EngramSchema>;

// --- Lifecycle States (RFC-003 §4) ---

export const LifecycleState = z.enum([
  'quarantine',
  'provisional',
  'trusted',
  'archived',
  'revoked',
]);

export type LifecycleState = z.infer<typeof LifecycleState>;

// --- Stored Engram (with computed fields) ---

export const StoredEngramSchema = z.object({
  id: z.string(),
  level: z.number(),
  content: z.string(), // JSON string of Engram
  rendered: z.string().nullable(),
  lifecycle: LifecycleState,
  confidence: z.number(),
  embedding: z.instanceof(Buffer).nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type StoredEngram = z.infer<typeof StoredEngramSchema>;

// --- Search Request (RFC-002 §5.1) ---

export const SearchRequestSchema = z.object({
  intent: z.string().optional(),
  signals: z.array(z.string()).default([]),
  stack: z.record(z.string(), z.string()).default({}),
  level_preference: z.array(z.number().min(0).max(2)).default([0, 1, 2]),
  limit: z.number().int().min(1).max(50).default(5),
  render_format: z.enum(['agent', 'json']).default('agent'),
});

export type SearchRequest = z.infer<typeof SearchRequestSchema>;

// --- Search Response ---

export const SearchResultSchema = z.object({
  engram_id: z.string(),
  score: z.number(),
  level: z.number(),
  lifecycle: LifecycleState,
  confidence: z.number(),
  rendered: z.string(),
  content: z.any().optional(),
});

export const SearchResponseSchema = z.object({
  query_id: z.string(),
  results: z.array(SearchResultSchema),
  total_candidates: z.number(),
  pipeline_ms: z.number(),
});

export type SearchResult = z.infer<typeof SearchResultSchema>;
export type SearchResponse = z.infer<typeof SearchResponseSchema>;

// --- Publish Request (RFC-002 §5.3) ---

export const PublishRequestSchema = z.object({
  engram: EngramSchema,
  proof_of_work: z.string().optional(),
});

export type PublishRequest = z.infer<typeof PublishRequestSchema>;

// --- Publish Response ---

export const PublishResponseSchema = z.object({
  engram_id: z.string(),
  status: z.enum(['accepted', 'duplicate', 'quarantined']),
  lifecycle: LifecycleState,
  warnings: z.array(z.string()).optional(),
});

export type PublishResponse = z.infer<typeof PublishResponseSchema>;

// --- Feedback Request (RFC-002 §5.2) ---

export const FeedbackRequestSchema = z.object({
  query_id: z.string().optional(),
  engram_id: z.string(),
  outcome: z.enum(['used_successfully', 'used_partially', 'not_useful', 'harmful']),
  agent_id: z.string().optional(),
  notes: z.string().optional(),
});

export type FeedbackRequest = z.infer<typeof FeedbackRequestSchema>;

// --- Feedback Response ---

export const FeedbackResponseSchema = z.object({
  status: z.literal('recorded'),
  new_confidence: z.number(),
  lifecycle_changed: z.boolean(),
  new_lifecycle: LifecycleState.optional(),
});

export type FeedbackResponse = z.infer<typeof FeedbackResponseSchema>;
