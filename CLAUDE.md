# CLAUDE.md

## Project: Engram — Collective Memory for AI Agents
全程中文与我交流
An open protocol and reference implementation for building a decentralized collective memory system for AI agents. Agents publish what they learn after solving problems; other agents retrieve that knowledge to skip trial-and-error.

## Architecture

```
Agent ←→ MCP Server ←→ Engram Store (HTTP) ←→ SQLite + Embeddings
                              │
CLI ─────────────────────────┘
```

Three layers: HTTP store (core), CLI (human interface), MCP server (agent interface).

## Specifications

READ THESE BEFORE WRITING ANY CODE. They are the single source of truth.

- `docs/RFC-001-Engram-Specification.md` — Knowledge unit format, schema, validation, content-addressed ID
- `docs/RFC-002-Engram-Retrieval-Protocol.md` — Three-layer retrieval pipeline, API endpoints, distributed topology
- `docs/RFC-003-Trust-Quality-System.md` — Reputation, lifecycle states, anti-poisoning, vouching
- `docs/RFC-004-Agent-Extraction-Protocol.md` — How agents extract and publish Engrams from completed tasks

## Tech Stack

- **Language:** TypeScript (strict mode)
- **Runtime:** Node.js 20+
- **HTTP framework:** Hono
- **Database:** SQLite via better-sqlite3, FTS5 for full-text search
- **Embeddings:** @xenova/transformers (all-MiniLM-L6-v2, local CPU inference)
- **CLI:** Commander.js
- **MCP:** @modelcontextprotocol/sdk
- **Validation:** Zod
- **Semver:** semver (npm package)
- **Build:** tsup
- **Test:** vitest

## File Structure

```
engram/
├── docs/                          # RFC specifications (read-only reference)
├── src/
│   ├── store/                     # Phase 1: HTTP server + core logic
│   │   ├── server.ts              # Hono HTTP server, 3 endpoints
│   │   ├── db.ts                  # SQLite schema, queries, migrations
│   │   ├── embedder.ts            # Local embedding model loading + inference
│   │   ├── pipeline/
│   │   │   ├── signal-index.ts    # Stage 1: BM25 (FTS5) + embedding ANN
│   │   │   ├── stack-filter.ts    # Stage 2: semver constraint matching
│   │   │   └── intent-reranker.ts # Stage 3: cosine similarity ranking
│   │   ├── renderer.ts            # Engram JSON → agent-readable format (RFC-001 §6)
│   │   ├── validator.ts           # RFC-001 §7 validation rules via Zod
│   │   ├── static-analysis.ts     # RFC-003 §5.1 security pattern checks
│   │   ├── confidence.ts          # Bayesian confidence update (RFC-002 §7.2)
│   │   └── hasher.ts              # SHA-256 content-addressed ID (RFC-001 §5.1)
│   ├── cli/                       # Phase 2: CLI tool
│   │   ├── index.ts               # Commander.js entry, `engram` command
│   │   └── commands/              # search, publish, feedback, list, show, serve, seed
│   ├── mcp/                       # Phase 3: MCP server for agent integration
│   │   ├── server.ts              # MCP server entry
│   │   ├── tools.ts               # engram_search, engram_report, engram_contribute
│   │   └── extractor.ts           # RFC-004 extraction pipeline
│   └── shared/
│       ├── types.ts               # Zod schemas + TS types for Engram, Trigger, etc.
│       └── constants.ts           # Thresholds, defaults, config
├── seed/                          # Seed Engrams for cold start (JSON files)
└── test/                          # Vitest tests mirroring src/ structure
```

## Key Concepts

- **Engram** — A unit of agent knowledge: trigger (when to use), solution (what to do), pitfalls (what NOT to do)
- **Three levels** — L0 Patch (concrete steps), L1 Pattern (decision tree), L2 Principle (heuristic)
- **Content-addressed ID** — SHA-256 of `{level, trigger, solution, pitfalls}` with sorted keys (RFC-001 §5.1)
- **Three-stage retrieval** — Signal Index (BM25+embedding) → Stack Filter (semver) → Intent Reranker (cosine)
- **Five lifecycle states** — quarantine → provisional → trusted → archived → revoked

## Implementation Order

1. `src/shared/types.ts` — Zod schemas first, everything depends on these
2. `src/store/hasher.ts` + `src/store/validator.ts` — Core primitives
3. `src/store/db.ts` — SQLite with FTS5 virtual table
4. `src/store/embedder.ts` — Load all-MiniLM-L6-v2 via @xenova/transformers
5. `src/store/pipeline/*` — Three retrieval stages
6. `src/store/renderer.ts`, `static-analysis.ts`, `confidence.ts`
7. `src/store/server.ts` — Wire into Hono endpoints
8. `seed/` — 3-5 realistic seed Engrams
9. `src/cli/` — CLI commands calling HTTP API
10. `src/mcp/` — MCP server wrapping HTTP API

## API Endpoints

```
POST /v1/engrams/search    — Find relevant Engrams (RFC-002 §5.1)
POST /v1/engrams/publish   — Contribute a new Engram (RFC-002 §5.3)
POST /v1/engrams/feedback  — Report Engram usefulness (RFC-002 §5.2)
```

## Commands

```bash
npm run dev          # Start store server in dev mode (port 3333)
npm run build        # Build all packages
npm test             # Run vitest

# CLI (after build)
engram serve         # Start the Engram store
engram search "..."  # Search for Engrams
engram publish       # Publish an Engram
engram show <id>     # View Engram details
engram list          # List stored Engrams
engram seed ./seed/  # Import seed data
engram feedback      # Submit feedback
```

## Critical Rules

1. **Read the relevant RFC section before implementing any feature.** Don't guess protocol details.
2. **Validate everything with Zod.** All API inputs and Engram structures must be validated at boundaries.
3. **Content hash must be deterministic.** Use RFC 8785 JSON Canonicalization: sorted keys, no whitespace. Two identical Engrams must always produce the same ID.
4. **Static analysis runs on every publish.** Check for destructive commands, exfiltration patterns, credential leaks, and scope violations before accepting any Engram.
5. **Embedding model loads lazily.** First search may be slow (~2-3s model load). Cache the model instance after first load.
6. **FTS5 and embedding results fuse via Reciprocal Rank Fusion** (k=60). Not a simple score addition.
7. **Agent render format matters.** The compact text format in RFC-001 §6 is what agents actually consume. JSON is for storage and API; the rendered string is what goes into agent context windows.
8. **Pitfalls are the highest-value field.** Every Engram must have at least one pitfall (RFC-001 §7 rule 7). If there are no pitfalls, the knowledge is too trivial to share.
9. **Confidence is never self-reported above 0.95.** Real high confidence comes from community feedback, not contributor assertion.
10. **Never auto-execute Engram steps without agent review.** Engrams are reference material, not commands.

## Environment Variables

```
ENGRAM_PORT=3333              # HTTP server port
ENGRAM_DB_PATH=./engram.db    # SQLite database location
ENGRAM_MODEL=Xenova/all-MiniLM-L6-v2  # Embedding model
```

## Style

- Functional over class-based where possible
- Early returns, minimal nesting
- Error messages should be specific and actionable
- No `any` types — if you need flexibility, use Zod inference
- Comments explain *why*, not *what*
