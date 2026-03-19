import { searchText, getAllEngramsWithEmbeddings, type EngramRow } from '../db.js';
import { embed, bufferToEmbedding, cosineSimilarity } from '../embedder.js';
import { RRF_K, STAGE1_CANDIDATE_LIMIT } from '../../shared/constants.js';

export interface SignalIndexResult {
  engram: EngramRow;
  score: number;
}

/**
 * Stage 1: Signal Index (RFC-002 §3.1)
 * Hybrid BM25 (FTS5) + semantic embedding search.
 * Fused via Reciprocal Rank Fusion (k=60).
 */
export async function signalIndex(
  signals: string[],
  intent?: string,
): Promise<SignalIndexResult[]> {
  const queryText = [...signals, ...(intent ? [intent] : [])].join(' ');
  if (!queryText.trim()) return [];

  // BM25 approximation via LIKE text search
  const bm25Results = searchText(queryText, STAGE1_CANDIDATE_LIMIT);

  // Semantic embedding search
  const queryEmbedding = await embed(queryText);
  const allWithEmbeddings = getAllEngramsWithEmbeddings();

  const embeddingScored = allWithEmbeddings
    .map((row) => ({
      engram: row as EngramRow,
      similarity: row.embedding
        ? cosineSimilarity(queryEmbedding, bufferToEmbedding(row.embedding))
        : 0,
    }))
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, STAGE1_CANDIDATE_LIMIT);

  // Reciprocal Rank Fusion
  const scoreMap = new Map<string, { engram: EngramRow; score: number }>();

  bm25Results.forEach((row, rank) => {
    const rrfScore = 1 / (RRF_K + rank + 1);
    const existing = scoreMap.get(row.id);
    if (existing) {
      existing.score += rrfScore;
    } else {
      scoreMap.set(row.id, { engram: row, score: rrfScore });
    }
  });

  embeddingScored.forEach(({ engram, similarity }, rank) => {
    if (similarity <= 0) return;
    const rrfScore = 1 / (RRF_K + rank + 1);
    const existing = scoreMap.get(engram.id);
    if (existing) {
      existing.score += rrfScore;
    } else {
      scoreMap.set(engram.id, { engram, score: rrfScore });
    }
  });

  return Array.from(scoreMap.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, STAGE1_CANDIDATE_LIMIT);
}
