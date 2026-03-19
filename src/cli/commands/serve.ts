import { Command } from 'commander';
import { startServer } from '../../store/server.js';

export const serveCommand = new Command('serve')
  .description('Start the Engram store server')
  .option('-p, --port <port>', 'Port number', '3333')
  .action(async (opts) => {
    const port = parseInt(opts.port, 10);
    console.log(`Starting Engram Store on port ${port}...`);
    await startServer(port);
  });
