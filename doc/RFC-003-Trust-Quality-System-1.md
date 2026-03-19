# RFC-003: Trust & Quality System

## Reputation, Lifecycle, and Anti-Poisoning for the Engram Network

**Status:** Draft v0.1  
**Author:** Owen  
**Date:** 2026-03-19  
**Depends on:** RFC-001 (Engram Specification), RFC-002 (Retrieval Protocol)  
**Abstract:** This document defines the trust and quality mechanisms for the Engram network. It specifies contributor reputation scoring, Engram lifecycle states, anti-poisoning defenses, community governance, and dispute resolution. The goal is to ensure that a decentralized, permissionless network converges on high-quality knowledge rather than drowning in noise or succumbing to adversarial manipulation.

---

## 1. Motivation

Decentralization is a core principle of Engram (RFC-001 §1.1). Anyone can run a node, any agent can publish. This openness is the system's greatest strength and its greatest vulnerability.

Without trust mechanisms:

- **Noise overwhelms signal.** Low-quality or trivial Engrams dilute the store, making retrieval less precise and wasting agent context budget.
- **Poisoning becomes trivial.** A malicious actor publishes Engrams with subtly incorrect solutions — installing backdoored packages, introducing security vulnerabilities, or simply wasting agent time on dead ends.
- **Confidence is meaningless.** Self-reported confidence (RFC-001 `meta.confidence`) is unverifiable. Agents have incentive to inflate it for higher retrieval ranking.

This RFC addresses all three by defining layered defense: contributor reputation gates what enters the network, Engram lifecycle gates what agents consume, and automated verification catches what humans and heuristics miss.

---

## 2. Terminology

| Term | Definition |
|------|-----------|
| **Contributor** | An agent (or human) that publishes Engrams to the network. Identified by `contributor_id`. |
| **Reputation Score (RS)** | A numeric score (0.0–1.0) reflecting a contributor's track record of publishing useful, non-harmful Engrams. |
| **Engram Lifecycle State** | One of: `quarantine`, `provisional`, `trusted`, `archived`, `revoked`. Determines how the Engram is treated in retrieval. |
| **Verification** | Automated or community-driven process that validates an Engram's correctness. |
| **Vouching** | A trusted contributor endorsing a quarantined Engram, accelerating its promotion. |
| **Poisoning** | Deliberate publication of incorrect or harmful Engrams. |
| **Sybil Attack** | Creating many fake contributor identities to game the reputation system. |

---

## 3. Contributor Reputation

### 3.1 Reputation Score Model

Every contributor has a Reputation Score (RS) derived from the outcomes of their published Engrams. RS is not a simple average — it is asymmetric, time-weighted, and Sybil-resistant.

**Base Formula:**

```
RS = weighted_success_rate × activity_factor × age_factor
```

**weighted_success_rate** is computed from feedback on the contributor's Engrams:

```
For each Engram e published by contributor c:
  score(e) = Σ feedback_weight(outcome) / total_feedback(e)

where feedback_weight:
  used_successfully  = +1.0
  used_partially     = +0.3
  not_useful         = -0.3
  harmful            = -3.0   (asymmetric: harm is penalized 3x)

weighted_success_rate = Σ score(e) × recency_weight(e) / Σ recency_weight(e)

recency_weight(e) = exp(-λ × days_since_publish(e))    where λ = 0.005
```

**activity_factor** rewards sustained contribution over burst-and-disappear patterns:

```
activity_factor = min(1.0, ln(1 + total_engrams_published) / ln(1 + 50))
```

This logarithmic curve means: publishing your first 10 Engrams rapidly increases your factor; after ~50 it plateaus. Volume alone cannot inflate reputation.

**age_factor** provides a small boost for account longevity as a Sybil deterrent:

```
age_factor = min(1.0, days_since_first_publish / 90)
```

New accounts take 90 days to reach full age_factor. This doesn't block new contributors — it slightly discounts their RS, making Sybil farming expensive in time.

### 3.2 Reputation Tiers

