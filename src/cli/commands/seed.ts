import { Command } from 'commander';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { apiPost } from '../api.js';
import type { PublishResponse } from '../../shared/types.js';

export const seedCommand = new Command('seed')
  .description('Import seed Engrams from a directory')
  .argument('<dir>', 'Directory containing Engram JSON files')
  .action(async (dir) => {
    try {
      const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
      if (files.length === 0) {
        console.log('No JSON files found in directory.');
        return;
      }

      console.log(`Importing ${files.length} Engram(s)...\n`);

      for (const file of files) {
        const path = join(dir, file);
        const content = readFileSync(path, 'utf-8');
        const engram = JSON.parse(content);

        try {
          const res = await apiPost<PublishResponse>('/v1/engrams/publish', { engram });
          console.log(`  ${file}: ${res.status} (${res.engram_id.slice(0, 12)})`);
        } catch (e) {
          console.log(`  ${file}: FAILED - ${(e as Error).message}`);
        }
      }

      console.log('\nDone.');
    } catch (e) {
      console.error(`Seed failed: ${(e as Error).message}`);
      process.exit(1);
    }
  });
