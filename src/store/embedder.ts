import { pipeline, type FeatureExtractionPipeline } from '@xenova/transformers';
import { DEFAULT_MODEL, EMBEDDING_DIM } from '../shared/constants.js';

let extractor: FeatureExtractionPipeline | null = null;

/** Lazily load the embedding model. First call is slow (~2-3s). */
export async function getEmbedder(): Promise<FeatureExtractionPipeline> {
  if (!extractor) {
    extractor = await pipeline('feature-extraction', process.env.ENGRAM_MODEL || DEFAULT_MODEL, {
      quantized: true,
    }) as FeatureExtractionPipeline;
  }
  return extractor;
}

/** Embed a single text string into a Float32Array. */
export async function embed(text: string): Promise<Float32Array> {
  const model = await getEmbedder();
  const output = await model(text, { pooling: 'mean', normalize: true });
  return new Float32Array(output.data as Float64Array);
}

/** Embed multiple texts. */
export async function embedBatch(texts: string[]): Promise<Float32Array[]> {
  const results: Float32Array[] = [];
  for (const text of texts) {
    results.push(await embed(text));
  }
  return results;
}

/** Cosine similarity between two vectors. */
export function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

/** Serialize Float32Array to Buffer for SQLite storage. */
export function embeddingToBuffer(embedding: Float32Array): Buffer {
  return Buffer.from(embedding.buffer, embedding.byteOffset, embedding.byteLength);
}

/** Deserialize Buffer back to Float32Array. */
export function bufferToEmbedding(buf: Uint8Array): Float32Array {
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return new Float32Array(ab);
}
