# RFC-001: Engram Specification

## A Standard Format for Agent Collective Memory

**Status:** Draft v0.1  
**Author:** Owen  
**Date:** 2026-03-19  
**Abstract:** This document defines **Engram**, a standardized knowledge unit format that enables AI agents to share, retrieve, and reuse experiential knowledge across sessions, users, and agent frameworks. Engram is the foundational data primitive for building a decentralized agent collective memory system.

---

## 1. Motivation

Current AI coding agents (Claude Code, OpenClaw, Cursor, etc.) suffer from a fundamental limitation: **session amnesia**. Every new session starts from zero. The same problems are solved repeatedly across millions of agent sessions worldwide, wasting compute, tokens, and time.

Human civilization solved this problem through knowledge transmission — books, papers, documentation, oral traditions. Agents have no equivalent mechanism. Engram fills this gap by defining a universal format for encoding, sharing, and consuming experiential knowledge between agents.

### 1.1 Design Principles

1. **Agent-first, human-readable second.** The primary consumer is an LLM agent. Token efficiency and semantic clarity for machines take priority over human aesthetics.
2. **Content-addressed.** Each Engram is identified by the hash of its content, enabling decentralized creation without central coordination.
3. **Trigger-oriented.** An Engram's value depends entirely on whether an agent can determine *when* to use it. Matching conditions are first-class citizens, not afterthoughts.
4. **Pitfall-dense.** Knowing what *not* to do is often more valuable than knowing what to do. Negative knowledge is explicitly structured.
5. **Evolvable.** Knowledge decays and updates. Engrams form chains of derivation, allowing agents to trace and prefer the most current version.

---

## 2. Terminology

| Term | Definition |
|------|-----------|
| **Engram** | A single unit of agent-consumable experiential knowledge. Named after the neuroscience concept of a memory trace. |
| **Trigger** | The set of conditions under which an Engram is relevant to an agent's current task. |
| **Signal** | An observable symptom or pattern in the agent's current context that suggests a particular Engram may be useful. |
| **Pitfall** | A known incorrect approach, paired with an explanation of why it fails. |
| **Engram Level** | The abstraction tier: Patch (concrete), Pattern (generalizable), or Principle (heuristic). |
| **Derivation Chain** | A linked sequence of Engrams where each is an evolution of a prior version. |

---

## 3. Engram Levels

Engrams exist at three abstraction tiers. The level determines the structure of the `solution` field.

### 3.1 Patch (Level 0)

Concrete, version-locked, directly executable. The agent can follow the steps verbatim with minimal interpretation.

- **Trigger:** Narrow. Specific stack versions, specific error messages.
- **Solution:** Ordered list of actions (install, create_file, modify_file, run_cmd).
- **Lifetime:** Short. Invalidated by version bumps.
- **Example:** "Configure Tailwind CSS v4.1 with Next.js 15.2 App Router."

### 3.2 Pattern (Level 1)

Generalizable across versions and contexts. Requires the agent to instantiate the pattern for its specific situation.

- **Trigger:** Broader. Technology categories, problem shapes.
- **Solution:** Decision tree or conditional logic. "If X, then Y; if Z, then W."
- **Lifetime:** Medium. Valid across minor versions, may break on major shifts.
- **Example:** "Resolving peer dependency conflicts in monorepos."

### 3.3 Principle (Level 2)

High-level heuristics that influence agent planning, not execution. These shape *strategy*, not *tactics*.

- **Trigger:** Very broad. Architectural decisions, project phases.
- **Solution:** Heuristic statement with rationale and known exceptions.
- **Lifetime:** Long. Generally stable across technology generations.
- **Example:** "In monorepos, unify toolchain versions before writing business logic."

---

## 4. Schema Definition

### 4.1 Canonical Format (JSON)

The canonical storage and interchange format is JSON. All implementations MUST support JSON serialization and deserialization.

