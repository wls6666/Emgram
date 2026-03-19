import type { SearchResponse, PublishResponse, FeedbackResponse } from '../shared/types.js';

const DEFAULT_BASE = 'http://localhost:3333';

function getBase(): string {
  return process.env.ENGRAM_URL || DEFAULT_BASE;
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${getBase()}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(`API error ${res.status}: ${JSON.stringify(err)}`);
  }
  return res.json() as Promise<T>;
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${getBase()}${path}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(`API error ${res.status}: ${JSON.stringify(err)}`);
  }
  return res.json() as Promise<T>;
}
