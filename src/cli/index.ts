import { Command } from 'commander';
import { searchCommand } from './commands/search.js';
import { publishCommand } from './commands/publish.js';
import { feedbackCommand } from './commands/feedback.js';
import { listCommand } from './commands/list.js';
import { showCommand } from './commands/show.js';
import { serveCommand } from './commands/serve.js';
import { seedCommand } from './commands/seed.js';

const program = new Command();

program
  .name('engram')
  .description('Engram — Collective Memory for AI Agents')
  .version('0.1.0');

program.addCommand(searchCommand);
program.addCommand(publishCommand);
program.addCommand(feedbackCommand);
program.addCommand(listCommand);
program.addCommand(showCommand);
program.addCommand(serveCommand);
program.addCommand(seedCommand);

program.parse();
