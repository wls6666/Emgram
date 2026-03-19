import type { SearchResult } from '../shared/types.js';

const LIFECYCLE_ICONS: Record<string, string> = {
  quarantine: '⊘',
  provisional: '◑',
  trusted: '⬤',
  archived: '◌',
  revoked: '✕',
};

const LEVEL_LABELS = ['L0', 'L1', 'L2'];

export function formatSearchResults(results: SearchResult[], query: string): string {
  if (results.length === 0) {
    return `No Engrams found for "${query}".`;
  }

  const lines: string[] = [];
  lines.push(`Found ${results.length} Engram${results.length > 1 ? 's' : ''} for "${query}":\n`);

  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    const icon = LIFECYCLE_ICONS[r.lifecycle] || '?';
    const level = LEVEL_LABELS[r.level] || `L${r.level}`;
    const id = r.engram_id.slice(0, 12);

    lines.push(`  #${i + 1} [${level}] ${id}  conf: ${r.confidence.toFixed(2)}  ${icon} ${r.lifecycle}`);

    if (r.rendered) {
      // Extract WHEN line from rendered text
      const whenMatch = r.rendered.match(/WHEN: (.+)/);
      if (whenMatch) lines.push(`     ${whenMatch[1]}`);

      // Extract signals (only between SIGNALS: and STACK:/SOLUTION:)
      const signalSection = r.rendered.match(/SIGNALS:\n([\s\S]*?)(?=\nSTACK:|\nSOLUTION:)/);
      if (signalSection) {
        const signalLines = signalSection[1].match(/• (.+)/g);
        if (signalLines) {
          const shortSignals = signalLines
            .map((s) => s.replace('• ', '').trim())
            .map((s) => s.length > 40 ? s.slice(0, 37) + '...' : s);
          lines.push(`     Signals: ${shortSignals.join(' | ')}`);
        }
      }

      // Count pitfalls and steps
      const pitfallCount = (r.rendered.match(/  ✗ /g) || []).length;
      const stepCount = (r.rendered.match(/  \d+\. /g) || []).length;
      const meta: string[] = [];
      if (pitfallCount) meta.push(`Pitfalls: ${pitfallCount}`);
      if (stepCount) meta.push(`Steps: ${stepCount}`);
      if (meta.length) lines.push(`     ${meta.join('  ')}`);
    }

    lines.push('');
  }

  lines.push('Use `engram show <id>` for full details.');
  return lines.join('\n');
}

export function formatEngramDetail(engram: {
  id: string;
  level: number;
  content: Record<string, unknown>;
  lifecycle: string;
  confidence: number;
  rendered: string | null;
  created_at: string;
}): string {
  const sep = '━'.repeat(50);
  const lines: string[] = [];
  const content = engram.content as {
    trigger: { intent: string; stack: Record<string, string> };
    meta: { tags?: string[]; created?: string };
  };

  lines.push(sep);
  lines.push(`ENGRAM: ${engram.id.slice(0, 12)}`);
  lines.push(sep);
  lines.push(`Level:      ${['Patch (L0)', 'Pattern (L1)', 'Principle (L2)'][engram.level]}`);
  lines.push(`Confidence: ${engram.confidence.toFixed(2)}`);
  lines.push(`Lifecycle:  ${engram.lifecycle}`);
  lines.push(`Created:    ${content.meta?.created || engram.created_at}`);

  const stack = Object.entries(content.trigger.stack).map(([k, v]) => `${k}${v}`).join(', ');
  if (stack) lines.push(`Stack:      ${stack}`);

  lines.push('');

  if (engram.rendered) {
    lines.push(engram.rendered);
  }

  lines.push(sep);
  return lines.join('\n');
}
