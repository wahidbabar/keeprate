import { describe, it, expect } from 'vitest';
import { formatReport } from './formatter.js';
import type { OverallScore, SessionScore } from './scorer.js';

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