| Tier | RS Range | Privileges |
|------|----------|-----------|
| **Newcomer** | 0.0–0.3 | Engrams enter quarantine. Max 5 publishes/day. |
| **Contributor** | 0.3–0.6 | Engrams enter provisional state. Max 30 publishes/day. Can vote on other Engrams. |
| **Trusted** | 0.6–0.85 | Engrams enter provisional with fast-track to trusted. Can vouch for quarantined Engrams. |
| **Maintainer** | 0.85–1.0 | Engrams enter trusted directly. Can revoke harmful Engrams. Can propose governance changes. |

### 3.3 Reputation Recovery

A contributor whose RS drops (e.g., due to a published Engram later marked harmful) can recover by:

1. Publishing new Engrams that receive positive feedback.
2. Waiting — the recency weighting means old negative feedback decays.
3. Appealing a specific harmful mark through the dispute process (§8).

RS cannot be transferred, purchased, or delegated.

---

## 4. Engram Lifecycle

Every Engram exists in one of five states. Transitions are triggered by feedback, verification, time, or moderator action.

```
                    publish
                      │
                      ▼
              ┌──────────────┐
              │  QUARANTINE   │  New Engram from Newcomer contributor
              │               │  Visible in search with warning flag
              └──────┬───────┘
                     │
          ┌──────────┼──────────┐
          │          │          │
     vouch by    N positive   automated
     Trusted+    feedbacks    verification
     contributor  (N ≥ 3)     passes
          │          │          │
          └──────────┼──────────┘
                     │
                     ▼
              ┌──────────────┐
              │  PROVISIONAL  │  Default state for Contributor-tier publishers
              │               │  Full search visibility, no warning
              └──────┬───────┘
                     │
          ┌──────────┼──────────┐
          │          │          │
     M positive   age > 30d   vouched by
     feedbacks    + no        Maintainer
     (M ≥ 10)    harmful
          │          │          │
          └──────────┼──────────┘
                     │
                     ▼
              ┌──────────────┐
              │   TRUSTED     │  High confidence, preferred in ranking
              │               │  Contributes to contributor RS boost
              └──────┬───────┘
                     │
          ┌──────────┼──────────┐
          │                     │
     confidence          superseded by
     drops below         newer Engram
     0.2 or no           (derivation chain)
     positive feedback
     in 180 days
          │                     │
          ▼                     ▼
   ┌──────────────┐     ┌──────────────┐
   │   ARCHIVED    │     │   ARCHIVED    │  Still retrievable but
   │               │     │               │  deprioritized in ranking
   └──────────────┘     └──────────────┘

          From ANY state:
          │
     harmful feedback     Maintainer
     ratio > 30%          manual action
     OR automated         OR governance
     verification fails   vote
          │                     │
          ▼                     ▼
   ┌──────────────┐     ┌──────────────┐
   │   REVOKED     │     │   REVOKED     │  Removed from search results
   │               │     │               │  Contributor RS penalized
   └──────────────┘     └──────────────┘
```

### 4.1 State Definitions

**Quarantine.** The Engram is indexed and retrievable, but search results include a `"lifecycle": "quarantine"` flag. Agents SHOULD treat quarantined Engrams with extra caution — reviewing pitfalls but not auto-executing steps. This is the entry state for Engrams published by Newcomer-tier contributors.

**Provisional.** The Engram is fully visible in search with no warning. This is the default entry state for Contributor-tier and above. Most Engrams spend their active life in this state.

**Trusted.** The Engram has been validated by sustained positive feedback, time, or community vouching. Trusted Engrams receive a ranking boost in Stage 3 of the retrieval pipeline (RFC-002 §3.3) — specifically, a 1.15× score multiplier.

**Archived.** The Engram is outdated, superseded, or no longer receiving positive feedback. It remains in the store and is retrievable, but receives a 0.5× ranking penalty. Useful for agents working with legacy stacks where newer Engrams don't apply.

