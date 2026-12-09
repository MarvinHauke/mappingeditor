/**
 * What the Log and History panels say, as plain text: times, the type colours, and the downloaded
 * session log. Plain TypeScript.
 */

import type { LogEntry, LogEntryType } from './useWarningLog';
import type { CommandMetadata } from '../commands/Command';
import { rowNumber } from '../services/rowWords';

const TIME = { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' } as const;

export const formatTime = (date: Date): string => date.toLocaleTimeString('en-US', TIME);
export const formatTimestamp = (ts: number): string => formatTime(new Date(ts));

/** The theme colour a type is drawn in. */
export function typeColor(type: LogEntryType): string {
  switch (type) {
    case 'info': return 'var(--dim)';
    case 'warning': return 'var(--warn)';
    case 'error': return 'var(--danger)';
    case 'debug': return 'var(--line)';
  }
}

/** A filter toggle's help line: what it is, whether it shows or hides now, what a click does. */
export function toggleHelp(what: string, shown: boolean): string {
  return `${what}: ${shown ? 'shown' : 'hidden'} · click ${shown ? 'hides' : 'shows'} them`;
}

const plural = (n: number, word: string): string => `${n} ${word}${n !== 1 ? 's' : ''}`;

function historySection(title: string, items: CommandMetadata[]): string[] {
  const lines = ['='.repeat(40), title, ''];
  if (items.length === 0) {
    lines.push('  (empty)');
  } else {
    items.forEach((item, index) => {
      const rows = item.affectedRows.length > 0 ? ` [R${item.affectedRows.map((r) => rowNumber(r)).join(', R')}]` : '';
      lines.push(`  ${(index + 1).toString().padStart(2)}. [${formatTimestamp(item.timestamp)}] ${item.type}${rows} — ${item.description}`);
    });
  }
  lines.push('');
  return lines;
}

/** The downloaded session log: every entry (debug too), then the slot's undo and redo history. */
export function sessionLogText(
  entries: LogEntry[], undoHistory: CommandMetadata[], redoHistory: CommandMetadata[], slot: 'A' | 'B', now: Date = new Date(),
): string {
  const lines: string[] = ['NerdSEQ Mapping Editor — Session Log', `Generated: ${now.toLocaleString()}`, '='.repeat(40), ''];
  for (const entry of entries) {
    const type = entry.type === 'debug' ? 'DEBUG  ' : entry.type.toUpperCase().padEnd(7);
    const row = entry.rowIndex !== undefined ? ` R${rowNumber(entry.rowIndex)}` : '';
    lines.push(`[${formatTime(entry.timestamp)}] ${type} ${entry.source.padEnd(9)}${row} — ${entry.message}`);
    if (entry.details) lines.push(`         ${entry.details}`);
    for (const child of entry.children ?? []) {
      const childRow = child.rowIndex !== undefined ? ` R${rowNumber(child.rowIndex)}` : '';
      lines.push(`  >      ${child.type.toUpperCase().padEnd(7)}${childRow} — ${child.message}`);
    }
    lines.push('');
  }
  const label = slot === 'A' ? '1' : '2';
  lines.push(...historySection(`Undo History — Slot ${label} (${plural(undoHistory.length, 'action')})`, undoHistory));
  lines.push(...historySection(`Redo Stack — Slot ${label} (${plural(redoHistory.length, 'action')} available to redo)`, redoHistory));
  return lines.join('\n');
}
