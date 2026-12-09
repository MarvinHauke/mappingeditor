/**
 * What turns the value under the table's cursor (plan 0004 step 6): the step keys, and the MIDI CC
 * level / event switch.
 */
import type { Ref } from 'vue';
import { cellText, type Row, type Version } from '@/core';
import { fieldAt, type CursorPos } from './tableCursor';
import type { StepAction } from './keyTable';
import { stepOf } from './stepKeys';
import { switchedCcMode } from './numberEntry';
import { clearHelpNotice, showHelpError, showHelpResult } from './useHelpLine';
import type { useRowEditing } from './useRowEditing';
import { tripletOf } from '../services/rowWords';
import { lockedText } from './slotLock';

export interface UseTableSteppingOptions {
  props: { rows: Row[]; version: Version; isLocked: boolean; editing: ReturnType<typeof useRowEditing> };
  cursor: Ref<CursorPos>;
  focusCursor: () => Promise<void>;
  /** Writes a field under the lock rule; false when refused. */
  write: (pos: CursorPos, value: number) => boolean;
  /** Why a field has nothing to turn, to be said; or null. */
  nothingToStep: (pos: CursorPos) => string | null;
}

export function useTableStepping({ props, cursor, focusCursor, write, nothingToStep }: UseTableSteppingOptions) {
  /** Shift+arrows, + and -: turns the value under the cursor; the help line follows it. */
  async function step(action: StepAction): Promise<void> {
    const pos = cursor.value;
    const stop = fieldAt(pos.col);
    await focusCursor();
    if (!stop) return showHelpResult('The row number has no value to step');
    if (props.isLocked) return showHelpError(lockedText.value);
    const { side, field } = stop;
    const twoValues = cellText(side, field, tripletOf(props.rows[pos.row][side]), props.version).values.length > 1;
    const { value, delta } = stepOf(action, twoValues);
    if (props.editing.stepFieldValue(pos.row, side, field, value, delta)) {
      // The command's "Done:" notice would hide the new value's help
      clearHelpNotice();
      return;
    }
    const reason = nothingToStep(pos);
    if (reason) showHelpResult(reason);
  }

  /** Ctrl/⌘+Shift+Up/Down: a MIDI CC source under the cursor, level or event (Decision 33). */
  async function switchMode(): Promise<void> {
    const pos = cursor.value;
    const stop = fieldAt(pos.col);
    await focusCursor();
    const word = stop?.field === 'extra' ? switchedCcMode(stop.side, tripletOf(props.rows[pos.row][stop.side]), props.version) : null;
    if (word === null) return showHelpResult('Only a MIDI CC source extra has level and event');
    if (write(pos, word)) clearHelpNotice();
  }

  return { step, switchMode };
}
