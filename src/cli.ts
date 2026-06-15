#!/usr/bin/env tsx
import { readdirSync, statSync } from 'fs';
import { resolve, extname } from 'path';
import { scoreRepo } from './repo-reader.js';
import { formatReport } from './formatter.js';

interface Args {
  sessionsPath: string;
  repo: string;
}

function parseArgs(argv: string[]): Args {
  let sessionsPath = './fixtures';
  let repo = '.';

  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--repo' && argv[i + 1] !== undefined) {
      repo = argv[++i];
    } else if (!argv[i].startsWith('--')) {
      sessionsPath = argv[i];
    }
  }

  return { sessionsPath, repo };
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

const { sessionsPath, repo } = parseArgs(process.argv.slice(2));
const sessionFiles = collectSessionFiles(sessionsPath);

if (sessionFiles.length === 0) {
  console.log(`No .jsonl session files found at: ${resolve(sessionsPath)}`);
  process.exit(0);
}

const score = scoreRepo(sessionFiles, resolve(repo));
console.log(formatReport(score));
