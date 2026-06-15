import type { ParsedRecord } from './parser.js';

export const MIN_SIGNIFICANT_CHARS = 3;

export const TRIVIAL_PATTERNS: RegExp[] = [
  /^[{}\(\);,\[\]]+$/,
  /^(return;?|break;?|continue;?)$/,
];

export interface LineResult {
  original: string;
  normalized: string;
  kept: boolean;
  trivial: boolean;
}

export interface SessionScore {
  sessionFile: string;
  totalScored: number;
  kept: number;
  keepRate: number;
  ageMs: number;
  lines: LineResult[];
}

export interface OverallScore {
  sessions: SessionScore[];
  totalScored: number;
  totalKept: number;
  keepRate: number;
}

export function normalizeLine(line: string): string {
  return line.trim().replace(/\s+/g, ' ');
}

export function isTrivial(normalized: string): boolean {
  if (normalized.length === 0) return true;
  const nonWhitespace = normalized.replace(/\s/g, '').length;
  if (nonWhitespace < MIN_SIGNIFICANT_CHARS) return true;
  return TRIVIAL_PATTERNS.some((p) => p.test(normalized));
}

export function scoreSession(
  records: ParsedRecord[],
  repoLineSet: Set<string>,
  sessionFile: string,
  now: Date = new Date(),
): SessionScore {
  let latestMs = 0;
  const lines: LineResult[] = [];

  for (const record of records) {
    if (record.kind !== 'create' && record.kind !== 'edit') continue;

    const ts = Date.parse(record.timestamp);
    if (!isNaN(ts) && ts > latestMs) latestMs = ts;

    for (const original of record.addedLines) {
      const normalized = normalizeLine(original);
      const trivial = isTrivial(normalized);
      const kept = !trivial && repoLineSet.has(normalized);
      lines.push({ original, normalized, kept, trivial });
    }
  }

  const scored = lines.filter((l) => !l.trivial);
  const kept = scored.filter((l) => l.kept).length;
  const totalScored = scored.length;

  return {
    sessionFile,
    totalScored,
    kept,
    keepRate: totalScored === 0 ? 0 : kept / totalScored,
    ageMs: latestMs === 0 ? 0 : now.getTime() - latestMs,
    lines,
  };
}

export function scoreAll(
  sessions: Array<{ sessionFile: string; records: ParsedRecord[] }>,
  repoLineSet: Set<string>,
  now: Date = new Date(),
): OverallScore {
  const scored = sessions.map((s) =>
    scoreSession(s.records, repoLineSet, s.sessionFile, now),
  );
  const totalScored = scored.reduce((a, s) => a + s.totalScored, 0);
  const totalKept = scored.reduce((a, s) => a + s.kept, 0);
  return {
    sessions: scored,
    totalScored,
    totalKept,
    keepRate: totalScored === 0 ? 0 : totalKept / totalScored,
  };
}