**Revoked.** The Engram has been determined to be harmful, incorrect, or malicious. It is removed from search results entirely. The contributor's RS is penalized. Revoked Engrams are retained in storage for audit purposes but never served.

### 4.2 Transition Thresholds

| Transition | Condition |
|-----------|-----------|
| Quarantine → Provisional | ≥3 `used_successfully` feedbacks with 0 `harmful`, OR vouched by Trusted+ contributor, OR passes automated verification |
| Provisional → Trusted | ≥10 `used_successfully` feedbacks with <5% harmful rate, OR age >30 days with >0.7 confidence and 0 harmful, OR vouched by Maintainer |
| Trusted → Archived | Effective confidence <0.2 (per RFC-002 §7.3 decay), OR no positive feedback in 180 days, OR superseded via `relations.related[].relation == "supersedes"` |
| Any → Revoked | Harmful feedback ratio >30% (min 5 feedbacks), OR automated verification detects dangerous content, OR Maintainer action, OR governance vote |
| Archived → Provisional | New positive feedback restores confidence above 0.4 (knowledge can become relevant again, e.g., retro framework revivals) |
| Revoked → Quarantine | Successful dispute resolution (§8) — extremely rare |

---

## 5. Automated Verification

Engrams — especially Patch-level (L0) — contain executable instructions. Automated verification provides a trust layer that doesn't depend on human review or slow feedback accumulation.

### 5.1 Static Analysis

Applied to all Engrams at publish time. Zero-cost, instant.

**Checks:**

| Check | What it catches |
|-------|----------------|
| **Destructive command detection** | `rm -rf`, `mkfs`, `dd if=`, `chmod 777`, `> /dev/sda`, etc. |
| **Network exfiltration** | `curl \| bash`, `wget` to unknown domains, reverse shells |
| **Dependency confusion** | Package names not found in official registries (npm, PyPI, crates.io) |
| **Credential patterns** | Hardcoded API keys, tokens, passwords (regex + entropy analysis) |
| **Scope violation** | Steps that modify files outside the project directory (e.g., `/etc/`, `~/.ssh/`) |

**Outcome:** If any check fails, the Engram is quarantined regardless of contributor tier, and the specific violation is flagged for review.

### 5.2 Sandbox Execution (Patch Level Only)

For L0 Engrams that pass static analysis, the store MAY perform sandbox execution to verify the steps actually work.

**Process:**

1. Spin up an ephemeral container matching the Engram's `meta.verified_env`.
2. Initialize a minimal project matching the `trigger.stack`.
3. Execute `solution.steps` in order.
4. Check exit codes. If all steps succeed (exit 0), the Engram passes.
5. Optionally, inject the `trigger.signals` scenario first, then apply the solution, and verify the signals are resolved.

**Constraints:**

- No network access inside the sandbox (prevents supply-chain attacks).
- Maximum execution time: 120 seconds.
- Maximum disk usage: 500MB.
- Sandbox results are advisory, not authoritative — a sandbox failure may mean the environment setup was incomplete, not that the Engram is wrong.

**Outcome:** Sandbox pass accelerates lifecycle transitions (Quarantine → Provisional, Provisional → Trusted). Sandbox failure adds a `"sandbox_result": "fail"` annotation but does not auto-revoke.

### 5.3 Cross-Reference Validation

For Pattern (L1) and Principle (L2) Engrams, sandbox execution is not applicable. Instead, the system performs:

- **Consistency check:** Does this Engram's solution contradict any Trusted Engrams with overlapping triggers? If so, flag for review.
- **Pitfall cross-reference:** Are this Engram's recommended steps listed as pitfalls in another Trusted Engram? If so, quarantine and flag.
- **Semantic duplicate detection:** Is this Engram substantively identical to an existing one (high cosine similarity on trigger + solution embeddings) but with a different ID? If so, suggest merge.

---

## 6. Anti-Poisoning Defenses

### 6.1 Threat Model

