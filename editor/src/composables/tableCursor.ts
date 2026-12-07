/**
 * The mapping table's cursor (plan 0004 step 1): one stop per field plus the row number, as on the
 * device. Plain TypeScript: where a move lands.
 */
import { ROW_COUNT, type FieldName, type Side } from '@/core';
import type { MoveAction } from './keyTable';

export interface CursorPos {
  row: number;
  /** 0 the row number, 1-3 source base/function/extra, 4-6 destination. */
  col: number;
}

export interface FieldStop { side: Side; field: FieldName }

const FIELDS: FieldName[] = ['base', 'function', 'extra'];
export const STOPS = 7;
const PAGE_ROWS = 16;

/** The field under a column; null on the row number. */
export function fieldAt(col: number): FieldStop | null {
  if (col < 1 || col >= STOPS) return null;
  return { side: col <= 3 ? 'source' : 'destination', field: FIELDS[(col - 1) % 3] };
}

const clamp = (n: number, max: number): number => Math.min(Math.max(n, 0), max);

/**
 * Where a move lands. Left/Right and Tab walk on into the next row; Up/Down keep the column.
 * Tab past either end returns null, so the browser can take the focus out of the table.
 */
export function moveCursor(pos: CursorPos, action: MoveAction): CursorPos | null {
  const row = (r: number): CursorPos => ({ row: clamp(r, ROW_COUNT - 1), col: pos.col });
  const linear = (delta: number): CursorPos | null => {
    const at = pos.row * STOPS + pos.col + delta;
    if (at < 0 || at >= ROW_COUNT * STOPS) return null;
    return { row: Math.floor(at / STOPS), col: at % STOPS };
  };
  switch (action) {
    case 'cursorUp': return row(pos.row - 1);
    case 'cursorDown': return row(pos.row + 1);
    case 'cursorLeft': return linear(-1) ?? pos;
    case 'cursorRight': return linear(1) ?? pos;
    case 'nextStop': return linear(1);
    case 'prevStop': return linear(-1);
    case 'pageUp': return row(pos.row - PAGE_ROWS);
    case 'pageDown': return row(pos.row + PAGE_ROWS);
    case 'firstRow': return row(0);
    case 'lastRow': return row(ROW_COUNT - 1);
    case 'firstField': return { row: pos.row, col: 1 };
    case 'lastField': return { row: pos.row, col: STOPS - 1 };
  }
}
