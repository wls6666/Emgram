import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { randomUUID } from 'node:crypto';
import { SearchRequestSchema, FeedbackRequestSchema, PublishRequestSchema } from '../shared/types.js';
import { DEFAULT_PORT, DEFAULT_CONFIDENCE } from '../shared/constants.js';
import { getDb, insertEngram, getEngramById, engramExists, insertFeedback, getFeedbackForEngram, insertQuery, updateEngramConfidence, updateEngramLifecycle, getAllEngrams, listEngrams } from './db.js';
import { computeEngramId } from './hasher.js';
import { validateEngram } from './validator.js';
import { embed, embeddingToBuffer } from './embedder.js';
import { renderEngram } from './renderer.js';
import { analyzeEngram } from './static-analysis.js';
import { updateConfidence, checkLifecycleTransition } from './confidence.js';
import { signalIndex } from './pipeline/signal-index.js';
import { stackFilter } from './pipeline/stack-filter.js';
import { intentReranker } from './pipeline/intent-reranker.js';
import type { LifecycleState } from '../shared/types.js';

const app = new Hono();

// Health check
app.get('/health', (c) => c.json({ status: 'ok' }));

// --- POST /v1/engrams/search (RFC-002 §5.1) ---
app.post('/v1/engrams/search', async (c) => {
  const body = await c.req.json();
  const parsed = SearchRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid request', details: parsed.error.issues }, 400);
  }

  const { intent, signals, stack, level_preference, limit, render_format } = parsed.data;
  const start = Date.now();

  // Stage 1: Signal Index
  let candidates = await signalIndex(signals, intent);

  // Filter by level preference
  candidates = candidates.filter(({ engram }) =>
    level_preference.includes(engram.level)
  );

  // Stage 2: Stack Filter
  const filtered = stackFilter(candidates, stack);

  // Stage 3: Intent Reranker
  const results = await intentReranker(filtered, intent, signals, limit);

  const queryId = randomUUID();
  const pipelineMs = Date.now() - start;

  const responseResults = results.map(({ engram, score }) => {
    const content = JSON.parse(engram.content);
    return {
      engram_id: engram.id,
      score: Math.round(score * 10000) / 10000,
      level: engram.level,
      lifecycle: engram.lifecycle as LifecycleState,
      confidence: engram.confidence,
      rendered: render_format === 'agent'
        ? (engram.rendered || renderEngram(content))
        : undefined,
      content: render_format === 'json' ? content : undefined,
    };
  });

  // Log query for feedback linkage
  await getDb();
  insertQuery(queryId, JSON.stringify(parsed.data), JSON.stringify(responseResults));

  return c.json({
    query_id: queryId,
    results: responseResults,
    total_candidates: candidates.length,
    pipeline_ms: pipelineMs,
  });
});

// --- POST /v1/engrams/publish (RFC-002 §5.3) ---
app.post('/v1/engrams/publish', async (c) => {
  const body = await c.req.json();
  const parsed = PublishRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid request', details: parsed.error.issues }, 400);
  }

  const { engram } = parsed.data;

  // Validate against RFC-001 §7
  const validation = validateEngram(engram);
  if (!validation.valid) {
    return c.json({ error: 'Validation failed', details: validation.errors }, 400);
  }

  // Compute content-addressed ID
  const engramId = computeEngramId(engram);

  // Check duplicate
  await getDb();
  if (engramExists(engramId)) {
    return c.json({
      engram_id: engramId,
      status: 'duplicate',
      lifecycle: 'provisional' as LifecycleState,
    });
  }

  // Static analysis (RFC-003 §5.1)
  const contentStr = JSON.stringify(engram);
  const analysis = analyzeEngram(contentStr);

  const lifecycle: LifecycleState = analysis.safe ? 'provisional' : 'quarantine';
  const confidence = Math.min(engram.meta.confidence, DEFAULT_CONFIDENCE);

  // Render agent format
  const rendered = renderEngram(engram);

  // Generate embedding from trigger fields
  const triggerText = [
    engram.trigger.intent,
    ...engram.trigger.signals,
  ].join(' ');
  const embeddingVec = await embed(triggerText);

  // Build FTS fields
  const ftsIntent = engram.trigger.intent;
  const ftsSignals = engram.trigger.signals.join(' ');
  const ftsStack = Object.entries(engram.trigger.stack).map(([k, v]) => `${k} ${v}`).join(' ');
  const ftsTags = engram.meta.tags?.join(' ') || '';

  insertEngram(
    engramId,
    engram.level,
    contentStr,
    rendered,
    lifecycle,
    confidence,
    embeddingToBuffer(embeddingVec),
    ftsIntent,
    ftsSignals,
    ftsStack,
    ftsTags,
  );

  return c.json({
    engram_id: engramId,
    status: analysis.safe ? 'accepted' : 'quarantined',
    lifecycle,
    warnings: analysis.warnings.length > 0 ? analysis.warnings : undefined,
  }, 201);
});

// --- POST /v1/engrams/feedback (RFC-002 §5.2) ---
app.post('/v1/engrams/feedback', async (c) => {
  const body = await c.req.json();
  const parsed = FeedbackRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid request', details: parsed.error.issues }, 400);
  }

  const { query_id, engram_id, outcome, agent_id, notes } = parsed.data;

  await getDb();
  const engram = getEngramById(engram_id);
  if (!engram) {
    return c.json({ error: `Engram not found: ${engram_id}` }, 404);
  }

  // Store feedback
  insertFeedback(query_id || null, engram_id, outcome, agent_id || null, notes || null);

  // Update confidence via Bayesian model
  const newConfidence = updateConfidence(engram.confidence, outcome);
  updateEngramConfidence(engram_id, newConfidence);

  // Check lifecycle transition
  const feedbackHistory = getFeedbackForEngram(engram_id);
  const newLifecycle = checkLifecycleTransition(
    engram.lifecycle as LifecycleState,
    newConfidence,
    feedbackHistory,
  );

  if (newLifecycle) {
    updateEngramLifecycle(engram_id, newLifecycle);
  }

  return c.json({
    status: 'recorded' as const,
    new_confidence: Math.round(newConfidence * 10000) / 10000,
    lifecycle_changed: newLifecycle !== null,
    new_lifecycle: newLifecycle || undefined,
  });
});

// --- GET /v1/engrams (list) ---
app.get('/v1/engrams', async (c) => {
  const lifecycle = c.req.query('lifecycle');
  const limit = parseInt(c.req.query('limit') || '20', 10);
  await getDb();
  const engrams = listEngrams(lifecycle, limit);
  return c.json({ engrams, total: engrams.length });
});

// --- GET /v1/engrams/:id ---
app.get('/v1/engrams/:id', async (c) => {
  const id = c.req.param('id');
  await getDb();
  const engram = getEngramById(id);
  if (!engram) {
    return c.json({ error: `Engram not found: ${id}` }, 404);
  }
  return c.json({
    ...engram,
    content: JSON.parse(engram.content),
    embedding: undefined,
  });
});

// --- Start server ---
const port = parseInt(process.env.ENGRAM_PORT || String(DEFAULT_PORT), 10);

export async function startServer(p?: number) {
  const db = await getDb(process.env.ENGRAM_DB_PATH);
  const listenPort = p || port;
  console.log(`Engram Store listening on http://localhost:${listenPort}`);
  serve({ fetch: app.fetch, port: listenPort });
}

// Auto-start when run directly
const isDirectRun = process.argv[1]?.includes('server');
if (isDirectRun) {
  startServer();
}

export { app };
