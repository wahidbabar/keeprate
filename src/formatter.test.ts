import { describe, it, expect } from 'vitest';
import { formatReport, formatDetails } from './formatter.js';
import type { OverallScore, SessionScore, LineResult } from './scorer.js';

function makeSession(overrides: Partial<SessionScore> = {}): SessionScore {
  return {
    sessionFile: 'test.jsonl',
    totalScored: 0,
    kept: 0,
    keepRate: 0,
    ageMs: 0,
    lines: [],
    ...overrides,
  };
}

function makeScore(overrides: Partial<OverallScore> = {}): OverallScore {
  return {
    sessions: [],
    totalScored: 0,
    totalKept: 0,
    keepRate: 0,
    ...overrides,
  };
}

describe('formatReport', () => {
  it('headline shows the correct percentage and survived counts', () => {
    const score = makeScore({ totalScored: 100, totalKept: 73, keepRate: 0.73, sessions: [] });
    const out = formatReport(score);
    expect(out).toContain('73%');
    expect(out).toContain('73 of 100 lines survived');
  });

  it('shows — and no NaN when nothing was scored', () => {
    const out = formatReport(makeScore());
    expect(out).toContain('—');
    expect(out).not.toContain('NaN');
    expect(out).not.toContain('Infinity');
  });

  it('pluralises "session" correctly', () => {
    const one = makeScore({ sessions: [makeSession({ totalScored: 1, kept: 1, keepRate: 1 })], totalScored: 1, totalKept: 1, keepRate: 1 });
    expect(formatReport(one)).toContain('1 session');
    expect(formatReport(one)).not.toContain('1 sessions');

    const two = makeScore({ sessions: [makeSession(), makeSession()], totalScored: 0, totalKept: 0, keepRate: 0 });
    expect(formatReport(two)).toContain('2 sessions');
  });

  it('renders a session row with basename, rounded rate, count, and age', () => {
    const score: OverallScore = {
      sessions: [
        makeSession({
          sessionFile: '/full/path/to/short-session.jsonl',
          totalScored: 58,
          kept: 48,
          keepRate: 48 / 58,
          ageMs: 2 * 24 * 60 * 60 * 1000,
        }),
      ],
      totalScored: 58,
      totalKept: 48,
      keepRate: 48 / 58,
    };
    const out = formatReport(score);
    expect(out).toContain('short-session.jsonl');
    expect(out).toContain('48 / 58');
    expect(out).toContain('83%');
    expect(out).toContain('2d');
  });

  it('shows — for a zero-scored session row without dividing by zero', () => {
    const score: OverallScore = {
      sessions: [makeSession({ sessionFile: 'empty.jsonl', totalScored: 0, kept: 0, keepRate: 0, ageMs: 0 })],
      totalScored: 0,
      totalKept: 0,
      keepRate: 0,
    };
    const out = formatReport(score);
    expect(out).toContain('empty.jsonl');
    expect(out).not.toContain('NaN');
  });

  it('formats age as minutes, hours, or days', () => {
    const row = (ageMs: number) =>
      formatReport(makeScore({
        sessions: [makeSession({ sessionFile: 'x.jsonl', totalScored: 1, kept: 1, keepRate: 1, ageMs })],
        totalScored: 1, totalKept: 1, keepRate: 1,
      }));

    expect(row(30 * 60_000)).toContain('30m');
    expect(row(5 * 3_600_000)).toContain('5h');
    expect(row(3 * 86_400_000)).toContain('3d');
  });
});

// ── formatDetails ────────────────────────────────────────────────────────────

function makeLine(overrides: Partial<LineResult>): LineResult {
  return { original: 'x', normalized: 'x', kept: false, trivial: false, ...overrides };
}

function detailScore(lines: LineResult[]): OverallScore {
  const kept = lines.filter((l) => !l.trivial && l.kept).length;
  const scored = lines.filter((l) => !l.trivial).length;
  return {
    sessions: [{
      sessionFile: 'test.jsonl',
      totalScored: scored,
      kept,
      keepRate: scored === 0 ? 0 : kept / scored,
      ageMs: 0,
      lines,
    }],
    totalScored: scored,
    totalKept: kept,
    keepRate: scored === 0 ? 0 : kept / scored,
  };
}

describe('formatDetails', () => {
  it('includes kept lines and excludes trivial ones', () => {
    const lines = [
      makeLine({ normalized: 'const x = 1;', kept: true }),
      makeLine({ normalized: 'const y = 2;', kept: false }),
      makeLine({ normalized: '}', kept: false, trivial: true }),
    ];
    const counts = new Map([['const x = 1;', 1], ['const y = 2;', 0]]);
    const out = formatDetails(detailScore(lines), counts);
    expect(out).toContain('const x = 1;');
    expect(out).toContain('const y = 2;');
    expect(out).not.toContain('  }');
  });

  it('counts unique vs multi-match kept lines', () => {
    const lines = [
      makeLine({ normalized: 'const x = 1;', kept: true }),     // appears once → unique
      makeLine({ normalized: 'import foo from "bar";', kept: true }), // appears 3 times → multi
    ];
    const counts = new Map([['const x = 1;', 1], ['import foo from "bar";', 3]]);
    const out = formatDetails(detailScore(lines), counts);
    expect(out).toContain('1 of 2 kept lines appear exactly once');
    expect(out).toContain('1 of 2 kept lines match something that appears 2+');
  });

  it('deduplicates repeated lines in the sample', () => {
    const lines = [
      makeLine({ normalized: 'const x = 1;', kept: true }),
      makeLine({ normalized: 'const x = 1;', kept: true }), // duplicate
    ];
    const counts = new Map([['const x = 1;', 1]]);
    const out = formatDetails(detailScore(lines), counts);
    // Should show "sample 1 of 1 unique" not "1 of 2"
    expect(out).toContain('1 of 1 unique');
  });
});
