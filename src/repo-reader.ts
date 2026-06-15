import { execSync } from 'child_process';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { normalizeLine, scoreAll, type OverallScore } from './scorer.js';
import { parseSession } from './parser.js';

export function buildRepoLineCounts(repoRoot: string): Map<string, number> {
  const output = execSync('git ls-files', { cwd: repoRoot, encoding: 'utf-8' });
  const filePaths = output.split('\n').filter((p) => p.trim().length > 0);

  const counts = new Map<string, number>();
  for (const relativePath of filePaths) {
    try {
      const content = readFileSync(resolve(repoRoot, relativePath), 'utf-8');
      for (const raw of content.split('\n')) {
        const normalized = normalizeLine(raw);
        if (normalized.length > 0) {
          counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
        }
      }
    } catch {
      // skip binary or unreadable files
    }
  }
  return counts;
}

export function buildRepoLineSet(repoRoot: string): Set<string> {
  return new Set(buildRepoLineCounts(repoRoot).keys());
}

export function scoreRepo(
  sessionPaths: string[],
  repoRoot: string,
  now: Date = new Date(),
): OverallScore {
  const repoLineSet = buildRepoLineSet(repoRoot);
  const sessions = sessionPaths.map((p) => ({
    sessionFile: p,
    records: parseSession(p),
  }));
  return scoreAll(sessions, repoLineSet, now);
}
