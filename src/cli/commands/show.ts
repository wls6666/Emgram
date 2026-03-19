import { Command } from 'commander';
import { apiGet } from '../api.js';
import { formatEngramDetail } from '../formatter.js';

export const showCommand = new Command('show')
  .description('Show details of a specific Engram')
  .argument('<id>', 'Engram ID (full or prefix)')
  .action(async (id) => {
    try {
      const res = await apiGet<{
        id: string;
        level: number;
        content: Record<string, unknown>;
        rendered: string | null;
        lifecycle: string;
        confidence: number;
        created_at: string;
      }>(`/v1/engrams/${id}`);

      console.log(formatEngramDetail(res));
    } catch (e) {
      console.error(`Show failed: ${(e as Error).message}`);
      process.exit(1);
    }
  });
