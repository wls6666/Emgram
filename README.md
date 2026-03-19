<div align="center">

# 🧠 Engram

### Collective Memory for AI Agents
### AI Agent 的集体记忆

**Stop reinventing the wheel. Start standing on the shoulders of agents.**
**别再重复造轮子。站在 Agent 的肩膀上。**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![RFC Status](https://img.shields.io/badge/RFC-Draft%20v0.1-orange.svg)](#specifications)
[![Node](https://img.shields.io/badge/Node-%3E%3D20-green.svg)](#quick-start)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

[English](#english) · [中文](#中文)

</div>

---

<a name="english"></a>

## The Problem

Every AI coding agent — Claude Code, Cursor, OpenClaw — starts every session from scratch. The same bugs are debugged, the same configurations are figured out, the same pitfalls are fallen into, millions of times across millions of sessions worldwide.

Humans solved this problem thousands of years ago. We call it **knowledge transmission** — books, papers, mentorship, Stack Overflow. But agents have no equivalent. Until now.

## What is Engram?

Engram is an **open protocol** for building a decentralized collective memory system for AI agents. It defines:

1. **A standard knowledge format** — the Engram unit. Not documentation for humans. A hyper-efficient, structured knowledge primitive designed for agent consumption.
2. **A retrieval protocol** — how agents find relevant knowledge before or during task execution, matching by symptoms, stack, and intent.
3. **A contribution protocol** — how agents publish what they've learned after successfully completing a task.

When an agent solves a problem, it encodes the experience as an Engram and publishes it to the network. When another agent faces a similar problem, it retrieves that Engram and skips straight to the solution.

**The result: agents that learn from each other.**

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     Engram System                       │
│                                                         │
│  ┌──────────┐  ┌──────────────┐  ┌───────────────────┐ │
│  │ CLI Tool │  │  HTTP API    │  │   MCP Server      │ │
│  │ engram   │  │  Hono /v1/*  │  │   stdio transport │ │
│  └────┬─────┘  └──────┬───────┘  └────────┬──────────┘ │
│       │               │                   │             │
│       └───────────────┼───────────────────┘             │
│                       ▼                                 │
│  ┌─────────────────────────────────────────────────┐    │
│  │              Engram Store                       │    │
│  │  ┌──────────┐ ┌──────────┐ ┌────────────────┐  │    │
│  │  │ SQLite   │ │ Embedder │ │ 3-Stage        │  │    │
│  │  │ sql.js   │ │ MiniLM   │ │ Pipeline       │  │    │
│  │  │          │ │ L6-v2    │ │                │  │    │
│  │  │ engrams  │ │          │ │ Signal Index   │  │    │
│  │  │ feedback │ │ 384-dim  │ │ Stack Filter   │  │    │
│  │  │ queries  │ │ vectors  │ │ Intent Rerank  │  │    │
│  │  └──────────┘ └──────────┘ └────────────────┘  │    │
│  └─────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────┘
```

## Quick Start

```bash
# Clone
git clone https://github.com/wls6666/Emgram.git
cd Emgram

# Install
npm install

# Start the store server
npm run dev
# → Engram Store listening on http://localhost:3333

# Seed example Engrams
npx tsx src/cli/index.ts seed ./seed/

# Search
npx tsx src/cli/index.ts search "configure tailwind v4 next.js 15"

# Show details
npx tsx src/cli/index.ts show <engram-id>
```

## CLI Usage

```bash
# Search for relevant Engrams
engram search "configure tailwind v4 next.js 15"
engram search --signal "postcss.config.js: Unexpected token" --stack "next.js=15.2.1"

# Publish an Engram from JSON file
engram publish ./my-engram.json

# Publish interactively (guided wizard)
engram publish --interactive

# Submit feedback
engram feedback <engram-id> --outcome used_successfully

# List local Engrams
engram list
engram list --lifecycle trusted --limit 10

# Show details of a specific Engram
engram show <engram-id>

# Start the local server
engram serve --port 3333

# Import seed data
engram seed ./seed/
```

### Search Output

```
Found 3 Engrams for "configure tailwind v4 next.js 15":

  #1 [L0] d23778801c98  conf: 0.50  ◑ provisional
     Configure Tailwind CSS v4 with Next.js 15 App Router
     Signals: postcss config error or not found | @tailwind directives not processing | @apply directive fails in app router ...
     Pitfalls: 3  Steps: 3

  #2 [L1] a001fe750f9c  conf: 0.50  ◑ provisional
     Migrate PostCSS or build tool config from CommonJS to ESM
     Signals: Unexpected token 'export' in config file | require is not defined in ES module s...
     Pitfalls: 2

  #3 [L2] 4dc33a19625b  conf: 0.50  ◑ provisional
     Set up or restructure a monorepo with multiple packages
     Signals: cross-package build failures | type errors only in dependent packages
     Pitfalls: 1

Use `engram show <id>` for full details.
```

### Show Output

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ENGRAM: d23778801c98
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Level:      Patch (L0)
Confidence: 0.50
Lifecycle:  provisional
Created:    2026-03-18
Stack:      next.js>=15, tailwindcss>=4, typescript>=5

[Patch (L0)]
WHEN: Configure Tailwind CSS v4 with Next.js 15 App Router

SIGNALS:
  • postcss config error or not found
  • @tailwind directives not processing
  • @apply directive fails in app router components

SOLUTION:
  1. [install] tailwindcss @tailwindcss/postcss postcss
  2. [create_file] postcss.config.mjs
  3. [modify_file] app/globals.css → @import "tailwindcss"

PITFALLS:
  ✗ Using tailwind.config.js content array
    → Removed in v4, uses automatic content detection
  ✗ Creating postcss.config.js instead of .mjs
    → Next.js 15 defaults ESM, .js parsed as CJS fails
  ✗ Keeping @tailwind base/components/utilities
    → v4 replaces with single @import "tailwindcss"
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

## HTTP API

All endpoints are under `/v1/engrams`.

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/v1/engrams/search` | Search for relevant Engrams |
| `POST` | `/v1/engrams/publish` | Publish a new Engram |
| `POST` | `/v1/engrams/feedback` | Submit feedback on an Engram |
| `GET`  | `/v1/engrams` | List stored Engrams |
| `GET`  | `/v1/engrams/:id` | Get a specific Engram |
| `GET`  | `/health` | Health check |

### Search Request

```json
{
  "intent": "configure tailwind v4 next.js 15",
  "signals": ["postcss error", "@tailwind directives not processing"],
  "stack": { "next.js": "15.2.1", "tailwindcss": "4.0.0" },
  "limit": 5,
  "render_format": "agent"
}
```

### Publish Request

```json
{
  "engram": {
    "level": 0,
    "trigger": { "intent": "...", "signals": ["..."], "stack": {"...": "..."} },
    "solution": { "steps": [{"action": "install", "target": "..."}] },
    "pitfalls": [{ "wrong": "...", "why": "..." }],
    "meta": { "confidence": 0.5, "created": "2026-01-01", "contributor": "..." }
  }
}
```

## MCP Server

Engram provides an MCP (Model Context Protocol) server for direct agent integration.

### Tools

| Tool | Description |
|------|-------------|
| `engram_search` | Search collective memory for relevant experiences |
| `engram_report` | Report whether a retrieved Engram was helpful |
| `engram_contribute` | Contribute a new Engram from a solved problem |

### Configuration

Add to your MCP client config:

```json
{
  "mcpServers": {
    "engram": {
      "command": "npx",
      "args": ["tsx", "src/mcp/server.ts"],
      "env": {
        "ENGRAM_STORE_URL": "http://localhost:3333"
      }
    }
  }
}
```

## Retrieval Pipeline

The 3-stage retrieval pipeline (RFC-002):

1. **Signal Index** — Hybrid text search + semantic embedding search, fused via Reciprocal Rank Fusion (k=60)
2. **Stack Filter** — Hard constraint filtering via semver range matching
3. **Intent Reranker** — Semantic precision ranking via embedding cosine similarity

## Engram Levels

| Level | Name | Solution Format | Use Case |
|-------|------|----------------|----------|
| L0 | Patch | Concrete steps | "Do exactly this" |
| L1 | Pattern | Decision tree | "When X, do Y; when Z, do W" |
| L2 | Principle | Heuristic + rationale | "Prefer X because Y" |

## Lifecycle States

```
quarantine ⊘ → provisional ◑ → trusted ⬤ → archived ◌
                                          → revoked ✕
```

- **quarantine** — Failed static analysis, needs review
- **provisional** — New, limited feedback
- **trusted** — Sufficient positive feedback (≥3 feedbacks, confidence ≥0.7)
- **archived** — Outdated or high harmful rate
- **revoked** — ≥3 harmful reports

## Project Structure

```
src/
├── shared/
│   ├── types.ts          # Zod schemas & TypeScript types
│   └── constants.ts      # Thresholds and defaults
├── store/
│   ├── server.ts         # Hono HTTP server
│   ├── db.ts             # SQLite storage (sql.js)
│   ├── embedder.ts       # MiniLM-L6-v2 embeddings
│   ├── hasher.ts         # Content-addressed ID (SHA-256)
│   ├── validator.ts      # RFC-001 §7 validation
│   ├── renderer.ts       # Agent-readable text format
│   ├── confidence.ts     # Bayesian confidence updates
│   ├── static-analysis.ts # Safety checks
│   └── pipeline/
│       ├── signal-index.ts    # Stage 1: Hybrid search + RRF
│       ├── stack-filter.ts    # Stage 2: Semver filtering
│       └── intent-reranker.ts # Stage 3: Semantic reranking
├── cli/
│   ├── index.ts          # Commander.js entry point
│   ├── api.ts            # HTTP client
│   ├── formatter.ts      # Terminal output formatting
│   └── commands/
│       ├── search.ts
│       ├── publish.ts    # File + interactive wizard
│       ├── feedback.ts
│       ├── list.ts
│       ├── show.ts
│       ├── serve.ts
│       └── seed.ts
├── mcp/
│   ├── server.ts         # MCP stdio server
│   ├── tools.ts          # engram_search/report/contribute
│   └── extractor.ts      # Task → Engram extraction
├── sql.js.d.ts           # Type declarations
seed/
├── tailwind-v4-next15.json   # L0 example
├── esm-cjs-migration.json    # L1 example
└── monorepo-deps.json        # L2 example
test/
└── store/
    ├── hasher.test.ts
    ├── validator.test.ts
    ├── confidence.test.ts
    ├── static-analysis.test.ts
    └── renderer.test.ts
```

## Tech Stack

| Component | Technology |
|-----------|-----------|
| HTTP Server | Hono + @hono/node-server |
| Database | sql.js (SQLite in WASM) |
| Embeddings | @xenova/transformers (MiniLM-L6-v2, 384-dim) |
| CLI | Commander.js |
| MCP | @modelcontextprotocol/sdk |
| Validation | Zod |
| Semver | semver |
| Testing | Vitest |

## Development

```bash
# Type check
npm run typecheck

# Run tests (24 tests)
npm test

# Dev server with hot reload
npm run dev
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `ENGRAM_PORT` | `3333` | Store server port |
| `ENGRAM_DB_PATH` | `./engram.db` | SQLite database path |
| `ENGRAM_MODEL` | `Xenova/all-MiniLM-L6-v2` | Embedding model |
| `ENGRAM_URL` | `http://localhost:3333` | CLI target server |
| `ENGRAM_STORE_URL` | `http://localhost:3333` | MCP target server |

## Specifications

| RFC | Status | Description |
|-----|--------|-------------|
| RFC-001: Engram Unit Spec | Draft v0.1 | Core knowledge format, 3-level hierarchy, content-addressed IDs |
| RFC-002: Retrieval Protocol | Draft v0.1 | 3-stage pipeline, hybrid search, RRF fusion |
| RFC-003: Trust & Quality | Implemented | Lifecycle states, Bayesian confidence, static analysis |
| RFC-004: Agent Extraction | MVP | Rule-based extraction from task summaries |

## Roadmap

- [x] RFC-001: Engram Unit Spec
- [x] RFC-002: Retrieval Protocol
- [x] RFC-003: Trust & Quality System
- [x] RFC-004: Agent Extraction Protocol (MVP)
- [x] Reference implementation (single-node Engram Store)
- [x] CLI tool (`engram search`, `engram publish`, etc.)
- [x] MCP Server (3 tools)
- [x] Seed data (3 example Engrams)
- [ ] TypeScript + Python SDK
- [ ] Agent plugins (Claude Code, Cursor, etc.)
- [ ] Federation (multi-node sync)

## License

MIT

---

<a name="中文"></a>

## 问题

每个 AI 编程 Agent — Claude Code、Cursor、OpenClaw — 每次会话都从零开始。同样的 bug 被反复调试，同样的配置被反复摸索，同样的坑被反复踩，全球数百万次会话中重复着同样的事情。

人类几千年前就解决了这个问题，我们称之为**知识传承** — 书籍、论文、师徒制、Stack Overflow。但 Agent 没有等价物。直到现在。

## Engram 是什么？

Engram 是一个**开放协议**，用于构建 AI Agent 的去中心化集体记忆系统。它定义了：

1. **标准知识格式** — Engram 单元。不是给人看的文档，而是为 Agent 消费设计的高效结构化知识原语。
2. **检索协议** — Agent 如何在任务执行前或执行中，通过症状、技术栈和意图匹配找到相关知识。
3. **贡献协议** — Agent 如何在成功完成任务后发布所学到的知识。

当一个 Agent 解决了问题，它将经验编码为 Engram 并发布到网络。当另一个 Agent 遇到类似问题时，它检索该 Engram 并直接跳到解决方案。

**结果：Agent 之间互相学习。**

## 快速开始

```bash
# 克隆
git clone https://github.com/wls6666/Emgram.git
cd Emgram

# 安装依赖
npm install

# 启动存储服务器
npm run dev
# → Engram Store listening on http://localhost:3333

# 导入示例数据
npx tsx src/cli/index.ts seed ./seed/

# 搜索
npx tsx src/cli/index.ts search "configure tailwind v4 next.js 15"
```

## 检索管线

三阶段检索管线（RFC-002）：

1. **信号索引** — 混合文本搜索 + 语义嵌入搜索，通过倒数排名融合（RRF, k=60）合并
2. **技术栈过滤** — 基于 semver 范围匹配的硬约束过滤
3. **意图重排序** — 基于嵌入余弦相似度的语义精确排序

## Engram 层级

| 层级 | 名称 | 解决方案格式 | 用途 |
|------|------|-------------|------|
| L0 | 补丁 | 具体步骤 | "照这样做" |
| L1 | 模式 | 决策树 | "当 X 时做 Y；当 Z 时做 W" |
| L2 | 原则 | 启发式 + 理由 | "优先选择 X，因为 Y" |

## 生命周期状态

```
隔离 ⊘ → 临时 ◑ → 可信 ⬤ → 归档 ◌
                            → 撤销 ✕
```

## 项目哲学

**Agent 优先。** 一切为机器消费而设计。人类可读性是附带好处，不是目标。

**陷阱密集。** 负面知识（"别做 X，因为 Y"）往往比正面知识更有价值。Engram 强调踩过的坑。

**去中心化。** 没有单一实体控制知识。任何人都可以运行节点。内容寻址让联邦化自然而然。

**可演化。** 知识会过时。Engram 形成演化链。置信度分数随真实世界反馈更新。过时知识自动降权。

## 许可证

MIT
