import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { SearchResponse, PublishResponse, FeedbackResponse } from '../shared/types.js';
import { extractEngram } from './extractor.js';

const DEFAULT_STORE_URL = 'http://localhost:3333';

function getStoreUrl(): string {
  return process.env.ENGRAM_STORE_URL || DEFAULT_STORE_URL;
}

async function storePost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${getStoreUrl()}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json() as Promise<T>;
}

export function registerTools(server: McpServer) {
  // engram_search
  server.tool(
    'engram_search',
    'Search the Engram collective memory for relevant agent experiences',
    {
      intent: z.string().optional().describe('What you are trying to do'),
      signals: z.array(z.string()).optional().describe('Error messages or symptoms'),
      stack: z.record(z.string(), z.string()).optional().describe('Current technology versions'),
      limit: z.number().default(3).describe('Max results to return'),
    },
    async ({ intent, signals, stack, limit }) => {
      const res = await storePost<SearchResponse>('/v1/engrams/search', {
        intent,
        signals: signals || [],
        stack: stack || {},
        limit,
        render_format: 'agent',
      });

      if (res.results.length === 0) {
        return { content: [{ type: 'text' as const, text: 'No relevant Engrams found.' }] };
      }

      const text = res.results
        .map((r, i) => `--- Result ${i + 1} (score: ${r.score}, confidence: ${r.confidence}) ---\n${r.rendered}`)
        .join('\n\n');

      return {
        content: [{ type: 'text' as const, text: `Found ${res.results.length} Engram(s):\n\n${text}\n\nQuery ID: ${res.query_id}` }],
      };
    },
  );

  // engram_report
  server.tool(
    'engram_report',
    'Report whether a retrieved Engram was helpful',
    {
      engram_id: z.string().describe('The Engram ID you used'),
      outcome: z.enum(['used_successfully', 'used_partially', 'not_useful', 'harmful']).describe('What happened'),
      notes: z.string().optional().describe('Additional context'),
    },
    async ({ engram_id, outcome, notes }) => {
      const res = await storePost<FeedbackResponse>('/v1/engrams/feedback', {
        engram_id,
        outcome,
        notes,
      });

      return {
        content: [{ type: 'text' as const, text: `Feedback recorded. New confidence: ${res.new_confidence}${res.lifecycle_changed ? `. Lifecycle changed to: ${res.new_lifecycle}` : ''}` }],
      };
    },
  );

  // engram_contribute
  server.tool(
    'engram_contribute',
    'Contribute a new Engram from your experience solving a problem',
    {
      task_description: z.string().describe('What you just accomplished'),
      execution_summary: z.string().describe('Key steps, errors encountered, final solution'),
      stack: z.record(z.string(), z.string()).describe('Technology versions involved'),
    },
    async ({ task_description, execution_summary, stack }) => {
      // Extract structured Engram from raw summary (RFC-004)
      const engram = extractEngram(task_description, execution_summary, stack);

      const res = await storePost<PublishResponse>('/v1/engrams/publish', { engram });

      return {
        content: [{ type: 'text' as const, text: `Engram published: ${res.engram_id}\nStatus: ${res.status}\nLifecycle: ${res.lifecycle}${res.warnings?.length ? `\nWarnings: ${res.warnings.join(', ')}` : ''}` }],
      };
    },
  );
}
