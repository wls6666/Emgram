import { Command } from 'commander';
import { apiPost } from '../api.js';
import { formatSearchResults } from '../formatter.js';
import type { SearchResponse } from '../../shared/types.js';

export const searchCommand = new Command('search')
  .description('Search for relevant Engrams')
  .argument('[query]', 'Search query text')
  .option('-s, --signal <signals...>', 'Specific error signals')
  .option('--stack <entries...>', 'Stack versions (e.g., next.js=15.2.1)')
  .option('-l, --limit <n>', 'Max results', '5')
  .option('--json', 'Output raw JSON')
  .action(async (query, opts) => {
    const signals: string[] = opts.signal || (query ? [query] : []);
    const stack: Record<string, string> = {};
    if (opts.stack) {
      for (const entry of opts.stack) {
        const [k, v] = entry.split('=');
        if (k && v) stack[k] = v;
      }
    }

    try {
      const res = await apiPost<SearchResponse>('/v1/engrams/search', {
        intent: query,
        signals,
        stack,
        limit: parseInt(opts.limit, 10),
      });

      if (opts.json) {
        console.log(JSON.stringify(res, null, 2));
      } else {
        console.log(formatSearchResults(res.results, query || signals.join(' ')));
        console.log(`(${res.pipeline_ms}ms, ${res.total_candidates} candidates)`);
      }
    } catch (e) {
      console.error(`Search failed: ${(e as Error).message}`);
      process.exit(1);
    }
  });
