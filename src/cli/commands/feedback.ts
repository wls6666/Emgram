import { Command } from 'commander';
import { apiPost } from '../api.js';
import type { FeedbackResponse } from '../../shared/types.js';

export const feedbackCommand = new Command('feedback')
  .description('Submit feedback on an Engram')
  .argument('<engram-id>', 'Engram ID')
  .option('-q, --query-id <id>', 'Query ID from search')
  .option('-o, --outcome <outcome>', 'Outcome: used_successfully, used_partially, not_useful, harmful', 'used_successfully')
  .option('-n, --notes <text>', 'Additional notes')
  .action(async (engramId, opts) => {
    try {
      const res = await apiPost<FeedbackResponse>('/v1/engrams/feedback', {
        engram_id: engramId,
        query_id: opts.queryId,
        outcome: opts.outcome,
        notes: opts.notes,
      });

      console.log(`Feedback recorded.`);
      console.log(`New confidence: ${res.new_confidence}`);
      if (res.lifecycle_changed) {
        console.log(`Lifecycle changed to: ${res.new_lifecycle}`);
      }
    } catch (e) {
      console.error(`Feedback failed: ${(e as Error).message}`);
      process.exit(1);
    }
  });
