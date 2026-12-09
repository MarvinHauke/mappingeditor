/**
 * The History list: which undo entries show (the ones before a "clear" are hidden, and can be shown
 * again). Plain TypeScript; the per-slot state lives here so the panel's tab can count what shows.
 */

import { reactive } from 'vue';
import type { CommandMetadata } from '../commands/Command';

type Slot = 'A' | 'B';

/** Per slot: how many of the oldest undo entries are hidden, and whether they show anyway. */
export const historyHidden = reactive({
  count: { A: 0, B: 0 } as Record<Slot, number>,
  show: { A: false, B: false } as Record<Slot, boolean>,
});

export interface ShownEntry {
  item: CommandMetadata;
  /** In the hidden (pre-clear) region, shown dimmed. */
  wasHidden: boolean;
  /** The entry's number in the undo stack (the oldest is 1). */
  stackNum: number;
}

/**
 * The undo entries newest first, each numbered: the visible ones from 1 (after a clear the list starts
 * again), with the hidden ones shown the whole stack's numbers. Hidden entries only when `showHidden`.
 */
export function shownUndo(undo: CommandMetadata[], hiddenCount: number, showHidden: boolean): ShownEntry[] {
  const all = [...undo].reverse();
  const n = undo.length;
  const visible = n - hiddenCount;
  if (!showHidden) return all.slice(0, visible).map((item, i) => ({ item, wasHidden: false, stackNum: visible - i }));
  return all.map((item, i) => ({ item, wasHidden: i >= visible, stackNum: n - i }));
}
