import { readFileSync } from 'fs';

export interface FileEditRecord {
  kind: 'create' | 'edit';
  filePath: string;
  addedLines: string[];
  removedLines: string[];
  promptText: string;
  toolUseId: string;
  timestamp: string;
}

export interface FailedEditRecord {
  kind: 'failed-edit';
  filePath: null;
  addedLines: [];
  removedLines: [];
  promptText: string;
  toolUseId: string;
  timestamp: string;
  error: string;
}

export interface UnknownRecord {
  kind: 'unknown';
  raw: unknown;
  timestamp: string;
}

export type ParsedRecord = FileEditRecord | FailedEditRecord | UnknownRecord;

type RawEvent = Record<string, unknown>;

const FILE_EDIT_TOOLS = new Set(['Write', 'Edit']);

function buildPromptMap(events: RawEvent[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const e of events) {
    if (
      e.type === 'user' &&
      e.promptSource === 'typed' &&
      typeof e.promptId === 'string' &&
      typeof (e.message as Record<string, unknown> | undefined)?.content === 'string'
    ) {
      map.set(e.promptId, (e.message as Record<string, unknown>).content as string);
    }
  }
  return map;
}

function buildToolNameMap(events: RawEvent[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const e of events) {
    if (e.type !== 'assistant') continue;
    const content = (e.message as Record<string, unknown> | undefined)?.content;
    if (!Array.isArray(content)) continue;
    for (const item of content) {
      const i = item as Record<string, unknown>;
      if (i.type === 'tool_use' && typeof i.id === 'string' && typeof i.name === 'string') {
        map.set(i.id, i.name);
      }
    }
  }
  return map;
}

export function parseSession(filePath: string): ParsedRecord[] {
  const text = readFileSync(filePath, 'utf-8');
  const events = text
    .split('\n')
    .filter((l) => l.trim().length > 0)
    .map((l) => JSON.parse(l) as RawEvent);

  const promptMap = buildPromptMap(events);
  const toolNameMap = buildToolNameMap(events);
  const records: ParsedRecord[] = [];

  for (const event of events) {
    if (event.type !== 'user') continue;
    if (!('toolUseResult' in event)) continue;

    const msgContent = (event.message as Record<string, unknown> | undefined)?.content;
    if (!Array.isArray(msgContent)) continue;

    const toolResultItem = msgContent.find(
      (c: unknown) => (c as Record<string, unknown>).type === 'tool_result',
    ) as Record<string, unknown> | undefined;
    if (!toolResultItem) continue;

    const toolUseId = (toolResultItem.tool_use_id as string | undefined) ?? '';
    const toolName = toolNameMap.get(toolUseId);
    // Skip tool results for non-file-edit tools (Bash, PowerShell, Read, etc.)
    if (toolName !== undefined && !FILE_EDIT_TOOLS.has(toolName)) continue;

    const promptText = promptMap.get(event.promptId as string) ?? '';
    const timestamp = (event.timestamp as string | undefined) ?? '';
    const tur = event.toolUseResult;

    // Failed edit: toolUseResult is a string and the tool result is marked as an error
    if (typeof tur === 'string') {
      if (toolResultItem.is_error === true) {
        records.push({
          kind: 'failed-edit',
          filePath: null,
          addedLines: [],
          removedLines: [],
          promptText,
          toolUseId,
          timestamp,
          error: tur,
        });
      } else {
        records.push({ kind: 'unknown', raw: event, timestamp });
      }
      continue;
    }

    if (typeof tur !== 'object' || tur === null) {
      records.push({ kind: 'unknown', raw: event, timestamp });
      continue;
    }

    const turObj = tur as Record<string, unknown>;

    // Read result — not a file edit
    if (turObj.type === 'text') continue;

    // Write (create): type === 'create'
    if (turObj.type === 'create') {
      const content = (turObj.content as string | undefined) ?? '';
      records.push({
        kind: 'create',
        filePath: (turObj.filePath as string) ?? '',
        addedLines: content.split('\n'),
        removedLines: [],
        promptText,
        toolUseId,
        timestamp,
      });
      continue;
    }

    // Edit: has filePath + structuredPatch array (no type field, or unrecognized type)
    if (typeof turObj.filePath === 'string' && Array.isArray(turObj.structuredPatch)) {
      const patches = turObj.structuredPatch as Array<{ lines?: string[] }>;
      for (const patch of patches) {
        const lines = patch.lines ?? [];
        const addedLines = lines
          .filter((l) => l.startsWith('+'))
          .map((l) => l.slice(1));
        const removedLines = lines
          .filter((l) => l.startsWith('-'))
          .map((l) => l.slice(1));
        records.push({
          kind: 'edit',
          filePath: turObj.filePath,
          addedLines,
          removedLines,
          promptText,
          toolUseId,
          timestamp,
        });
      }
      continue;
    }

    records.push({ kind: 'unknown', raw: event, timestamp });
  }

  return records;
}
