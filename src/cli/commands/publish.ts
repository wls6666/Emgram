import { Command } from 'commander';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { apiPost } from '../api.js';
import type { PublishResponse } from '../../shared/types.js';

function ask(rl: ReturnType<typeof createInterface>, question: string): Promise<string> {
  return new Promise((resolve) => rl.question(question, resolve));
}

async function interactivePublish() {
  const rl = createInterface({ input: process.stdin, output: process.stdout });

  try {
    console.log('Engram Interactive Publisher\n');

    // Level
    const levelStr = await ask(rl, 'Level (0=Patch, 1=Pattern, 2=Principle): ');
    const level = parseInt(levelStr, 10);
    if (![0, 1, 2].includes(level)) {
      console.error('Invalid level. Must be 0, 1, or 2.');
      return;
    }

    // Trigger
    const intent = await ask(rl, 'Intent (what problem does this solve?): ');
    const signalsRaw = await ask(rl, 'Signals (comma-separated error messages/symptoms): ');
    const signals = signalsRaw.split(',').map((s) => s.trim()).filter(Boolean);
    const stackRaw = await ask(rl, 'Stack (e.g., node>=20,react>=18): ');
    const stack: Record<string, string> = {};
    for (const entry of stackRaw.split(',').map((s) => s.trim()).filter(Boolean)) {
      const match = entry.match(/^([^>=<]+)(.*)/);
      if (match) stack[match[1].trim()] = match[2].trim() || '*';
    }

    // Solution (level-dependent)
    let solution: Record<string, unknown>;
    if (level === 0) {
      console.log('\nEnter solution steps (empty line to finish):');
      const steps: Array<{ action: string; target: string; note?: string }> = [];
      let i = 1;
      while (true) {
        const action = await ask(rl, `  Step ${i} action (install/create_file/modify_file/run_cmd/configure/verify, or empty to finish): `);
        if (!action) break;
        const target = await ask(rl, `  Step ${i} target: `);
        const note = await ask(rl, `  Step ${i} note (optional): `);
        steps.push({ action, target, ...(note ? { note } : {}) });
        i++;
      }
      const verification = await ask(rl, 'Verification command (optional): ');
      solution = { steps, ...(verification ? { verification } : {}) };
    } else if (level === 1) {
      console.log('\nEnter decision tree (empty "when" to finish):');
      const decision_tree: Array<{ when: string; branches: Array<{ condition: string; action: string }> }> = [];
      while (true) {
        const when = await ask(rl, '  When: ');
        if (!when) break;
        const branches: Array<{ condition: string; action: string }> = [];
        while (true) {
          const condition = await ask(rl, '    If (empty to finish branches): ');
          if (!condition) break;
          const action = await ask(rl, '    Then: ');
          branches.push({ condition, action });
        }
        decision_tree.push({ when, branches });
      }
      const default_branch = await ask(rl, 'Default branch (optional): ');
      solution = { decision_tree, ...(default_branch ? { default_branch } : {}) };
    } else {
      const heuristic = await ask(rl, 'Heuristic: ');
      const rationale = await ask(rl, 'Rationale: ');
      const exceptionsRaw = await ask(rl, 'Exceptions (comma-separated, optional): ');
      const exceptions = exceptionsRaw.split(',').map((s) => s.trim()).filter(Boolean);
      solution = { heuristic, rationale, ...(exceptions.length ? { exceptions } : {}) };
    }

    // Pitfalls
    console.log('\nEnter pitfalls (empty "wrong" to finish):');
    const pitfalls: Array<{ wrong: string; why: string }> = [];
    while (true) {
      const wrong = await ask(rl, '  Wrong approach: ');
      if (!wrong) break;
      const why = await ask(rl, '  Why it fails: ');
      pitfalls.push({ wrong, why });
    }
    if (pitfalls.length === 0) {
      console.error('At least one pitfall is required.');
      return;
    }

    // Meta
    const tagsRaw = await ask(rl, 'Tags (comma-separated, optional): ');
    const tags = tagsRaw.split(',').map((s) => s.trim()).filter(Boolean);
    const contributor = await ask(rl, 'Contributor ID (optional): ') || 'anonymous';

    const engram = {
      level,
      trigger: { intent, signals, stack },
      solution,
      pitfalls,
      meta: {
        confidence: 0.5,
        created: new Date().toISOString().split('T')[0],
        contributor,
        ...(tags.length ? { tags } : {}),
      },
    };

    console.log('\nPublishing...');
    const res = await apiPost<PublishResponse>('/v1/engrams/publish', { engram });

    console.log(`\nPublished: ${res.engram_id}`);
    console.log(`Status:    ${res.status}`);
    console.log(`Lifecycle: ${res.lifecycle}`);
    if (res.warnings?.length) {
      console.log('Warnings:');
      for (const w of res.warnings) {
        console.log(`  ⚠ ${w}`);
      }
    }
  } finally {
    rl.close();
  }
}

export const publishCommand = new Command('publish')
  .description('Publish an Engram from a JSON file or interactively')
  .argument('[file]', 'Path to Engram JSON file')
  .option('-i, --interactive', 'Guided wizard mode')
  .action(async (file, opts) => {
    if (opts.interactive || !file) {
      if (!file && !opts.interactive) {
        console.error('Provide a file path or use --interactive');
        process.exit(1);
      }
      await interactivePublish();
      return;
    }

    try {
      const content = readFileSync(file, 'utf-8');
      const engram = JSON.parse(content);

      const res = await apiPost<PublishResponse>('/v1/engrams/publish', { engram });

      console.log(`Published: ${res.engram_id}`);
      console.log(`Status:    ${res.status}`);
      console.log(`Lifecycle: ${res.lifecycle}`);
      if (res.warnings?.length) {
        console.log('Warnings:');
        for (const w of res.warnings) {
          console.log(`  ⚠ ${w}`);
        }
      }
    } catch (e) {
      console.error(`Publish failed: ${(e as Error).message}`);
      process.exit(1);
    }
  });