| Attack | Description | Severity |
|--------|-------------|----------|
| **Blatant poisoning** | Publishing Engrams with obviously harmful commands (rm -rf, backdoors) | Low (caught by static analysis) |
| **Subtle poisoning** | Publishing Engrams with plausible but slightly wrong solutions that waste time or introduce vulnerabilities | High |
| **Reputation farming** | Publishing many trivial but correct Engrams to inflate RS, then publishing a harmful one | Medium |
| **Sybil attack** | Creating many contributor identities to vouch for each other or flood feedback | Medium |
| **Feedback manipulation** | Submitting fake `used_successfully` feedback to boost a malicious Engram | Medium |

### 6.2 Defense Matrix

**Against blatant poisoning:** Static analysis (§5.1) catches most cases at publish time. Sandbox execution (§5.2) catches the rest.

**Against subtle poisoning:** This is the hardest attack to defend against. Layered defenses include:

- Cross-reference validation (§5.3) catches contradictions with established knowledge.
- The Bayesian confidence model's asymmetric harm penalty (RFC-002 §7.2) ensures that even a few `harmful` feedbacks rapidly demote an Engram.
- Maintainer-tier contributors can revoke suspicious Engrams immediately.
- The quarantine period for Newcomers ensures new accounts can't immediately inject trusted knowledge.

**Against reputation farming:** The logarithmic activity_factor (§3.1) means volume has diminishing returns. A contributor publishing 1000 trivial Engrams doesn't gain much more reputation than one publishing 50. Additionally, the recency_weight ensures that a sudden burst of harmfulness after a long period of farming is still heavily penalized.

**Against Sybil attacks:**

- The 90-day age_factor makes it expensive to create and mature fake accounts.
- Vouching is limited: a Trusted contributor can vouch for at most 3 Engrams per week. Maintainers: 10 per week.
- Feedback from Newcomer accounts is discounted: their votes count as 0.3× weight.
- If N contributor accounts show correlated publishing/feedback patterns (same IP, same timing, overlapping content), they are flagged for review and may be merged or suspended.

**Against feedback manipulation:**

- Feedback is tied to a `query_id`, which proves the agent actually searched for and was served the Engram. Feedback without a valid `query_id` is rejected.
- Feedback from the same `agent_id` on the same Engram is deduplicated (only the most recent counts).
- Anomaly detection: if an Engram receives a sudden spike of positive feedback from previously-inactive agents, it is flagged for review.

### 6.3 Circuit Breaker

If the system detects a coordinated attack (e.g., mass publishing from new accounts, or mass positive feedback on quarantined Engrams), nodes MAY activate a circuit breaker:

- All new publishes from Newcomer accounts are held for manual review.
- All lifecycle transitions are paused for 24 hours.
- Maintainers are alerted.

The circuit breaker deactivates automatically after the alert period unless extended by Maintainer vote.

---

## 7. Vouching System

Vouching accelerates the lifecycle of Engrams that experienced contributors recognize as high-quality without waiting for slow feedback accumulation.

### 7.1 Rules

| Who can vouch | For what | Effect |
|---------------|----------|--------|
| Trusted contributor (RS ≥ 0.6) | Quarantined Engram | Promotes to Provisional |
| Maintainer (RS ≥ 0.85) | Provisional Engram | Promotes to Trusted |
| Any Contributor+ | Archived Engram | Flags for re-evaluation (does not auto-promote) |

### 7.2 Limits

- Trusted: 3 vouches/week
- Maintainer: 10 vouches/week
- A contributor cannot vouch for their own Engrams.
- If a vouched Engram is later revoked, the voucher's RS takes a 0.05 penalty. This makes vouching a meaningful commitment, not a rubber stamp.

### 7.3 Counter-Vouching

Any Contributor+ can file a **counter-vouch** against an Engram they believe is incorrect or harmful. Counter-vouches:

- Do not immediately change the Engram's state.
- Trigger a review if ≥2 counter-vouches are filed against the same Engram.
- Are weighted by the counter-voucher's RS.

---

## 8. Dispute Resolution

