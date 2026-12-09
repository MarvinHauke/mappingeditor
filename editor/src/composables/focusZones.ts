/**
 * The three step sizes of moving (plan 0004 Decision 58), as plain logic: groups in the table's row,
 * and the areas of the screen. Item steps are the cursor's (tableCursor.ts). Plain TypeScript.
 */
import type { CursorPos } from './tableCursor';

/** The table's groups of a row: its number, the source half, the destination half. */
export type TableGroup = 'number' | 'source' | 'destination';
export const TABLE_GROUPS: readonly TableGroup[] = ['number', 'source', 'destination'];

export const groupOfCol = (col: number): TableGroup => (col === 0 ? 'number' : col <= 3 ? 'source' : 'destination');

/** Each half remembers the field it was left on (the stop 1-6 of the cursor). */
export interface GroupMemory { source: number; destination: number }
export const newGroupMemory = (): GroupMemory => ({ source: 1, destination: 4 });

/** Notes where the cursor is, so Tab comes back to it. */
export function rememberGroup(memory: GroupMemory, pos: CursorPos): void {
  const group = groupOfCol(pos.col);
  if (group !== 'number') memory[group] = pos.col;
}

/**
 * Tab (+1) or Shift+Tab (-1): to the next group of the row, at the field it remembers; null at the
 * ends (nothing wraps).
 */
export function moveGroup(pos: CursorPos, direction: 1 | -1, memory: GroupMemory): CursorPos | null {
  const at = TABLE_GROUPS.indexOf(groupOfCol(pos.col)) + direction;
  const group = TABLE_GROUPS[at];
  if (!group) return null;
  return { row: pos.row, col: group === 'number' ? 0 : memory[group] };
}

/** The screen's areas, left to right. */
export type Area = 'left' | 'table' | 'right';
export const AREAS: readonly Area[] = ['left', 'table', 'right'];

/** The neighbour of `current` among the areas that are there; null at the end (nothing wraps). */
export function neighbourArea(present: readonly Area[], current: Area, direction: 1 | -1): Area | null {
  const shown = AREAS.filter((a) => present.includes(a) || a === current);
  return shown[shown.indexOf(current) + direction] ?? null;
}