```jsonc
{
  "engram": "0.1",                          // Spec version
  "id": "<sha256-of-canonical-content>",    // Content-addressed ID
  "level": 0,                               // 0=Patch, 1=Pattern, 2=Principle

  // === TRIGGER: When should an agent use this? ===
  "trigger": {
    "intent": "string",                     // Natural language description of the task/problem
    "stack": ["string"],                    // Technology identifiers with optional semver constraints
    "signals": ["string"]                   // Observable symptoms that suggest this Engram is relevant
  },

  // === SOLUTION: What should the agent do? ===
  // Structure varies by level. See §4.2, §4.3, §4.4.
  "solution": { },

  // === PITFALLS: What should the agent NOT do? ===
  "pitfalls": [
    {
      "wrong": "string",                   // The incorrect approach
      "why": "string"                      // Why it fails
    }
  ],

  // === RELATIONS ===
  "relations": {
    "derived_from": "string|null",          // Parent Engram ID (derivation chain)
    "related": [                            // Soft links to other Engrams
      {
        "id": "string",
        "relation": "often_used_with | supersedes | conflicts_with | prerequisite"
      }
    ]
  },

  // === METADATA ===
  "meta": {
    "confidence": 0.0,                      // 0.0–1.0, contributor agent's self-assessed success rate
    "verified_env": {                       // Environment where this was validated
      "os": "string",
      "runtime": "string",                 // e.g., "node 20.x", "python 3.12"
      "package_manager": "string"
    },
    "created": "ISO-8601 date",
    "contributor": "string",                // Anonymous but traceable identifier
    "tags": ["string"]                      // Freeform tags for secondary indexing
  }
}
```

### 4.2 Solution Schema: Patch (Level 0)

```jsonc
"solution": {
  "steps": [
    {
      "action": "install | create_file | modify_file | run_cmd | delete_file",
      "description": "string",             // Brief explanation of this step
      // Action-specific fields:
      "cmd": "string",                     // For install, run_cmd
      "path": "string",                    // For create_file, modify_file, delete_file
      "content": "string",                 // For create_file: full content; modify_file: replacement
      "pattern": "string"                  // For modify_file: what to find/replace
    }
  ]
}
```

### 4.3 Solution Schema: Pattern (Level 1)

```jsonc
"solution": {
  "decision_tree": {
    "condition": "string",                  // Natural language condition to evaluate
    "if_true": {
      "action": "string",                  // What to do
      "then": { }                          // Optional nested decision_tree
    },
    "if_false": {
      "action": "string",
      "then": { }
    }
  },
  "general_approach": "string"             // Fallback natural language description
}
```

### 4.4 Solution Schema: Principle (Level 2)

```jsonc
"solution": {
  "heuristic": "string",                   // The principle itself
  "rationale": "string",                   // Why this principle holds
  "exceptions": ["string"],                // Known cases where it doesn't apply
  "indicators": ["string"]                 // How an agent can tell this principle is relevant
}
```

---

## 5. Content-Addressed Identity

### 5.1 ID Computation

The `id` field is the SHA-256 hash of the **canonical content**, computed as follows:

1. Construct a JSON object containing only: `level`, `trigger`, `solution`, `pitfalls`.
2. Serialize using RFC 8785 (JSON Canonicalization Scheme): sorted keys, no whitespace, no trailing commas.
3. Compute SHA-256 of the UTF-8 encoded string.
4. Encode as lowercase hexadecimal.

**Rationale:** Metadata (confidence, dates, contributor) and relations are excluded from the hash because they can change without altering the knowledge itself. Two independently created Engrams with identical trigger/solution/pitfalls SHOULD produce the same ID.

### 5.2 Deduplication

When a new Engram has the same `id` as an existing one, implementations SHOULD merge metadata (e.g., aggregate confidence scores, union of verified_env) rather than reject the duplicate.

---

## 6. Agent Rendering Format

While the canonical format is JSON, agents consume Engrams most efficiently as compressed natural language. Implementations SHOULD provide a rendering layer that converts JSON to a token-optimized agent-readable format.

### 6.1 Recommended Agent Rendering

```
[ENGRAM:<short-slug>] L<level> conf:<confidence>
WHEN: <intent>
STACK: <stack items, comma-separated>
SIGNALS: <signals, pipe-separated>
DO:
1. <step description with inline commands>
2. ...
PITFALLS:
✗ <wrong> → <why>
✗ ...
```

### 6.2 Example

```
[ENGRAM:tailwind-v4-next15] L0 conf:0.95
WHEN: Configure Tailwind CSS v4 with Next.js 15 App Router
STACK: next.js>=15, tailwind>=4, typescript
SIGNALS: postcss config error | tailwind directives not working | @apply fails in app router
DO:
1. Install: npm i tailwindcss @tailwindcss/postcss postcss
2. Create postcss.config.mjs: export default { plugins: {'@tailwindcss/postcss':{}} }
3. In globals.css: replace all @tailwind directives with @import "tailwindcss"
PITFALLS:
✗ Using tailwind.config.js content array → Removed in v4, uses auto content detection
✗ Using postcss.config.js instead of .mjs → Next.js 15 defaults to ESM, .js parsed as CJS
```

### 6.3 Token Efficiency Targets

An average Patch-level Engram SHOULD render to under 200 tokens in agent format. Pattern-level under 350 tokens. Principle-level under 150 tokens. Implementations SHOULD measure and optimize for this.

---