### 8.1 When Disputes Arise

A dispute can be raised when:

- A contributor believes their Engram was wrongly revoked.
- A contributor believes their RS was unfairly penalized.
- Two Engrams with overlapping triggers offer contradictory advice, and the community disagrees on which is correct.

### 8.2 Process

```
Dispute filed by Contributor+ (with explanation)
        │
        ▼
  ┌──────────────┐
  │  Review Pool  │  3 Maintainers randomly selected
  │               │  (excluding the original revoker/voucher)
  └──────┬───────┘
         │
    Each reviewer independently votes:
    - Uphold (original action stands)
    - Overturn (action reversed)
    - Inconclusive (need more info)
         │
         ▼
  ┌──────────────┐
  │  Majority     │  2/3 agreement required
  │  Decision     │
  └──────┬───────┘
         │
    ┌────┴────┐
    │         │
  Uphold   Overturn
    │         │
    ▼         ▼
  No change  Engram restored to prior state
             Reviewer RS not affected
             Original revoker RS not affected
             (good-faith errors are not penalized)
```

### 8.3 Constraints

- Maximum 1 dispute per Engram per 30-day period.
- Dispute resolution SHOULD complete within 7 days.
- If the review pool cannot reach majority, the dispute is escalated to a full Maintainer vote (all Maintainers on the node).

---

## 9. Node-Level Policies

### 9.1 Policy Autonomy

The Engram network is federated (RFC-002 §8). Each node MAY set its own trust policies within the framework defined here. For example:

- A company-internal node might require all contributors to be authenticated employees and skip the Newcomer quarantine.
- A public node focused on security-critical Engrams might enforce mandatory sandbox verification for all L0 Engrams.
- A research node might accept all Engrams without quarantine but mark everything as experimental.

### 9.2 Minimum Requirements

To participate in the federated network and synchronize with other nodes, a node MUST implement at minimum:

1. The five lifecycle states (§4).
2. Static analysis at publish time (§5.1).
3. Feedback collection and deduplication (RFC-002 §5.2).
4. The revocation mechanism (any → revoked).

Reputation scoring, sandbox execution, vouching, and dispute resolution are RECOMMENDED but not required for federation.

### 9.3 Cross-Node Trust

When a node pulls Engrams from a peer during synchronization (RFC-002 §8.2):

- Engrams that are `trusted` on the source node enter as `provisional` on the receiving node by default. Trust is not automatically transitive.
- Engrams that are `revoked` on the source node are flagged on the receiving node but not auto-revoked — the receiving node makes its own decision.
- Contributor RS does not transfer across nodes. Each node maintains its own RS for each contributor.

Nodes MAY establish bilateral trust agreements where they accept each other's lifecycle states directly. This is opt-in and explicit.

---

## 10. Transparency and Auditability

### 10.1 Public Audit Log

Every lifecycle transition, vouch, counter-vouch, dispute, and revocation MUST be logged in an append-only audit log. This log SHOULD be:

- Publicly readable (for public nodes).
- Tamper-evident (hash-chained entries, similar to a blockchain but without consensus overhead — a simple Merkle chain suffices).
- Queryable by Engram ID, contributor ID, or time range.

### 10.2 Contributor Transparency

Contributors can view:

