/**
 * Mark mode of the mapping table (plan 0012 steps 1 and 2): the mark's state, what the keys do with it and
 * what the help line says. The cursor is the table's; it is the mark's moving end.
 */
import { computed, ref, watch, type Ref } from 'vue';
import type { Row } from '@/core';
import { isStepAction, type KeyAction, type MoveAction } from './keyTable';
import { isWholeRows, markHelp, markOf, moveMark, type MarkState } from './tableMark';
import type { CursorPos } from './tableCursor';
import type { BlockOutcome, useBlockActions } from './useBlockActions';
import { showHelpError, showHelpResult } from './useHelpLine';

export interface UseTableMarkOptions {
  props: {
    rows: Row[];
    isLocked: boolean;
    vimKeys: boolean;
    /** Rows picked with the row selection, which keeps Ctrl/⌘+V for its own copies. */
    selected: Set<number>;
    blocks: ReturnType<typeof useBlockActions>;
  };
  cursor: Ref<CursorPos>;
  focusCursor: () => Promise<void>;
  /** A mark starts: the row selection gives way. */
  started: () => void;
}

export function useTableMark({ props, cursor, focusCursor, started }: UseTableMarkOptions) {
  const state = ref<MarkState | null>(null);
  const mark = computed(() => (state.value ? markOf(state.value, cursor.value) : null));

  const end = (): void => { state.value = null; };
  // Another mapping (slot, import, undo of a block) is under the table: the mark is not on it
  watch(() => props.rows, end);

  /** The focus settles first, or it would take the help line back. */
  async function say(message: string, ok = true): Promise<void> {
    await focusCursor();
    if (ok) showHelpResult(message);
    else showHelpError(message);
  }
  const sayMark = (): Promise<void> => say(markHelp(mark.value!, props.vimKeys));
  const report = (outcome: BlockOutcome): Promise<void> => say(outcome.message, outcome.ok);

  function start(rows: boolean): void {
    // On the row number there are no fields to mark: it is a row mark
    state.value = { anchor: { ...(state.value?.anchor ?? cursor.value) }, rows: rows || cursor.value.col === 0 };
    started();
    void sayMark();
  }

  /** A move while marking stretches the mark; false outside mark mode. */
  function stretch(action: MoveAction): boolean {
    if (!state.value) return false;
    cursor.value = moveMark(cursor.value, action);
    void sayMark();
    return true;
  }

  function copyAndEnd(): void {
    const outcome = props.blocks.copy(mark.value!);
    end();
    void report(outcome);
  }

  /** A change ends the mark; a locked slot refuses it and the mark stays. */
  function change(run: () => BlockOutcome): void {
    if (props.isLocked) return void say('Slot is locked', false);
    const outcome = run();
    end();
    void report(outcome);
  }

  const paste = (): void => change(() => props.blocks.paste(cursor.value.row));
  const empty = (): void => change(() => props.blocks.empty(mark.value!));

  /** The keys that concern a mark; false leaves the key to the table's usual handling. */
  function key(action: KeyAction): boolean {
    switch (action) {
      case 'mark':
        if (state.value) copyAndEnd();
        else start(false);
        return true;
      case 'markCells': start(false); return true;
      case 'markRows': start(true); return true;
      case 'blockPaste': paste(); return true;
      case 'blockInsert': change(() => props.blocks.insert(cursor.value.row)); return true;
      case 'blockDelete':
        // Only a mark is deleted; the key is taken either way
        if (state.value) change(() => props.blocks.remove(mark.value!));
        else void say('Mark the rows to delete first (Shift+M)', false);
        return true;
    }
    if (!state.value) {
      // Ctrl/⌘+V pastes the block, unless the row selection has something of its own to paste
      if (action !== 'pasteRows' || props.selected.size > 0 || !props.blocks.clipboard.value) return false;
      paste();
      return true;
    }
    switch (action) {
      case 'markCopy': copyAndEnd(); return true;
      case 'copyRows': void report(props.blocks.copy(mark.value!)); return true;
      case 'pasteRows': paste(); return true;
      case 'markEmpty': case 'clearField': case 'cutRows': empty(); return true;
      case 'clearSelection': end(); void say('Mark ended'); return true;
    }
    if (action === 'open' || action === 'clearRows' || action === 'ccMode' || isStepAction(action)) {
      void say('In mark mode · Esc ends the mark');
      return true;
    }
    return false;
  }

  /** The marked stops of a row, for its tint; a row mark takes the row number too. */
  function markedStops(row: number): [number, number] | null {
    const m = mark.value;
    if (!m || row < m.firstRow || row > m.lastRow) return null;
    return [isWholeRows(m) ? 0 : m.firstColumn + 1, m.lastColumn + 1];
  }

  return { mark, markedStops, end, stretch, key };
}
