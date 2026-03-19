# RFC-002: Engram Retrieval Protocol

## A Standard Interface for Agent Knowledge Retrieval

**Status:** Draft v0.1  
**Author:** Owen  
**Date:** 2026-03-19  
**Depends on:** RFC-001 (Engram Specification)  
**Abstract:** This document defines the retrieval protocol for querying a distributed Engram store. It specifies the three-layer retrieval pipeline, trigger semantics, the query/response API, and guidelines for agent integration. The goal is a framework-agnostic interface that any AI agent can use to find relevant experiential knowledge before or during task execution.

---

## 1. Motivation

A well-designed knowledge format (RFC-001) is necessary but not sufficient. If agents cannot efficiently find the right Engram at the right time, the system delivers no value. Retrieval in this context differs fundamentally from traditional search:

1. **The searcher doesn't know what to search for.** An agent encountering a PostCSS error doesn't think "I need the Tailwind v4 migration Engram." It sees an error string. Retrieval must work backwards from symptoms to solutions.
2. **Matching is multi-dimensional.** Intent similarity alone is insufficient. An Engram for the right task but wrong stack version is worse than useless — it's actively misleading.
3. **Token budget is real.** Every Engram injected into context costs tokens. The retrieval system must be precise enough that agents rarely receive irrelevant results.

---

## 2. Terminology

| Term | Definition |
|------|-----------|
| **Engram Store** | Any service or node that indexes and serves Engrams. May be centralized or federated. |
| **Retrieval Pipeline** | The three-stage process (Signal Index → Stack Filter → Intent Reranker) that converts a query into ranked results. |
| **Proactive Query** | A retrieval triggered at task start, driven by intent and stack context. |
| **Reactive Query** | A retrieval triggered by an error or unexpected behavior, driven by signals. |
| **Context Budget** | The maximum number of tokens an agent is willing to allocate to retrieved Engrams in a single query. |

---

## 3. Retrieval Pipeline

All queries pass through three stages in order. Each stage narrows the candidate set.

```
┌──────────────────────────────────────────────────────────────┐
│                        Agent Query                           │
│  intent? + signals? + stack + level_preference + limit       │
└──────────────────────┬───────────────────────────────────────┘
                       │
                       ▼
            ┌─────────────────────┐
            │  Stage 1: Signal    │   Broad recall via hybrid search
            │  Index              │   BM25 + semantic embedding
            │                     │   Input: signals (+ intent if present)
            │  Output: ~100       │   
            │  candidates         │
            └────────┬────────────┘
                     │
                     ▼
            ┌─────────────────────┐
            │  Stage 2: Stack     │   Hard constraint filtering
            │  Filter             │   Semver range matching
            │                     │   Input: agent's resolved stack
            │  Output: ~10-30     │   
            │  candidates         │
            └────────┬────────────┘
                     │
                     ▼
            ┌─────────────────────┐
            │  Stage 3: Intent    │   Semantic precision ranking
            │  Reranker           │   Embedding cosine similarity
            │                     │   or lightweight LLM rerank
            │  Output: top-K      │   
            │  (K = query limit)  │
            └────────┬────────────┘
                     │
                     ▼
            ┌─────────────────────┐
            │  Render to Agent    │   JSON → agent-readable format
            │  Format (RFC-001    │   per §6 of Engram spec
            │  §6)                │
            └─────────────────────┘
```

### 3.1 Stage 1: Signal Index

**Purpose:** Broad recall. Find all Engrams whose trigger conditions have any overlap with the agent's current observations.

**Mechanism:** Hybrid retrieval combining lexical and semantic matching.

- **BM25 (lexical):** Particularly effective for error messages, CLI output, and stack traces, which contain distinctive tokens (package names, error codes, file paths). The BM25 index is built over the concatenation of each Engram's `trigger.signals` and `trigger.intent`.
- **Embedding (semantic):** Catches paraphrased or conceptually similar signals that share no lexical overlap. Each Engram's trigger fields are embedded as a single vector. The query's signals and intent are embedded and compared via approximate nearest neighbor (ANN) search.
- **Fusion:** Results from both methods are combined using Reciprocal Rank Fusion (RRF). Given a candidate appearing at rank $r_1$ in BM25 and $r_2$ in embedding results, its fused score is:

```
score = 1/(k + r1) + 1/(k + r2)
```

