import { basename } from 'path';
import type { OverallScore } from './scorer.js';

function sample<T>(arr: T[], n: number): T[] {
  if (arr.length <= n) return [...arr];
  const step = arr.length / n;
  return Array.from({ length: n }, (_, i) => arr[Math.floor(i * step)]);
}

function rule(label: string): string {
  return `── ${label} ` + '─'.repeat(Math.max(0, 60 - label.length - 4));
}

export function formatDetails(
  score: OverallScore,
  counts: Map<string, number>,
  sampleSize = 18,
): string {
  const seenKept = new Set<string>();
  const seenNotKept = new Set<string>();
  const keptLines: string[] = [];
  const notKeptLines: string[] = [];

  for (const s of score.sessions) {
    for (const l of s.lines) {
      if (l.trivial) continue;
      if (l.kept && !seenKept.has(l.normalized)) {
        seenKept.add(l.normalized);
        keptLines.push(l.normalized);
      } else if (!l.kept && !seenNotKept.has(l.normalized)) {
        seenNotKept.add(l.normalized);
        notKeptLines.push(l.normalized);
      }
    }
  }

  const keptSample = sample(keptLines, sampleSize);
  const notKeptSample = sample(notKeptLines, sampleSize);

  const uniqueKept = keptLines.filter((l) => (counts.get(l) ?? 0) === 1).length;
  const multiKept = keptLines.length - uniqueKept;

  const parts: string[] = [];

  parts.push(rule(`Kept (sample ${keptSample.length} of ${keptLines.length} unique)`));
  for (const line of keptSample) parts.push(`  ${line}`);
  parts.push('');

  parts.push(rule(`Not Kept (sample ${notKeptSample.length} of ${notKeptLines.length} unique)`));
  for (const line of notKeptSample) parts.push(`  ${line}`);
  parts.push('');

  parts.push(rule('Uniqueness'));
  parts.push(`  ${uniqueKept} of ${keptLines.length} kept lines appear exactly once in the repo  (strong signal)`);
  parts.push(`  ${multiKept} of ${keptLines.length} kept lines match something that appears 2+ times  (weaker signal)`);
  parts.push('');

  return parts.join('\n');
}

function formatAge(ms: number): string {
  if (ms <= 0) return '—';
  const min = Math.floor(ms / 60_000);
  if (min < 60) return `${min}m`;
  const hrs = Math.floor(ms / 3_600_000);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.floor(ms / 86_400_000)}d`;
}

export function formatReport(score: OverallScore): string {
  const overallPct =
    score.totalScored === 0 ? '—' : `${Math.round(score.keepRate * 100)}%`;

  const sessionWord = score.sessions.length === 1 ? 'session' : 'sessions';
  const parts: string[] = [
    '',
    `  ${overallPct}  Keep Rate`,
    '',
    `  ${score.totalKept} of ${score.totalScored} lines survived · ${score.sessions.length} ${sessionWord}`,
    '',
  ];

  if (score.sessions.length === 0) {
    return parts.join('\n');
  }

  const names = score.sessions.map((s) => basename(s.sessionFile));
  const nameWidth = Math.max(7, ...names.map((n) => n.length));

  const header =
    'Session'.padEnd(nameWidth) +
    '  ' +
    'Keep Rate'.padStart(10) +
    '  ' +
    'Kept / Total'.padStart(12) +
    '  ' +
    'Age'.padStart(5);

  parts.push('  ' + header);
  parts.push('  ' + '─'.repeat(header.length));

  for (let i = 0; i < score.sessions.length; i++) {
    const s = score.sessions[i];
    const pct =
      s.totalScored === 0 ? '—' : `${Math.round(s.keepRate * 100)}%`;
    const count = `${s.kept} / ${s.totalScored}`;
    const age = formatAge(s.ageMs);

    parts.push(
      '  ' +
        names[i].padEnd(nameWidth) +
        '  ' +
        pct.padStart(10) +
        '  ' +
        count.padStart(12) +
        '  ' +
        age.padStart(5),
    );
  }

  parts.push('');
  return parts.join('\n');
}
