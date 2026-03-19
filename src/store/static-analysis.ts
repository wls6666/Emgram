/**
 * Static analysis checks for Engram content (RFC-003 §5.1).
 * Runs on every publish to detect potentially dangerous patterns.
 */

export interface AnalysisResult {
  safe: boolean;
  warnings: string[];
}

const DESTRUCTIVE_PATTERNS = [
  /rm\s+-rf\s/,
  /mkfs\b/,
  /dd\s+if=/,
  /chmod\s+777/,
  />\s*\/dev\//,
  /:(){ :\|:& };:/,  // fork bomb
  /format\s+[a-z]:/i, // Windows format
];

const EXFIL_PATTERNS = [
  /curl\s.*\|\s*bash/,
  /curl\s.*\|\s*sh/,
  /wget\s+(?!.*(?:npmjs\.org|registry\.npmjs|github\.com|githubusercontent))/,
  /nc\s+-[a-z]*\s+\d/,  // netcat
];

const CREDENTIAL_PATTERNS = [
  /sk-[a-zA-Z0-9]{20,}/,       // OpenAI-style keys
  /ghp_[a-zA-Z0-9]{36,}/,      // GitHub PATs
  /Bearer\s+[a-zA-Z0-9._-]{20,}/, // Bearer tokens
  /eyJ[a-zA-Z0-9_-]{10,}\./,   // JWT prefix
  /AKIA[A-Z0-9]{16}/,          // AWS access keys
  /-----BEGIN\s+(RSA\s+)?PRIVATE\s+KEY-----/, // Private keys
];

const SCOPE_PATTERNS = [
  /\/etc\//,
  /~\/\.ssh\//,
  /\/usr\//,
  /\/root\//,
  /C:\\Windows/i,
  /C:\\System/i,
];

function checkPatterns(text: string, patterns: RegExp[], category: string): string[] {
  const warnings: string[] = [];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      warnings.push(`[${category}] Suspicious pattern detected: ${match[0]}`);
    }
  }
  return warnings;
}

/**
 * Run all static analysis checks on an Engram's content.
 * Returns safe=false if any critical patterns are found.
 */
export function analyzeEngram(content: string): AnalysisResult {
  const warnings: string[] = [];

  warnings.push(...checkPatterns(content, DESTRUCTIVE_PATTERNS, 'DESTRUCTIVE'));
  warnings.push(...checkPatterns(content, EXFIL_PATTERNS, 'EXFILTRATION'));
  warnings.push(...checkPatterns(content, CREDENTIAL_PATTERNS, 'CREDENTIAL'));
  warnings.push(...checkPatterns(content, SCOPE_PATTERNS, 'SCOPE'));

  return {
    safe: warnings.length === 0,
    warnings,
  };
}
