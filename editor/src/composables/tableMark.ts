/**
 * The mark (plan 0012 step 1): a rectangle of fields from where it started to the cursor, or whole
 * rows. Plain TypeScript: what it covers, where a move takes its end, and how it is said.
 */
import { fieldOfColumn, type Mark } from '@/core';
import { moveCursor, STOPS, type CursorPos } from './tableCursor';
import type { MoveAction } from './keyTable';

export interface MarkState {
  anchor: CursorPos;
  /** A row mark: whole rows, with their colours and comments. */
  rows: boolean;
}

/** The core's columns 0-5 are the cursor's stops 1-6. */
export const LAST_COLUMN = STOPS - 2;
const fieldName = (column: number): string => {
  const { side, field } = fieldOfColumn(column);
  return `${side} ${field}`;
};

export function markOf({ anchor, rows }: MarkState, cursor: CursorPos): Mark {
  const column = (col: number): number => Math.max(col - 1, 0);
  return {
    firstRow: Math.min(anchor.row, cursor.row),
    lastRow: Math.max(anchor.row, cursor.row),
    firstColumn: rows ? 0 : Math.min(column(anchor.col), column(cursor.col)),
    lastColumn: rows ? LAST_COLUMN : Math.max(column(anchor.col), column(cursor.col)),
  };
}

/** A move stretches the mark: left and right stay in the row's fields, so the mark stays a rectangle. */
export function moveMark(cursor: CursorPos, action: MoveAction): CursorPos {
  const next = moveCursor(cursor, action) ?? cursor;
  const across = action === 'cursorLeft' || action === 'prevStop' ? -1 : action === 'cursorRight' || action === 'nextStop' ? 1 : 0;
  if (!across) return next;
  return { row: cursor.row, col: Math.min(Math.max(cursor.col + across, 1), STOPS - 1) };
}

export const isWholeRows = (m: { firstColumn: number; lastColumn: number }): boolean =>
  m.firstColumn === 0 && m.lastColumn === LAST_COLUMN;

/** One field of one row: it steps as the field under the cursor does (Decision 18). */
export const isOneField = (m: Mark): boolean => m.firstRow === m.lastRow && m.firstColumn === m.lastColumn;

/** "whole rows", "source extra", "source function to destination base". */
export function columnsText(m: { firstColumn: number; lastColumn: number }): string {
  if (isWholeRows(m)) return 'whole rows';
  const first = fieldName(m.firstColumn);
  return m.firstColumn === m.lastColumn ? first : `${first} to ${fieldName(m.lastColumn)}`;
}

/** "3 rows, source extra"; "3 whole rows". */
export function markText(m: Mark): string {
  const count = m.lastRow - m.firstRow + 1;
  const rows = `row${count === 1 ? '' : 's'}`;
  return isWholeRows(m) ? `${count} whole ${rows}` : `${count} ${rows}, ${columnsText(m)}`;
}

/**
 * Short, to fit a 1000px window (the `?` key help has the full list). The marked columns come last: a
 * narrower window cuts them first, and the tint shows them anyway.
 */
export function markHelp(mark: Mark, vim: boolean): string {
  const keys = vim
    ? 'y copy · p paste · P insert rows · x empty · d delete rows'
    : 'Shift+M copy · Ctrl/⌘ with: V paste, ⇧V insert rows, X empty, ⇧⌫ delete rows';
  const whole = isWholeRows(mark);
  const count = mark.lastRow - mark.firstRow + 1;
  const size = whole ? markText(mark) : `${count} row${count === 1 ? '' : 's'}`;
  return [`Mark: ${size}`, 'Esc ends', keys, whole ? '' : columnsText(mark)].filter(Boolean).join(' · ');
}