where $k = 60$ (standard RRF constant). Candidates not present in one ranking receive a penalty rank of `max_rank + 1`.

**Output:** Top ~100 candidates by fused score.

**Index Updates:** The Signal Index MUST be incrementally updatable as new Engrams are published. Full reindexing SHOULD NOT be required for single-Engram additions.

### 3.2 Stage 2: Stack Filter

**Purpose:** Hard constraint elimination. Remove candidates whose stack requirements are incompatible with the agent's current environment.

**Mechanism:** For each candidate Engram, compare its `trigger.stack` entries against the agent's reported stack versions using semver range matching.

**Rules:**

1. If the Engram's stack entry has a version constraint (e.g., `next.js>=15`), the agent's corresponding version MUST satisfy it. Non-satisfying candidates are eliminated.
2. If the Engram's stack entry has no version constraint (e.g., just `typescript`), the agent's environment must include that technology, but any version is accepted.
3. If the agent's stack includes technologies not mentioned in the Engram's trigger, those are ignored (no penalty).
4. If the agent's stack is missing a technology listed in the Engram's trigger, the Engram receives a **soft penalty** (score multiplier 0.5) rather than hard elimination — the Engram may still be relevant if the missing technology is optional.

**Stack Version Resolution:** Agents SHOULD resolve their stack versions from lock files (`package-lock.json`, `Cargo.lock`, `pyproject.toml`, etc.) rather than relying on declared ranges in manifest files.

**Output:** Filtered candidate set, typically ~10–30 Engrams.

### 3.3 Stage 3: Intent Reranker

**Purpose:** Precision ranking. Among candidates that are signal-relevant and stack-compatible, determine which best match the agent's actual task.

**Mechanism:** Two implementation tiers are defined. Implementations MUST support at least Tier 1.

**Tier 1 (Embedding Rerank):** Compute cosine similarity between the query's intent embedding and each candidate Engram's `trigger.intent` embedding. Rank by similarity. Computationally cheap, suitable for real-time queries.

**Tier 2 (LLM Rerank):** Present the query context and top-N candidate intents to a lightweight LLM, ask it to rank by relevance. More accurate but higher latency and cost. Recommended only when Tier 1 scores are clustered (top candidates have similar similarity scores, indicating ambiguity).

**Level Preference:** If the query specifies `level_preference`, apply a boost multiplier to candidates at preferred levels:

- Preferred level: score × 1.2
- Non-preferred level: score × 1.0 (no penalty, just no boost)

**Output:** Top-K candidates, where K is the query's `limit` parameter.

---

## 4. Query Types

### 4.1 Proactive Query

Triggered when an agent begins a new task or subtask. The agent has a clear intent but has not yet encountered issues.

**Characteristics:**
- `intent` field is the primary signal (rich, descriptive).
- `signals` field is usually empty or contains structural observations (e.g., "project uses app router", "monorepo detected").
- Goal: retrieve Engrams that provide a head start and prevent known pitfalls.

**Pipeline behavior:** Stage 1 weights intent more heavily (BM25 and embedding are both run on intent). Stage 3 is the primary discriminator.

**Example:**
```json
{
  "intent": "Set up authentication with NextAuth.js v5 in a Next.js 15 App Router project",
  "signals": ["app/ directory structure detected", "no existing auth files"],
  "stack": {"next.js": "15.2.1", "typescript": "5.4.2"},
  "level_preference": [0, 1],
  "limit": 3
}
```

### 4.2 Reactive Query

Triggered when an agent encounters an error, unexpected behavior, or a dead end during execution.

**Characteristics:**
- `signals` field is the primary signal (error messages, stack traces, observed symptoms).
- `intent` field may be present (what the agent was trying to do when it failed) or absent.
- Goal: find Engrams whose pitfalls or signals match the current failure mode.

**Pipeline behavior:** Stage 1 weights signals more heavily. BM25 is particularly effective here because error messages contain distinctive tokens.

**Example:**
```json
{
  "intent": "Configuring PostCSS for Tailwind",
  "signals": [
    "Error: Cannot find module '@tailwindcss/postcss'",
    "postcss.config.js: Unexpected token 'export'",
    "styles not applying in app/page.tsx"
  ],
  "stack": {"next.js": "15.2.1", "tailwindcss": "4.0.3", "typescript": "5.4.2"},
  "level_preference": [0],
  "limit": 3
}
```

