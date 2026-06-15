import { basename } from 'path';
import type { OverallScore } from './scorer.js';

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
