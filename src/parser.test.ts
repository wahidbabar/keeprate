import { describe, it, expect } from 'vitest';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { parseSession, type FileEditRecord, type FailedEditRecord } from './parser.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixtures = resolve(__dirname, '..', 'fixtures');
const shortSession = resolve(fixtures, 'short-session.jsonl');
const richSession = resolve(fixtures, 'rich-session.jsonl');

describe('short-session', () => {
  it('parses without throwing', () => {
    expect(() => parseSession(shortSession)).not.toThrow();
  });

  it('produces exactly 2 creates and 2 edits, no failures or unknowns', () => {
    const records = parseSession(shortSession);
    expect(records.filter((r) => r.kind === 'create')).toHaveLength(2);
    expect(records.filter((r) => r.kind === 'edit')).toHaveLength(2);
    expect(records.filter((r) => r.kind === 'failed-edit')).toHaveLength(0);
    expect(records.filter((r) => r.kind === 'unknown')).toHaveLength(0);
  });

  it('creates are for fizzbuzz.ts and fizzbuzz.test.ts', () => {
    const records = parseSession(shortSession);
    const creates = records.filter((r): r is FileEditRecord => r.kind === 'create');
    const paths = creates.map((r) => r.filePath);
    expect(paths.some((p) => p.endsWith('fizzbuzz.ts'))).toBe(true);
    expect(paths.some((p) => p.endsWith('fizzbuzz.test.ts'))).toBe(true);
  });

  it('creates have addedLines and empty removedLines', () => {
    const records = parseSession(shortSession);
    const creates = records.filter((r): r is FileEditRecord => r.kind === 'create');
    for (const c of creates) {
      expect(c.addedLines.length).toBeGreaterThan(0);
      expect(c.removedLines).toHaveLength(0);
    }
  });

  it('edits have non-empty addedLines and promptText', () => {
    // The fizzbuzz.test.ts edit is a pure insertion (no removed lines), so we
    // only assert addedLines is non-empty for all edits.
    const records = parseSession(shortSession);
    const edits = records.filter((r): r is FileEditRecord => r.kind === 'edit');
    for (const e of edits) {
      expect(e.addedLines.length).toBeGreaterThan(0);
      expect(e.promptText.length).toBeGreaterThan(0);
    }
  });

  it('edit of fizzbuzz.ts replaces the fixed range with parameterized range', () => {
    const records = parseSession(shortSession);
    const fizzbuzzEdit = records.find(
      (r): r is FileEditRecord =>
        r.kind === 'edit' && r.filePath.endsWith('fizzbuzz.ts'),
    );
    expect(fizzbuzzEdit).toBeDefined();
    expect(fizzbuzzEdit!.removedLines.some((l) => l.includes('fizzbuzz()'))).toBe(true);
    expect(fizzbuzzEdit!.addedLines.some((l) => l.includes('start'))).toBe(true);
  });

  it('all records carry a tool-use id and timestamp', () => {
    const records = parseSession(shortSession);
    for (const r of records) {
      if (r.kind === 'unknown') continue;
      expect(r.toolUseId.length).toBeGreaterThan(0);
      expect(r.timestamp.length).toBeGreaterThan(0);
    }
  });
});

describe('rich-session', () => {
  it('parses without throwing', () => {
    expect(() => parseSession(richSession)).not.toThrow();
  });

  it('produces 2 creates, 1 edit, 1 failed-edit, no unknowns', () => {
    // 2 creates: the plan file written during plan mode, plus math-utils.ts
    const records = parseSession(richSession);
    expect(records.filter((r) => r.kind === 'create')).toHaveLength(2);
    expect(records.filter((r) => r.kind === 'edit')).toHaveLength(1);
    expect(records.filter((r) => r.kind === 'failed-edit')).toHaveLength(1);
    expect(records.filter((r) => r.kind === 'unknown')).toHaveLength(0);
  });

  it('one of the creates is for math-utils.ts with no removed lines', () => {
    const records = parseSession(richSession);
    const creates = records.filter((r): r is FileEditRecord => r.kind === 'create');
    const mathUtils = creates.find((r) => r.filePath.includes('math-utils.ts'));
    expect(mathUtils).toBeDefined();
    expect(mathUtils!.addedLines.length).toBeGreaterThan(0);
    expect(mathUtils!.removedLines).toHaveLength(0);
  });

  it('edit is the result→output rename: 8 added lines, 8 removed lines', () => {
    const records = parseSession(richSession);
    const [edit] = records.filter((r): r is FileEditRecord => r.kind === 'edit');
    expect(edit.filePath).toContain('math-utils.ts');
    expect(edit.addedLines).toHaveLength(8);
    expect(edit.removedLines).toHaveLength(8);
    expect(edit.addedLines.every((l) => l.includes('output'))).toBe(true);
    expect(edit.removedLines.every((l) => l.includes('result'))).toBe(true);
  });

  it('failed-edit records the error and has no line changes', () => {
    const records = parseSession(richSession);
    const [failed] = records.filter((r): r is FailedEditRecord => r.kind === 'failed-edit');
    expect(failed.error).toContain('String to replace not found');
    expect(failed.addedLines).toHaveLength(0);
    expect(failed.removedLines).toHaveLength(0);
    expect(failed.filePath).toBeNull();
  });

  it('all non-unknown records carry a tool-use id and timestamp', () => {
    const records = parseSession(richSession);
    for (const r of records) {
      if (r.kind === 'unknown') continue;
      expect(r.toolUseId.length).toBeGreaterThan(0);
      expect(r.timestamp.length).toBeGreaterThan(0);
    }
  });
});
