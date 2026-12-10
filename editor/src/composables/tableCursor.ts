/**
 * The mapping table's cursor (plan 0004 step 1, plan 0012 Decision 24): one stop per field, six in a
 * row; the row number is no stop (a click on it marks the row). Plain TypeScript: where a move lands.
 */
import { ROW_COUNT, fieldOfColumn, type FieldName, type Side } from '@/core';
import type { MoveAction } from './keyTable';

export interface CursorPos {
  row: number;
  /** 1-3 source base/function/extra, 4-6 destination. 0 is the row number: the mouse's, never the cursor's. */
  col: number;
}

export interface FieldStop { side: Side; field: FieldName }

/** One more than the last field's column: the row number is column 0. */
export const STOPS = 7;
/** The cursor's stops in a row. */
const FIELDS = STOPS - 1;
const PAGE_ROWS = 16;

/** The field under a column; null on the row number. */
export function fieldAt(col: number): FieldStop | null {
  return col < 1 || col >= STOPS ? null : fieldOfColumn(col - 1);
}

const clamp = (n: number, max: number): number => Math.min(Math.max(n, 0), max);

/**
 * Where an item move lands. Left/Right walk on into the next row; Up/Down keep the column.
 */
export function moveCursor(pos: CursorPos, action: MoveAction): CursorPos | null {
  const row = (r: number): CursorPos => ({ row: clamp(r, ROW_COUNT - 1), col: pos.col });
  const linear = (delta: number): CursorPos | null => {
    const at = pos.row * FIELDS + (pos.col - 1) + delta;
    if (at < 0 || at >= ROW_COUNT * FIELDS) return null;
    return { row: Math.floor(at / FIELDS), col: (at % FIELDS) + 1 };
  };
  switch (action) {
    case 'cursorUp': return row(pos.row - 1);
    case 'cursorDown': return row(pos.row + 1);
    // ← stops at the source base (Decision 24); → still walks on into the next row
    case 'cursorLeft': return pos.col === 1 ? pos : linear(-1) ?? pos;
    case 'cursorRight': return linear(1) ?? pos;
    // Groups have their own memory (focusZones.moveGroup, MappingTable.move)
    case 'nextGroup': case 'prevGroup': return null;
    case 'pageUp': return row(pos.row - PAGE_ROWS);
    case 'pageDown': return row(pos.row + PAGE_ROWS);
    case 'firstRow': return row(0);
    case 'lastRow': return row(ROW_COUNT - 1);
    case 'firstField': return { row: pos.row, col: 1 };
    case 'lastField': return { row: pos.row, col: STOPS - 1 };
  }
}