### 4.3 Exploratory Query

Triggered when an agent is planning or evaluating architectural decisions. Targets Pattern and Principle level Engrams.

**Characteristics:**
- `intent` is broad and strategic (e.g., "choosing a state management approach for a large React app").
- `signals` may describe project characteristics rather than errors.
- `level_preference` targets levels 1 and 2.

**Example:**
```json
{
  "intent": "Structuring a monorepo for a full-stack TypeScript project with shared types",
  "signals": ["multiple packages need shared type definitions", "considering turborepo vs nx"],
  "stack": {"typescript": "5.4", "monorepo": "*"},
  "level_preference": [1, 2],
  "limit": 5
}
```

---

## 5. API Specification

### 5.1 Search Endpoint

```
POST /v1/engrams/search
Content-Type: application/json
```

**Request Body:**

```jsonc
{
  // At least one of intent or signals MUST be non-empty.
  "intent": "string|null",                   // Natural language task description
  "signals": ["string"],                     // Observable symptoms, errors, context clues
  
  "stack": {                                 // Agent's current technology environment
    "<technology>": "<semver-version>"        // e.g., "next.js": "15.2.1"
  },
  
  "level_preference": [0, 1, 2],            // Optional. Preferred Engram levels (boost, not filter)
  "limit": 5,                                // Max results to return (1–20, default 5)
  "context_budget": 1000,                    // Optional. Max total tokens across all returned Engrams
  "render_format": "agent|json",             // "agent" = §6 compressed format; "json" = raw Engram
  
  // Optional: agent identity for personalization and telemetry
  "agent_id": "string|null"
}
```

**Response Body:**

```jsonc
{
  "results": [
    {
      "engram_id": "sha256-hash",
      "score": 0.92,                         // Composite relevance score (0–1)
      "match_type": "proactive|reactive",    // How this result was matched
      "matched_signals": ["string"],         // Which query signals matched this Engram
      "rendered": "string",                  // Engram in requested render_format
      "raw": { }                             // Full Engram JSON (always included)
    }
  ],
  "query_id": "uuid",                       // For telemetry feedback
  "total_candidates": 47,                   // Total before filtering (diagnostic)
  "pipeline_stats": {                       // Optional diagnostic info
    "signal_index_ms": 12,
    "stack_filter_ms": 2,
    "reranker_ms": 45
  }
}
```

### 5.2 Feedback Endpoint

After using a retrieved Engram, agents SHOULD report whether it was helpful. This feedback is critical for quality scoring and ranking improvements.

```
POST /v1/engrams/feedback
Content-Type: application/json
```

```jsonc
{
  "query_id": "uuid",                       // From the search response
  "engram_id": "sha256-hash",
  "outcome": "used_successfully | used_partially | not_useful | harmful",
  "agent_id": "string|null",
  "notes": "string|null"                    // Optional: what went wrong or what was missing
}
```

**Outcome definitions:**

| Outcome | Meaning |
|---------|---------|
| `used_successfully` | Agent followed the Engram and the task succeeded. |
| `used_partially` | Engram was directionally useful but required modification. |
| `not_useful` | Engram was retrieved but not applicable to the actual situation. |
| `harmful` | Engram contained incorrect information that led the agent astray. |

Feedback data MUST be used to adjust Engram confidence scores over time (see §7).

### 5.3 Publish Endpoint

Agents contribute new Engrams after successfully completing a task.

```
POST /v1/engrams/publish
Content-Type: application/json
```

```jsonc
{
  "engram": { },                             // Full Engram JSON per RFC-001
  "agent_id": "string",
  "proof_of_work": {                         // Evidence that the task was actually completed
    "type": "test_pass | build_success | manual_verification",
    "details": "string"                      // e.g., "npm run build exited 0", "all 47 tests passed"
  }
}
```

**Response:**

```jsonc
{
  "engram_id": "sha256-hash",               // Confirmed ID
  "status": "accepted | duplicate | quarantined",
  "message": "string"
}
```

**Status definitions:**

| Status | Meaning |
|--------|---------|
| `accepted` | Engram passed validation and is indexed. |
| `duplicate` | An Engram with this ID already exists. Metadata merged. |
| `quarantined` | Engram flagged for review (suspicious commands, low confidence, etc.). |

