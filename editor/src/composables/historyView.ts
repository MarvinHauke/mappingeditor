/**
 * The Log list with the edits in it (plan 0008 Decision 11): the log entries and the slot's undo and
 * redo steps as one list, newest first. An undone step stays in its place, marked, until a new edit
 * drops it. Plain TypeScript.
 */

import { ref } from 'vue';
import type { CommandMetadata } from '../commands/Command';
import type { LogEntry } from './useWarningLog';

/** The E toggle: whether the edits show in the list. */
export const showEdits = ref(true);

export type LogLine =
  | { kind: 'entry'; key: string; time: number; entry: LogEntry }
  | { kind: 'edit'; key: string; time: number; item: CommandMetadata; /** Taken back: on the redo stack. */ undone: boolean };

/**
 * `entries` (already filtered, newest first) and, with `withEdits`, the undo and redo steps, in time
 * order, newest first; equal times keep entries before edits, the undo stack newest first.
 */
export function logLines(
  entries: LogEntry[], undo: CommandMetadata[], redo: CommandMetadata[], withEdits: boolean,
): LogLine[] {
  const lines: LogLine[] = entries.map((entry) => ({ kind: 'entry', key: 'e' + entry.id, time: entry.timestamp.getTime(), entry }));
  if (withEdits) {
    undo.forEach((item, i) => lines.push({ kind: 'edit', key: 'u' + i, time: item.timestamp, item, undone: false }));
    redo.forEach((item, i) => lines.push({ kind: 'edit', key: 'r' + i, time: item.timestamp, item, undone: true }));
  }
  // Ties: entries keep their order; between edits the later one in the stack is newer (undo stack: oldest first; redo stack: last is the most recently undone)
  return lines.map((line, index) => ({ line, index })).sort((a, b) => b.line.time - a.line.time || (a.line.kind === 'edit' && b.line.kind === 'edit' ? b.index - a.index : a.index - b.index)).map((x) => x.line);
}

/** The help line of the Undo / Redo words: the step, or that there is none. */
export function stepHelp(verb: 'Undo' | 'Redo', description: string | null): string {
  const keys = verb === 'Undo' ? 'Ctrl/⌘+Z' : 'Ctrl/⌘+Y';
  return description ? `${verb}: ${description} · ${keys}` : `${verb}: nothing to ${verb === 'Undo' ? 'take back' : 'do again'} · ${keys}`;
}
