/**
 * The History list (plans 0008 Decision 11, 0015): the notices and the slot's undo and
 * redo steps as one list, newest first. An undone step stays in its place, marked, until a new edit
 * drops it. Plain TypeScript.
 */

import type { CommandMetadata } from '../commands/Command';
import type { LogEntry } from './useWarningLog';

export type LogLine =
  | { kind: 'entry'; key: string; time: number; entry: LogEntry }
  | { kind: 'edit'; key: string; time: number; item: CommandMetadata; /** Taken back: on the redo stack. */ undone: boolean; /** Its place in its stack (the undo stack oldest first; the redo stack, the next redo last). */ index: number };

/**
 * `entries` (the notices, newest first) and the undo and redo steps, in time
 * order, newest first; equal times keep entries before edits, the undo stack newest first.
 */
export function logLines(
  entries: LogEntry[], undo: CommandMetadata[], redo: CommandMetadata[],
): LogLine[] {
  const lines: LogLine[] = entries.map((entry) => ({ kind: 'entry', key: 'e' + entry.id, time: entry.timestamp.getTime(), entry }));
  undo.forEach((item, i) => lines.push({ kind: 'edit', key: 'u' + i, time: item.timestamp, item, undone: false, index: i }));
  redo.forEach((item, i) => lines.push({ kind: 'edit', key: 'r' + i, time: item.timestamp, item, undone: true, index: i }));
  // Ties: entries keep their order; between edits the later one in the stack is newer (undo stack: oldest first; redo stack: last is the most recently undone)
  return lines.map((line, index) => ({ line, index })).sort((a, b) => b.line.time - a.line.time || (a.line.kind === 'edit' && b.line.kind === 'edit' ? b.index - a.index : a.index - b.index)).map((x) => x.line);
}

/** The help line of the Undo / Redo words: the step, or that there is none. */
export function stepHelp(verb: 'Undo' | 'Redo', description: string | null): string {
  const keys = verb === 'Undo' ? 'Ctrl/⌘+Z' : 'Ctrl/⌘+Y';
  return description ? `${verb}: ${description} · ${keys}` : `${verb}: nothing to ${verb === 'Undo' ? 'take back' : 'do again'} · ${keys}`;
}

/**
 * A click on a History entry goes to the state after that step (plan 0015 Decision 11): how many
 * undos (a step on the undo stack: the later ones) or redos (a taken-back step: up to and including it).
 */
export function stepsTo(edit: { undone: boolean; index: number }, undoCount: number, redoCount: number): { verb: 'undo' | 'redo'; times: number } {
  return edit.undone
    ? { verb: 'redo', times: redoCount - edit.index }
    : { verb: 'undo', times: undoCount - 1 - edit.index };
}

/** The first and last row an edit names (the mark's ends); null for an edit without rows. */
export function rowsToShow(rows: number[]): { first: number; last: number } | null {
  return rows.length ? { first: Math.min(...rows), last: Math.max(...rows) } : null;
}

/** The help line of an edit entry. */
export function entryHelp(description: string, undone: boolean, current: boolean, hasRows = true): string {
  if (undone) return `Taken back: ${description} · Click: redo up to this step`;
  return current ? `${description} · The current step${hasRows ? '; click shows its rows' : ''}` : `${description} · Click: go back to this step`;
}
