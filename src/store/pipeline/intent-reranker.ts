import type { EngramRow } from '../db.js';
import { embed, bufferToEmbedding, cosineSimilarity } from '../embedder.js';

export interface RerankedResult {
  engram: EngramRow;
  score: number;
}

/**
 * Stage 3: Intent Reranker (RFC-002 §3.3)
 * Semantic precision ranking via embedding cosine similarity on intent.
 * Reranks candidates by how well they match the query intent.
 */
export async function intentReranker(
  candidates: Array<{ engram: EngramRow; score: number }>,
  intent: string | undefined,
  signals: string[],
  limit: number,
): Promise<RerankedResult[]> {
  if (candidates.length === 0) return [];

  // Build rerank query from intent + signals
  const rerankText = intent || signals.join(' ');
  if (!rerankText.trim()) {
    return candidates.slice(0, limit);
  }

  const queryEmbedding = await embed(rerankText);

  const reranked = candidates.map(({ engram, score }) => {
    let intentScore = 0;
    if (engram.embedding) {
      const engramEmbedding = bufferToEmbedding(engram.embedding);
      intentScore = cosineSimilarity(queryEmbedding, engramEmbedding);
    }

    // Combine stage 1 score with intent similarity
    // Weight: 60% prior score, 40% intent match
    const combinedScore = 0.6 * score + 0.4 * intentScore;

    return { engram, score: combinedScore };
  });

  return reranked
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
