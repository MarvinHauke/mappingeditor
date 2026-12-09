/**
 * What the Selection panel shows and acts on (plan 0005 Decision 15): the mark, else the selected row,
 * else the cursor row. The panel's own changes (comment, colour, clearing a half, moving rows) go
 * through undo commands from here.
 */
import { computed, ref, shallowRef, type Ref } from 'vue';
import type { Mark, Row, Side } from '@/core';
import { BatchCommand, SetRowColorCommand, SetRowCommentCommand } from '../commands';
import type { Command, CommandResult } from '../commands/Command';
import { COLOR_PALETTE } from '../constants/colors';
import { rowsText } from '../services/rowWords';
import type { MoveRowsResult } from './useRowActions';
import { shownBy } from './selectionView';

export interface UseSelectionTargetOptions {
  rows: () => Row[];
  selectedRowIndex: Ref<number | null>;
  rowComments: Ref<Record<number, string>>;
  rowColors: Ref<Map<number, string>>;
  executeCommand: (cmd: Command) => CommandResult;
  clearSource: (row: number) => void;
  clearDestination: (row: number) => void;
  moveRowsUp: (rows: number[]) => MoveRowsResult;
  moveRowsDown: (rows: number[]) => MoveRowsResult;
  /** The table takes the mark along, or the cursor, with moved rows; and lets a mark go. */
  table: () => { shiftRows: (rows: number) => void; endMark: () => void } | null;
  clearRowSelection: () => void;
  showToast: (message: string, type?: 'success' | 'info' | 'warning' | 'error', duration?: number) => void;
}

export function useSelectionTarget(options: UseSelectionTargetOptions) {
  const { selectedRowIndex, rowComments, rowColors, executeCommand } = options;

  const tableMark = shallowRef<Mark | null>(null);
  const cursorRow = ref(0);
  const panelShows = computed(() => shownBy(tableMark.value, selectedRowIndex.value, cursorRow.value));
  // Before the first mapping is loaded there are no rows yet
  const panelRow = computed(() => options.rows()[panelShows.value.rows[0]] as Row | undefined);
  const canMoveUp = computed(() => panelShows.value.rows[0] > 0);
  const canMoveDown = computed(() => panelShows.value.rows[panelShows.value.rows.length - 1] < 69);

  // Reference updates of moves are told once, after a second without a move
  let referenceCount = 0;
  let orderWarnings: { message: string }[] = [];
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  function tellMoves(result: MoveRowsResult['referenceUpdateResult']): void {
    referenceCount += result.updatedCount;
    for (const warning of result.warnings.filter((w) => w.type === 'definition_order')) {
      if (!orderWarnings.some((w) => w.message === warning.message)) orderWarnings.push(warning);
    }
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (referenceCount > 0) {
        options.showToast(`Updated ${referenceCount} row reference${referenceCount > 1 ? 's' : ''}.`, 'info');
        referenceCount = 0;
      }
      for (const warning of orderWarnings) options.showToast(warning.message, 'warning', 8000);
      orderWarnings = [];
    }, 1000);
  }

  function move(direction: -1 | 1): void {
    const { kind, rows } = panelShows.value;
    const result = (direction < 0 ? options.moveRowsUp : options.moveRowsDown)(rows);
    if (kind === 'selected') selectedRowIndex.value = result.newIndices[0] ?? null;
    else options.table()?.shiftRows(direction);
    tellMoves(result.referenceUpdateResult);
  }

  function setComment(rowIndex: number, text: string): void {
    if (text !== (rowComments.value[rowIndex] ?? '')) executeCommand(new SetRowCommentCommand(rowIndex, text, rowComments.value));
  }

  /** The swatches colour the rows the panel shows. */
  function setColor(color: string | null): void {
    const value = color && COLOR_PALETTE[color] ? COLOR_PALETTE[color] : null;
    const rows = panelShows.value.rows;
    const commands = rows.map((idx) => new SetRowColorCommand(idx, value, rowColors.value));
    if (commands.length === 1) executeCommand(commands[0]);
    else executeCommand(new BatchCommand(commands, `Colour ${rowsText(rows)}`));
  }

  const clearHalf = (rowIndex: number, side: Side): void => (side === 'source' ? options.clearSource : options.clearDestination)(rowIndex);

  function endMark(): void {
    options.table()?.endMark();
    options.clearRowSelection();
  }

  return { tableMark, cursorRow, panelShows, panelRow, canMoveUp, canMoveDown, move, setComment, setColor, clearHalf, endMark };
}