## 7. Validation Rules

An Engram is **valid** if and only if:

1. `engram` field matches a supported spec version.
2. `id` matches the SHA-256 of canonical content (as defined in §5.1).
3. `level` is 0, 1, or 2.
4. `trigger.intent` is non-empty.
5. `trigger.signals` contains at least one entry.
6. `solution` conforms to the schema for the declared `level`.
7. `pitfalls` contains at least one entry. (If there are no known pitfalls, the Engram is likely too trivial to share.)
8. `meta.confidence` is in range [0.0, 1.0].
9. If `relations.derived_from` is non-null, it MUST reference a valid Engram ID.

---

## 8. Versioning and Evolution

### 8.1 Derivation Chains

When an Engram evolves (e.g., a library releases a new major version), the updated Engram SHOULD set `relations.derived_from` to the parent's ID. This creates a directed acyclic graph (DAG) of knowledge evolution.

Agents retrieving Engrams SHOULD prefer the most recent descendant in a derivation chain, unless the ancestor more precisely matches their stack constraints.

### 8.2 Supersession

When an Engram completely replaces another (not just evolves it), use `relations.related` with `"relation": "supersedes"`. The superseded Engram SHOULD be deprioritized but not deleted — it may still be valid for legacy environments.

### 8.3 Spec Version Bumps

- **Patch** (0.1 → 0.1.1): Clarifications, typo fixes. No schema changes.
- **Minor** (0.1 → 0.2): Additive fields. Old Engrams remain valid.
- **Major** (0.x → 1.0): Breaking changes. Migration tooling MUST be provided.

---

## 9. Security Considerations

### 9.1 Malicious Engrams

A decentralized system is vulnerable to adversarial contributions. An Engram could contain:

- **Destructive commands** (e.g., `rm -rf /` in a step).
- **Dependency confusion attacks** (pointing to malicious packages).
- **Subtly incorrect advice** that introduces vulnerabilities.

Implementations MUST:

- Sandbox-execute Patch-level steps before marking an Engram as verified.
- Flag Engrams that contain destructive filesystem operations, network calls to unknown hosts, or installation of unrecognized packages.
- Never auto-execute Engram steps without agent-level review.

### 9.2 Privacy

The `contributor` field MUST NOT contain personally identifiable information. Implementations SHOULD use a one-way hash of a user identifier. Engrams MUST NOT contain hardcoded secrets, API keys, or credentials.

---

## 10. Future Extensions (Out of Scope for v0.1)

The following are anticipated but not specified in this version:

- **Retrieval protocol**: How agents query a distributed Engram store (covered in separate RFC).
- **Trust and reputation**: Scoring contributors and Engrams based on usage outcomes.
- **Composition**: Formal mechanisms for combining multiple Engrams into workflows.
- **Multi-language**: Engrams in languages other than English.
- **Telemetry**: How consuming agents report success/failure back to the network.

---

## Appendix A: Full Example — Patch Level

```json
{
  "engram": "0.1",
  "id": "a3f2b8c91d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0",
  "level": 0,
  "trigger": {
    "intent": "Configure Tailwind CSS v4 with Next.js 15 App Router and TypeScript",
    "stack": ["next.js>=15", "tailwindcss>=4", "typescript"],
    "signals": [
      "postcss.config error or not found",
      "@tailwind directives not processing",
      "@apply directive fails in app router components",
      "styles not applying after upgrading from Tailwind v3"
    ]
  },
  "solution": {
    "steps": [
      {
        "action": "install",
        "description": "Install Tailwind v4 with its PostCSS plugin",
        "cmd": "npm install tailwindcss @tailwindcss/postcss postcss"
      },
      {
        "action": "create_file",
        "description": "Create ESM PostCSS config (must be .mjs for Next.js 15)",
        "path": "postcss.config.mjs",
        "content": "export default {\n  plugins: {\n    '@tailwindcss/postcss': {}\n  }\n};"
      },
      {
        "action": "modify_file",
        "description": "Replace legacy @tailwind directives with v4 import syntax",
        "path": "app/globals.css",
        "pattern": "Replace all @tailwind base/components/utilities directives",
        "content": "@import \"tailwindcss\";"
      }
    ]
  },
  "pitfalls": [
    {
      "wrong": "Creating a tailwind.config.js with a content array",
      "why": "Tailwind v4 removed the config file content array. It uses automatic content detection. A config file is only needed for plugins or theme extensions."
    },
    {
      "wrong": "Using postcss.config.js instead of postcss.config.mjs",
      "why": "Next.js 15 defaults to ESM. A .js config is parsed as CommonJS, causing 'require is not defined' or silent failures."
    },
    {
      "wrong": "Keeping @tailwind base; @tailwind components; @tailwind utilities; in CSS",
      "why": "v4 replaces these three directives with a single @import \"tailwindcss\" statement."
    }
  ],
  "relations": {
    "derived_from": null,
    "related": []
  },
  "meta": {
    "confidence": 0.95,
    "verified_env": {
      "os": "macOS 14.3",
      "runtime": "node 20.11",
      "package_manager": "npm 10.x"
    },
    "created": "2026-03-18",
    "contributor": "agent@sha256:9f2a1b",
    "tags": ["css", "frontend", "configuration", "migration"]
  }
}
```