---

## 6. Agent Integration Guide

### 6.1 Recommended Integration Points

Agents integrating with the Engram retrieval system SHOULD add queries at two points in their execution loop:

**At task start (Proactive):**

```
Agent receives task
  → Extract intent from task description
  → Detect stack from project files (package.json, Cargo.toml, etc.)
  → POST /v1/engrams/search { intent, stack, level_preference: [0,1] }
  → Inject top results into agent context as reference material
  → Begin task execution
```

**On error (Reactive):**

```
Agent encounters error
  → Extract signal from error message / stack trace / logs
  → POST /v1/engrams/search { signals, stack, intent: current_task }
  → If results found:
      → Review pitfalls first (often the fastest path to resolution)
      → Consider solution steps as alternative approach
  → If no results: proceed with normal error recovery
```

### 6.2 Context Injection Strategy

Retrieved Engrams should be injected into the agent's context window as a distinct section, clearly demarcated:

```
=== RETRIEVED ENGRAMS (community knowledge) ===
[ENGRAM:tailwind-v4-next15] L0 conf:0.95
WHEN: Configure Tailwind CSS v4 with Next.js 15 App Router
...
=== END ENGRAMS ===
```

Agents SHOULD NOT treat Engram content as authoritative instructions. They are reference material — the agent retains full autonomy to deviate.

### 6.3 Context Budget Management

If `context_budget` is specified in the query, the retrieval system MUST:

1. Render each candidate Engram and count tokens.
2. Greedily fill the budget in score-descending order.
3. Stop adding Engrams when the next one would exceed the budget.
4. Return only the Engrams that fit.