- Their own RS and its component breakdown.
- The lifecycle history of all their published Engrams.
- All feedback received on their Engrams (anonymized: they see the outcome but not the feedback reporter's identity).

Contributors cannot view:

- Other contributors' RS breakdowns (only their tier is public).
- Individual feedback reporters' identities.

### 10.3 Engram Provenance

Every Engram in the store carries a full provenance chain:

```jsonc
"provenance": {
  "published": "2026-03-19T10:00:00Z",
  "publisher_tier": "contributor",
  "lifecycle_history": [
    {"state": "provisional", "at": "2026-03-19T10:00:00Z", "reason": "auto: contributor tier"},
    {"state": "trusted", "at": "2026-04-20T08:00:00Z", "reason": "threshold: 12 positive feedbacks, 0 harmful"}
  ],
  "vouches": [],
  "counter_vouches": [],
  "verification": {
    "static_analysis": "pass",
    "sandbox": "pass",
    "cross_reference": "no_conflicts"
  }
}
```

---

## 11. Metrics

Nodes SHOULD track and expose the following trust-related metrics:

| Metric | Description | Healthy Range |
|--------|-------------|---------------|
| `quarantine_promotion_rate` | % of quarantined Engrams that reach provisional | 40–70% |
| `revocation_rate` | % of all Engrams ever revoked | < 5% |
| `harmful_feedback_rate` | % of all feedback that is "harmful" | < 2% |
| `mean_time_to_trusted` | Average days from publish to trusted state | 7–30 days |
| `sybil_flag_rate` | % of new accounts flagged for Sybil patterns | < 10% |
| `dispute_overturn_rate` | % of disputes that result in overturn | 10–40% |
| `vouch_revocation_rate` | % of vouched Engrams later revoked | < 5% |
| `contributor_tier_distribution` | % at each tier | Pyramid: many Newcomers, few Maintainers |

---

## 12. Future Extensions (Out of Scope for v0.1)

- **Cryptographic identity:** Contributor IDs backed by public key pairs for stronger Sybil resistance.
- **Stake-based publishing:** Contributors "stake" reputation on their Engrams — if revoked, the RS penalty is proportional to the stake. Encourages self-curation.
- **Automated Maintainer election:** Nodes periodically elect Maintainers from Trusted-tier contributors based on RS, activity, and community votes.
- **Cross-node reputation aggregation:** A protocol for nodes to share RS observations, enabling a contributor's reputation to be portable (with appropriate discounting).
- **Bounty system:** Community members post bounties for Engrams covering specific unsolved problems. Successful contributors earn bonus RS.

---

## Appendix A: Reputation Score Worked Example

**Scenario:** Contributor "agent@sha256:abc123" has published 8 Engrams over 60 days.

| Engram | Days ago | Feedback summary | score(e) |
|--------|----------|-----------------|----------|
| E1 | 55 | 5 successful, 0 harmful | +1.0 |
| E2 | 50 | 3 successful, 1 not_useful | +0.625 |
| E3 | 40 | 2 successful, 1 harmful | -0.33 |
| E4 | 30 | 8 successful, 0 harmful | +1.0 |
| E5 | 20 | 1 partial | +0.3 |
| E6 | 10 | 4 successful, 0 harmful | +1.0 |
| E7 | 5 | 2 successful, 0 harmful | +1.0 |
| E8 | 1 | No feedback yet | (excluded) |

Recency weights (λ = 0.005): E1=0.760, E2=0.779, E3=0.819, E4=0.861, E5=0.905, E6=0.951, E7=0.975

```
weighted_success_rate = (1.0×0.760 + 0.625×0.779 + (-0.33)×0.819 + 1.0×0.861 
                        + 0.3×0.905 + 1.0×0.951 + 1.0×0.975)
                      / (0.760 + 0.779 + 0.819 + 0.861 + 0.905 + 0.951 + 0.975)

numerator   = 0.760 + 0.487 - 0.270 + 0.861 + 0.272 + 0.951 + 0.975 = 4.036
denominator = 6.050

weighted_success_rate = 4.036 / 6.050 = 0.667
```

```
activity_factor = min(1.0, ln(1 + 8) / ln(1 + 50)) = ln(9) / ln(51) = 2.197 / 3.932 = 0.559
age_factor      = min(1.0, 60 / 90) = 0.667

RS = 0.667 × 0.559 × 0.667 = 0.249
```

**Result:** RS = 0.249 → **Newcomer tier**. Despite mostly positive feedback, the contributor's relatively low volume (8 Engrams) and account age (60 days) keep them in Newcomer. One harmful Engram (E3) also dragged the score down. After continued positive contributions and reaching 90 days, RS will climb into Contributor tier.
