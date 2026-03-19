import initSqlJs from 'sql.js';
import type { Database } from 'sql.js';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { DEFAULT_DB_PATH } from '../shared/constants.js';
import type { LifecycleState } from '../shared/types.js';

let db: Database | null = null;
let dbPath = DEFAULT_DB_PATH;

function persist() {
  if (db) {
    const data = db.export();
    writeFileSync(dbPath, Buffer.from(data));
  }
}

export async function getDb(path?: string): Promise<Database> {
  if (db) return db;

  if (path) dbPath = path;
  const SQL = await initSqlJs();

  if (existsSync(dbPath)) {
    const fileBuffer = readFileSync(dbPath);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  migrate(db);
  return db;
}

function migrate(database: Database) {
  database.run(`
    CREATE TABLE IF NOT EXISTS engrams (
      id TEXT PRIMARY KEY,
      level INTEGER NOT NULL,
      content TEXT NOT NULL,
      rendered TEXT,
      lifecycle TEXT DEFAULT 'provisional',
      confidence REAL DEFAULT 0.5,
      embedding BLOB,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );
  `);

  // Separate text search columns table (replaces FTS5 which sql.js doesn't support)
  database.run(`
    CREATE TABLE IF NOT EXISTS engrams_text (
      engram_id TEXT PRIMARY KEY REFERENCES engrams(id),
      intent TEXT,
      signals TEXT,
      stack TEXT,
      tags TEXT
    );
  `);

  database.run(`
    CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      query_id TEXT,
      engram_id TEXT REFERENCES engrams(id),
      outcome TEXT CHECK(outcome IN ('used_successfully','used_partially','not_useful','harmful')),
      agent_id TEXT,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  database.run(`
    CREATE TABLE IF NOT EXISTS queries (
      query_id TEXT PRIMARY KEY,
      query TEXT NOT NULL,
      results TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  persist();
}

// --- Query helpers ---

export interface EngramRow {
  id: string;
  level: number;
  content: string;
  rendered: string | null;
  lifecycle: string;
  confidence: number;
  embedding: Uint8Array | null;
  created_at: string;
  updated_at: string;
}

export function insertEngram(
  id: string,
  level: number,
  content: string,
  rendered: string | null,
  lifecycle: LifecycleState,
  confidence: number,
  embedding: Buffer | null,
  intent: string,
  signals: string,
  stack: string,
  tags: string,
): void {
  const database = db!;

  database.run(
    `INSERT INTO engrams (id, level, content, rendered, lifecycle, confidence, embedding)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, level, content, rendered, lifecycle, confidence, embedding]
  );

  database.run(
    `INSERT INTO engrams_text (engram_id, intent, signals, stack, tags)
     VALUES (?, ?, ?, ?, ?)`,
    [id, intent, signals, stack, tags]
  );

  persist();
}

export function getEngramById(id: string): EngramRow | null {
  const result = db!.exec(`SELECT * FROM engrams WHERE id = ?`, [id]);
  if (result.length === 0 || result[0].values.length === 0) return null;
  return rowToEngram(result[0].columns, result[0].values[0]);
}

export function engramExists(id: string): boolean {
  const result = db!.exec(`SELECT 1 FROM engrams WHERE id = ?`, [id]);
  return result.length > 0 && result[0].values.length > 0;
}

/**
 * Text search using LIKE on the engrams_text table.
 * Splits query into terms and matches any column containing any term.
 * Returns results scored by number of term matches (simple BM25 approximation).
 */
export function searchText(query: string, limit: number): Array<EngramRow & { rank: number }> {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  // Build WHERE clause: each term matches any text column
  const conditions = terms.map(
    () => `(LOWER(t.intent || ' ' || t.signals || ' ' || t.stack || ' ' || t.tags) LIKE ?)`
  );
  const params: unknown[] = terms.map((t) => `%${t}%`);
  params.push(limit);

  const sql = `
    SELECT e.*, (${terms.map(
      (_, i) => `CASE WHEN LOWER(t.intent || ' ' || t.signals || ' ' || t.stack || ' ' || t.tags) LIKE ? THEN 1 ELSE 0 END`
    ).join(' + ')}) as match_score
    FROM engrams e
    JOIN engrams_text t ON t.engram_id = e.id
    WHERE ${conditions.join(' OR ')}
    ORDER BY match_score DESC
    LIMIT ?
  `;

  // Params: scoring params (one per term) + filter params (one per term) + limit
  const allParams: unknown[] = [
    ...terms.map((t) => `%${t}%`),  // for CASE expressions
    ...terms.map((t) => `%${t}%`),  // for WHERE conditions
    limit,
  ];

  const result = db!.exec(sql, allParams);
  if (result.length === 0) return [];

  return result[0].values.map((row: unknown[]) => {
    const scoreIdx = result[0].columns.indexOf('match_score');
    const matchScore = (row[scoreIdx] as number) / terms.length; // normalize to 0-1
    const cols = result[0].columns.filter((c) => c !== 'match_score');
    const vals = row.filter((_, i) => i !== scoreIdx);
    return {
      ...rowToEngram(cols, vals),
      rank: matchScore,
    };
  });
}

export function getAllEngrams(limit = 100): EngramRow[] {
  const result = db!.exec(`SELECT * FROM engrams ORDER BY created_at DESC LIMIT ?`, [limit]);
  if (result.length === 0) return [];
  return result[0].values.map((row: unknown[]) => rowToEngram(result[0].columns, row));
}

export function getAllEngramsWithEmbeddings(): Array<EngramRow & { rowid: number }> {
  const result = db!.exec(
    `SELECT rowid, * FROM engrams WHERE embedding IS NOT NULL`
  );
  if (result.length === 0) return [];
  return result[0].values.map((row: unknown[]) => ({
    rowid: row[0] as number,
    ...rowToEngram(result[0].columns.slice(1), row.slice(1)),
  }));
}

export function updateEngramConfidence(id: string, confidence: number): void {
  db!.run(
    `UPDATE engrams SET confidence = ?, updated_at = datetime('now') WHERE id = ?`,
    [confidence, id]
  );
  persist();
}

export function updateEngramLifecycle(id: string, lifecycle: LifecycleState): void {
  db!.run(
    `UPDATE engrams SET lifecycle = ?, updated_at = datetime('now') WHERE id = ?`,
    [lifecycle, id]
  );
  persist();
}

export function insertFeedback(
  queryId: string | null,
  engramId: string,
  outcome: string,
  agentId: string | null,
  notes: string | null,
): void {
  db!.run(
    `INSERT INTO feedback (query_id, engram_id, outcome, agent_id, notes)
     VALUES (?, ?, ?, ?, ?)`,
    [queryId, engramId, outcome, agentId, notes]
  );
  persist();
}

export function getFeedbackForEngram(engramId: string): Array<{ outcome: string; created_at: string }> {
  const result = db!.exec(
    `SELECT outcome, created_at FROM feedback WHERE engram_id = ? ORDER BY created_at DESC`,
    [engramId]
  );
  if (result.length === 0) return [];
  return result[0].values.map((row: unknown[]) => ({
    outcome: row[0] as string,
    created_at: row[1] as string,
  }));
}

export function insertQuery(queryId: string, query: string, results: string | null): void {
  db!.run(
    `INSERT INTO queries (query_id, query, results) VALUES (?, ?, ?)`,
    [queryId, query, results]
  );
  persist();
}

export function listEngrams(
  lifecycle?: string,
  limit = 20,
): EngramRow[] {
  let sql = 'SELECT * FROM engrams';
  const params: unknown[] = [];
  if (lifecycle) {
    sql += ' WHERE lifecycle = ?';
    params.push(lifecycle);
  }
  sql += ' ORDER BY created_at DESC LIMIT ?';
  params.push(limit);

  const result = db!.exec(sql, params);
  if (result.length === 0) return [];
  return result[0].values.map((row: unknown[]) => rowToEngram(result[0].columns, row));
}

// --- Helpers ---

function rowToEngram(columns: string[], values: unknown[]): EngramRow {
  const obj: Record<string, unknown> = {};
  columns.forEach((col, i) => {
    obj[col] = values[i];
  });
  return obj as unknown as EngramRow;
}

export function closeDb(): void {
  if (db) {
    persist();
    db.close();
    db = null;
  }
}
