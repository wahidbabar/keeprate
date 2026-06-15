#!/usr/bin/env node
import { readdirSync, statSync } from 'fs';
import { resolve, extname } from 'path';
import { scoreRepo, buildRepoLineCounts } from './repo-reader.js';
import { formatReport, formatDetails } from './formatter.js';

interface Args {
  sessionsPath: string;
  repo: string;
  details: boolean;
}

function parseArgs(argv: string[]): Args {
  let sessionsPath = './fixtures';
  let repo = '.';
  let details = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--repo' && argv[i + 1] !== undefined) {
      repo = argv[++i];
    } else if (arg === '--details' || arg === '--verbose') {
      details = true;
    } else if (!arg.startsWith('--')) {
      sessionsPath = arg;
    }
  }

  return { sessionsPath, repo, details };
}

function collectSessionFiles(sessionsPath: string): string[] {
  const abs = resolve(sessionsPath);
  try {
    const stat = statSync(abs);
    if (stat.isFile()) {
      return extname(abs) === '.jsonl' ? [abs] : [];
    }
    return readdirSync(abs)
      .filter((f) => extname(f) === '.jsonl')
      .map((f) => resolve(abs, f));
  } catch {
    return [];
  }
}

const { sessionsPath, repo, details } = parseArgs(process.argv.slice(2));
const sessionFiles = collectSessionFiles(sessionsPath);

if (sessionFiles.length === 0) {
  console.log(`No .jsonl session files found at: ${resolve(sessionsPath)}`);
  process.exit(0);
}

const repoRoot = resolve(repo);
const score = scoreRepo(sessionFiles, repoRoot);
console.log(formatReport(score));

if (details) {
  const counts = buildRepoLineCounts(repoRoot);
  console.log(formatDetails(score, counts));
}
