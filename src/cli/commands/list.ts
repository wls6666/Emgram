import { Command } from 'commander';
import { apiGet } from '../api.js';

export const listCommand = new Command('list')
  .description('List stored Engrams')
  .option('--lifecycle <state>', 'Filter by lifecycle state')
  .option('-l, --limit <n>', 'Max results', '20')
  .action(async (opts) => {
    try {
      let path = `/v1/engrams?limit=${opts.limit}`;
      if (opts.lifecycle) path += `&lifecycle=${opts.lifecycle}`;

      const res = await apiGet<{ engrams: Array<{ id: string; level: number; lifecycle: string; confidence: number; content: string; created_at: string }>; total: number }>(path);

      if (res.engrams.length === 0) {
        console.log('No Engrams found.');
        return;
      }

      const levels = ['L0', 'L1', 'L2'];
      console.log(`${res.total} Engram(s):\n`);
      for (const e of res.engrams) {
        const content = JSON.parse(e.content);
        const level = levels[e.level] || `L${e.level}`;
        console.log(`  [${level}] ${e.id.slice(0, 12)}  conf: ${e.confidence.toFixed(2)}  ${e.lifecycle}`);
        console.log(`       ${content.trigger.intent}`);
        console.log('');
      }
    } catch (e) {
      console.error(`List failed: ${(e as Error).message}`);
      process.exit(1);
    }
  });
