import { describe, it, expect } from 'vitest';
import {
  normalizeLine,
  isTrivial,
  scoreSession,
  scoreAll,
  MIN_SIGNIFICANT_CHARS,
} from './scorer.js';
import type { ParsedRecord } from './parser.js';

// ── normalizeLine ────────────────────────────────────────────────────────────

describe('normalizeLine', () => {
  it('trims leading and trailing whitespace', () => {
    expect(normalizeLine('  hello  ')).toBe('hello');
  });

  it('collapses internal whitespace runs to a single space', () => {
    expect(normalizeLine('const  x  =  1;')).toBe('const x = 1;');
  });

  it('handles tabs and mixed whitespace', () => {
    expect(normalizeLine('\t  return\t x;  ')).toBe('return x;');
  });

  it('returns empty string for blank lines', () => {
    expect(normalizeLine('   ')).toBe('');
  });
});

// ── isTrivial ────────────────────────────────────────────────────────────────

describe('isTrivial', () => {
  it('marks empty string as trivial', () => {
    expect(isTrivial('')).toBe(true);
  });

  it(`marks lines with fewer than ${MIN_SIGNIFICANT_CHARS} non-whitespace chars as trivial`, () => {
    expect(isTrivial('x')).toBe(true);
    expect(isTrivial('x;')).toBe(true);
  });

  it('marks pure-punctuation lines as trivial', () => {
    expect(isTrivial('}')).toBe(true);
    expect(isTrivial('{')).toBe(true);
    expect(isTrivial(');')).toBe(true);
    expect(isTrivial('},')).toBe(true);
  });

  it('marks structural keyword lines as trivial', () => {
    expect(isTrivial('return;')).toBe(true);
    expect(isTrivial('return')).toBe(true);
    expect(isTrivial('break;')).toBe(true);
    expect(isTrivial('continue;')).toBe(true);
  });

  it('does not mark a normal code line as trivial', () => {
    expect(isTrivial('const x = 1;')).toBe(false);
    expect(isTrivial('export function add(a, b) {')).toBe(false);
  });
});

// ── helpers ──────────────────────────────────────────────────────────────────

function makeCreate(addedLines: string[], timestamp = '2026-06-14T20:00:00.000Z'): ParsedRecord {
  return {
    kind: 'create',
    filePath: 'file-a.ts',
    addedLines,
    removedLines: [],
    promptText: 'write something',
    toolUseId: 'toolu_abc',
    timestamp,
  };
}

// ── scoreSession — five required cases ───────────────────────────────────────

describe('scoreSession', () => {
  it('1. kept line — normalized form present in repoLineSet', () => {
    const repoLineSet = new Set(['const x = 1;']);
    // agent line has extra surrounding whitespace
    const records = [makeCreate(['  const x = 1;  '])];
    const result = scoreSession(records, repoLineSet, 'session.jsonl');

    const line = result.lines[0];
    expect(line.kept).toBe(true);
    expect(line.trivial).toBe(false);
    expect(result.kept).toBe(1);
    expect(result.totalScored).toBe(1);
    expect(result.keepRate).toBe(1);
  });

  it('2. deleted line — not present in repoLineSet', () => {
    const repoLineSet = new Set<string>();
    const records = [makeCreate(['const y = 2;'])];
    const result = scoreSession(records, repoLineSet, 'session.jsonl');

    expect(result.lines[0].kept).toBe(false);
    expect(result.kept).toBe(0);
    expect(result.keepRate).toBe(0);
  });

  it('3. line moved to a different file — still counts as kept', () => {
    // Agent wrote the line attributed to file-a.ts; repo has it in file-b.ts
    // The repoLineSet is file-agnostic — all tracked lines collapsed into one set
    const repoLineSet = new Set(['export function add(a, b) {']);
    const records = [makeCreate(['export function add(a, b) {'])];
    const result = scoreSession(records, repoLineSet, 'session.jsonl');

    expect(result.lines[0].kept).toBe(true);
    expect(result.kept).toBe(1);
  });

  it('4. trivial line — filtered out, contributes to neither numerator nor denominator', () => {
    const repoLineSet = new Set(['}']); // even if it's in repo, doesn't matter
    const records = [makeCreate(['}'])];
    const result = scoreSession(records, repoLineSet, 'session.jsonl');

    expect(result.lines[0].trivial).toBe(true);
    expect(result.lines[0].kept).toBe(false);
    expect(result.totalScored).toBe(0);
    expect(result.kept).toBe(0);
    expect(result.keepRate).toBe(0);
  });

  it('5. keep-rate math — 2 scored lines, 1 kept → 0.5', () => {
    const repoLineSet = new Set(['const x = 1;']);
    const records = [makeCreate(['const x = 1;', 'const y = 2;'])];
    const result = scoreSession(records, repoLineSet, 'session.jsonl');

    expect(result.totalScored).toBe(2);
    expect(result.kept).toBe(1);
    expect(result.keepRate).toBe(0.5);
  });

  it('keepRate is 0 when no lines are scored (all trivial)', () => {
    const repoLineSet = new Set<string>();
    const records = [makeCreate(['}', '{', ';'])];
    const result = scoreSession(records, repoLineSet, 'session.jsonl');
    expect(result.keepRate).toBe(0);
    expect(result.totalScored).toBe(0);
  });

  it('ageMs reflects time elapsed since latest record timestamp', () => {
    const now = new Date('2026-06-15T00:00:00.000Z');
    const records = [makeCreate(['const x = 1;'], '2026-06-14T23:00:00.000Z')];
    const repoLineSet = new Set(['const x = 1;']);
    const result = scoreSession(records, repoLineSet, 'session.jsonl', now);
    expect(result.ageMs).toBe(60 * 60 * 1000); // 1 hour in ms
  });
});

// ── scoreAll ─────────────────────────────────────────────────────────────────

describe('scoreAll', () => {
  it('aggregates kept and totalScored across sessions', () => {
    const repoLineSet = new Set(['const x = 1;']);
    const sessions = [
      { sessionFile: 'a.jsonl', records: [makeCreate(['const x = 1;'])] },
      { sessionFile: 'b.jsonl', records: [makeCreate(['const z = 99;'])] },
    ];
    const result = scoreAll(sessions, repoLineSet);
    expect(result.totalScored).toBe(2);
    expect(result.totalKept).toBe(1);
    expect(result.keepRate).toBe(0.5);
    expect(result.sessions).toHaveLength(2);
  });
});
