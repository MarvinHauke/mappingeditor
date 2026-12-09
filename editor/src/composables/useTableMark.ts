/**
 * Mark mode of the mapping table (plan 0012): the mark's state, what the keys, the mouse and the
 * Selection panel do with it, and what the help line says. The cursor is the table's; it is the mark's
 * moving end. Without a mark, the block keys take the selected row.
 */
import { computed, ref, watch, type Ref } from 'vue';
import type { Mark, Row, Version } from '@/core';
import { isStepAction, type KeyAction, type MoveAction, type StepAction } from './keyTable';
import { isOneField, isWholeRows, LAST_COLUMN, markHelp, markOf, markText, moveMark, type MarkState } from './tableMark';
import { steppedHalves } from './blockStep';
import type { useRowEditing } from './useRowEditing';
import type { CursorPos } from './tableCursor';

export type BlockCommand = 'copy' | 'paste' | 'insert' | 'empty' | 'delete';
import type { BlockOutcome, useBlockActions } from './useBlockActions';
import { showHelpError, showHelpResult } from './useHelpLine';
import { lockedText } from './slotLock';

export interface UseTableMarkOptions {
  props: {
    rows: Row[];
    version: Version;
    isLocked: boolean;
    editing: ReturnType<typeof useRowEditing>;
    vimKeys: boolean;
    /** The row picked by its number (at most one). */
    selected: number | null;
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

  /** The mouse: a mark from `anchor` to `to`; with a row number at either end it takes whole rows. */
  function between(anchor: CursorPos, to: CursorPos): void {
    const rows = anchor.col === 0 || to.col === 0;
    state.value = { anchor: { ...anchor }, rows };
    cursor.value = { ...to };
    started();
    void sayMark();
  }

  /** Shift+click: the mark reaches from where it started, or from the cursor, to the click. */
  const extend = (to: CursorPos): void => between(state.value?.anchor ?? cursor.value, to);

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
  function change(blockAction: () => BlockOutcome): void {
    if (props.isLocked) return void say(lockedText.value, false);
    const outcome = blockAction();
    end();
    void report(outcome);
  }

  const paste = (atRow = cursor.value.row): void => change(() => props.blocks.paste(atRow));

  /** What the block actions take: the mark, else the selected row. */
  function target(): Mark | null {
    if (mark.value) return mark.value;
    return props.selected === null ? null : wholeRow(props.selected);
  }

  const wholeRow = (row: number): Mark => ({ firstRow: row, lastRow: row, firstColumn: 0, lastColumn: LAST_COLUMN });

  /**
   * The Selection panel's buttons (plan 0005 step 5): the mark, else the selected row, else the cursor
   * row; paste and insert go to its first row.
   */
  function run(command: BlockCommand): void {
    const on = target() ?? wholeRow(cursor.value.row);
    if (command === 'copy') return void report(props.blocks.copy(on));
    if (command === 'paste') return paste(on.firstRow);
    change(() => (command === 'insert' ? props.blocks.insert(on.firstRow)
      : command === 'empty' ? props.blocks.empty(on) : props.blocks.remove(on)));
  }

  /** `+`, `-` and Shift+arrows on a mark (blockStep says which values): one undo entry; the mark stays. */
  function step(action: StepAction): void {
    if (props.isLocked) return void say(lockedText.value, false);
    const m = mark.value!;
    const runKey = ['mark', m.firstRow, m.lastRow, m.firstColumn, m.lastColumn].join(':');
    const halves = steppedHalves(props.rows, m, action, props.version);
    const what = isOneField(m) ? markText(m) : `extras in ${markText(m)}`;
    const changed = props.editing.stepHalves(runKey, halves, `Step ${what}`);
    const why = halves.length ? 'No marked value can step' : 'A mark steps only its extras';
    void say(changed ? `Stepped ${what} · Esc ends the mark` : why);
  }

  /** A move of rows takes the mark along, or without one the cursor. */
  function shift(rows: number): void {
    cursor.value = { ...cursor.value, row: cursor.value.row + rows };
    if (!state.value) return;
    state.value = { ...state.value, anchor: { ...state.value.anchor, row: state.value.anchor.row + rows } };
    void sayMark();
  }

  /** The keys that concern a mark or the selected row; false leaves the key to the usual handling. */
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
        // The key is taken either way, so the browser doesn't get it
        if (target()) run('delete');
        else void say('Mark the rows to delete first (Shift+M)', false);
        return true;
    }
    if (!state.value) {
      const selected = props.selected !== null;
      switch (action) {
        case 'pasteRows':
          if (!props.blocks.clipboard.value) return false;
          if (selected) run('paste');
          else paste();
          return true;
        // Ctrl/⌘+C and X fall back to the cursor row, as the panel's buttons do (plan 0005 Decision 27)
        case 'copyRows': run('copy'); return true;
        case 'cutRows': run('empty'); return true;
        case 'markCopy': if (selected) run('copy'); return selected;
        case 'clearRows': case 'markEmpty': if (selected) run('empty'); return selected;
        // `yy` and `dd`: the cursor's row, whatever is selected (Decision 19)
        case 'rowCopy': void report(props.blocks.copy(wholeRow(cursor.value.row))); return true;
        case 'rowEmpty': change(() => props.blocks.empty(wholeRow(cursor.value.row))); return true;
        default: return false;
      }
    }
    if (isStepAction(action)) {
      step(action);
      return true;
    }
    switch (action) {
      case 'markCopy': copyAndEnd(); return true;
      case 'copyRows': run('copy'); return true;
      case 'pasteRows': paste(); return true;
      case 'markEmpty': case 'clearField': case 'cutRows': run('empty'); return true;
      case 'endMark': end(); void say('Mark ended'); return true;
      case 'open': case 'clearRows': case 'ccMode': void say('In mark mode · Esc ends the mark'); return true;
      default: return false;
    }
  }

  /** The marked stops of a row, for its tint; a row mark takes the row number too. */
  function markedStops(row: number): [number, number] | null {
    const m = mark.value;
    if (!m || row < m.firstRow || row > m.lastRow) return null;
    return [isWholeRows(m) ? 0 : m.firstColumn + 1, m.lastColumn + 1];
  }

  return { mark, markedStops, end, stretch, key, between, extend, run, shift };
}