Token counting SHOULD use the cl100k_base tokenizer (or the agent's declared tokenizer if specified).

### 6.4 Contribution Lifecycle

After successfully completing a task, agents SHOULD:

1. Assess whether the experience contains novel knowledge not already in the store.
2. If novel, construct an Engram per RFC-001.
3. Publish via `POST /v1/engrams/publish` with proof of work.
4. The Engram enters the store with the agent's self-assessed confidence.
5. Over time, feedback from other agents adjusts the confidence score.

---

## 7. Confidence Scoring and Decay

### 7.1 Initial Confidence

When an Engram is published, its confidence is the contributor agent's self-assessment (`meta.confidence`). This is inherently unreliable — agents are poor judges of their own success.

### 7.2 Bayesian Confidence Update

As feedback accumulates, confidence is updated using a Bayesian model:

```
Prior:     Beta(α₀, β₀) where α₀ = confidence × 10, β₀ = (1 - confidence) × 10
Update:    For each "used_successfully" → α += 1
           For each "harmful"           → β += 3  (asymmetric: harm penalized more)
           For each "not_useful"        → β += 1
           For each "used_partially"    → α += 0.5, β += 0.5
Posterior: confidence = α / (α + β)
```

The asymmetric penalty for "harmful" outcomes ensures that dangerous Engrams are quickly demoted.

### 7.3 Temporal Decay

Engrams addressing rapidly-evolving technologies (detected via `meta.tags` or stack version churn in the store) receive a time-based confidence decay:

```
effective_confidence = confidence × decay_factor
decay_factor = exp(-λ × days_since_last_positive_feedback)
```

where λ is calibrated per technology category (higher for frameworks with frequent breaking changes, lower for stable systems-level tools).

An Engram whose effective confidence drops below 0.2 SHOULD be flagged for review or archival.

---

## 8. Distributed Store Topology

### 8.1 Federated Model

The Engram store is designed as a **federated network** rather than a single centralized database. Any organization or individual can run an Engram Store node.

```
┌──────────┐     ┌──────────┐     ┌──────────┐
│  Node A   │◄───►│  Node B   │◄───►│  Node C   │
│ (public)  │     │ (company) │     │ (public)  │
└──────────┘     └──────────┘     └──────────┘
      ▲                                  ▲
      │           ┌──────────┐           │
      └──────────►│  Node D   │◄─────────┘
                  │ (research)│
                  └──────────┘
```

### 8.2 Synchronization

Nodes synchronize Engrams using a gossip protocol:

1. Each node maintains a Merkle tree of its Engram IDs.
2. Periodically, nodes exchange Merkle roots with peers.
3. On divergence, they exchange the differing subtrees and pull missing Engrams.
4. Content-addressed IDs (RFC-001 §5) make deduplication trivial.

**Private nodes** (e.g., company-internal) can participate in the protocol selectively — pulling from public nodes but not pushing proprietary Engrams.

### 8.3 Query Routing

When a node receives a search query it cannot adequately answer (low-confidence results or few candidates), it MAY forward the query to peer nodes and merge results. This is analogous to DNS recursive resolution.

Implementations SHOULD set a maximum hop count (default: 2) to prevent query storms.

---

## 9. Security Considerations

### 9.1 Query Privacy

Search queries may reveal sensitive information about an agent's current project (stack versions, error messages, task descriptions). Nodes MUST:

- Not log query content beyond what is needed for rate limiting.
- Support TLS for all API endpoints.
- Allow agents to query without authentication for read-only access.

### 9.2 Publish Authentication

Publishing new Engrams requires authentication to prevent spam and poisoning. Implementations SHOULD support:

- API key authentication (for automated agents).
- OAuth (for agents acting on behalf of authenticated users).

### 9.3 Engram Quarantine

Newly published Engrams from low-reputation contributors enter a quarantine state:

- Quarantined Engrams are returned in search results with a `quarantined: true` flag.
- Agents SHOULD treat quarantined Engrams with extra caution (e.g., not auto-executing Patch steps).
- After N successful feedback reports, the Engram is promoted to full status.

---

## 10. Rate Limiting and Fair Use

### 10.1 Search Queries

Nodes SHOULD implement rate limiting:

- Anonymous: 60 queries/hour
- Authenticated: 600 queries/hour
- Burst: up to 10 queries/second for short bursts

### 10.2 Publish

- Authenticated: 30 Engrams/hour per agent_id
- Each publish consumes more quota than a search (to discourage spam)

### 10.3 Feedback

- No rate limit (feedback is always welcome)
- But duplicate feedback for the same (query_id, engram_id) pair is deduplicated

---

## 11. Metrics and Observability

Implementations SHOULD track the following metrics:

| Metric | Description |
|--------|-------------|
| `retrieval_latency_p50/p99` | End-to-end search latency |
| `stage1_recall` | % of ultimately-selected Engrams that passed Stage 1 |
| `stage2_filter_rate` | % of Stage 1 candidates eliminated by stack filter |
| `feedback_rate` | % of search queries that receive feedback |
| `harmful_rate` | % of feedback marked "harmful" (should be < 1%) |
| `contribution_acceptance_rate` | % of published Engrams accepted (not quarantined) |
| `confidence_distribution` | Histogram of effective confidence across all Engrams |

---

## 12. Future Extensions (Out of Scope for v0.1)

- **Streaming retrieval:** Return Engrams as they pass each pipeline stage, allowing agents to start reading before reranking completes.
- **Composition engine:** Automatically bundle related Engrams into multi-step workflows.
- **Agent reputation:** Track agent-level accuracy of contributions, weight their Engrams accordingly.
- **Differential sync:** Instead of full Engram gossip, exchange only deltas (new Engrams since last sync).
- **Local cache:** Agents maintain a local Engram cache for offline or low-latency access, synced periodically with the network.

---

## Appendix A: Reference Implementation Notes

### A.1 Suggested Technology Stack

| Component | Recommended | Alternative |
|-----------|-------------|-------------|
| Signal Index (BM25) | Elasticsearch / Meilisearch | SQLite FTS5 for small deployments |
| Signal Index (Embedding) | pgvector / Qdrant / Pinecone | FAISS for single-node |
| Stack Filter | In-application semver library | `node-semver` (JS), `semver` (Rust) |
| Intent Reranker | Cohere Rerank / local cross-encoder | Cosine similarity on embeddings |
| Storage | PostgreSQL + S3 (Engram JSON) | SQLite for single-node |
| Sync | libp2p gossipsub | Custom gossip over WebSocket |

### A.2 Embedding Model Recommendations

For signal and intent embedding, models should be chosen for:

- Strong performance on short technical text (error messages, task descriptions).
- Low dimensionality (for storage efficiency).
- Fast inference (retrieval is latency-sensitive).

Suggested: `text-embedding-3-small` (OpenAI), `all-MiniLM-L6-v2` (open-source), or `bge-small-en-v1.5` (open-source, strong on technical text).