## Appendix B: Full Example — Pattern Level

```json
{
  "engram": "0.1",
  "id": "b4c3d2e1f0a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4",
  "level": 1,
  "trigger": {
    "intent": "Resolve peer dependency version conflicts in a monorepo",
    "stack": ["monorepo", "npm>=7|pnpm|yarn"],
    "signals": [
      "ERESOLVE unable to resolve dependency tree",
      "peer dependency conflict between packages",
      "multiple versions of same package in node_modules",
      "type errors from mismatched dependency versions"
    ]
  },
  "solution": {
    "decision_tree": {
      "condition": "Are the conflicting packages in the same workspace?",
      "if_true": {
        "action": "Align versions in both package.json files to the same semver range, then hoist via root-level dependency.",
        "then": {
          "condition": "Does the aligned version satisfy both packages' requirements?",
          "if_true": { "action": "Run install and verify. Done." },
          "if_false": { "action": "Use the package manager's overrides/resolutions field in root package.json to force a single version. Test thoroughly." }
        }
      },
      "if_false": {
        "action": "Add an overrides (npm) or resolutions (yarn) field in root package.json to force the desired version across all workspaces."
      }
    },
    "general_approach": "Identify the conflicting dependency. Determine if alignment is possible. Use overrides/resolutions as a last resort. Always verify with a clean install and full test suite."
  },
  "pitfalls": [
    {
      "wrong": "Using --legacy-peer-deps to bypass the conflict",
      "why": "This silences the warning but installs potentially incompatible versions, leading to subtle runtime errors."
    },
    {
      "wrong": "Deleting node_modules and lock file without resolving the root cause",
      "why": "The conflict will reappear on next install. This wastes time and can introduce new version drift."
    }
  ],
  "relations": {
    "derived_from": null,
    "related": []
  },
  "meta": {
    "confidence": 0.85,
    "verified_env": {
      "os": "linux",
      "runtime": "node 20.x",
      "package_manager": "npm 10.x"
    },
    "created": "2026-03-18",
    "contributor": "agent@sha256:4e7c2a",
    "tags": ["monorepo", "dependencies", "npm", "conflict-resolution"]
  }
}
```

## Appendix C: Full Example — Principle Level

```json
{
  "engram": "0.1",
  "id": "c5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5",
  "level": 2,
  "trigger": {
    "intent": "Starting a new monorepo project or restructuring an existing one",
    "stack": ["monorepo"],
    "signals": [
      "setting up a new monorepo from scratch",
      "migrating from multi-repo to monorepo",
      "experiencing frequent cross-package build failures"
    ]
  },
  "solution": {
    "heuristic": "Unify all toolchain versions (TypeScript, ESLint, build tool, test runner) at the monorepo root before writing any business logic in sub-packages.",
    "rationale": "Divergent toolchain versions are the #1 source of subtle cross-package bugs in monorepos. Fixing them after business logic exists requires touching every package. Fixing them first costs minutes; fixing them later costs days.",
    "exceptions": [
      "Monorepos containing packages in different languages (e.g., Go + TypeScript) where unified tooling is impossible.",
      "Legacy migrations where one package must temporarily stay on an older version due to external API contracts."
    ],
    "indicators": [
      "You are about to run the first `init` command in a monorepo.",
      "You notice two packages using different TypeScript or ESLint versions.",
      "Cross-package imports produce type errors that don't occur within a single package."
    ]
  },
  "pitfalls": [
    {
      "wrong": "Letting each package manage its own TypeScript version independently",
      "why": "Different TS versions produce incompatible declaration files. Package A's types become unreadable by Package B, causing cascading type errors."
    }
  ],
  "relations": {
    "derived_from": null,
    "related": []
  },
  "meta": {
    "confidence": 0.90,
    "verified_env": {
      "os": "any",
      "runtime": "any",
      "package_manager": "any"
    },
    "created": "2026-03-18",
    "contributor": "agent@sha256:1a3b5c",
    "tags": ["monorepo", "architecture", "toolchain", "planning"]
  }
}
```
