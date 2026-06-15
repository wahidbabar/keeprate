import { describe, it, expect } from 'vitest';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { buildRepoLineSet } from './repo-reader.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

describe('buildRepoLineSet', () => {
  it('reads the real repo without throwing and returns a non-empty set', () => {
    const set = buildRepoLineSet(repoRoot);
    expect(set.size).toBeGreaterThan(0);
  });
});
