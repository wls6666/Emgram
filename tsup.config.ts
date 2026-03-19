import { defineConfig } from 'tsup';

export default defineConfig([
  {
    entry: ['src/store/server.ts'],
    outDir: 'dist/store',
    format: ['esm'],
    sourcemap: true,
    clean: true,
    dts: true,
  },
  {
    entry: ['src/cli/index.ts'],
    outDir: 'dist/cli',
    format: ['esm'],
    sourcemap: true,
    banner: { js: '#!/usr/bin/env node' },
  },
  {
    entry: ['src/mcp/server.ts'],
    outDir: 'dist/mcp',
    format: ['esm'],
    sourcemap: true,
  },
]);
