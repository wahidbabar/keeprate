import { execSync } from 'child_process';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { normalizeLine, scoreAll, type OverallScore } from './scorer.js';
import { parseSession } from './parser.js';

export function buildRepoLineSet(repoRoot: string): Set<string> {
  const output = execSync('git ls-files', { cwd: repoRoot, encoding: 'utf-8' });
  const filePaths = output.split('\n').filter((p) => p.trim().length > 0);

  const lineSet = new Set<string>();
  for (const relativePath of filePaths) {
    try {
      const content = readFileSync(resolve(repoRoot, relativePath), 'utf-8');
      for (const raw of content.split('\n')) {
        const normalized = normalizeLine(raw);
        if (normalized.length > 0) lineSet.add(normalized);
      }
    } catch {
      // skip binary or unreadable files
    }
  }
  return lineSet;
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
