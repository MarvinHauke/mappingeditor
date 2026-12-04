import { ref, computed, watch } from 'vue';
import { ROW_COUNT, type ImportChoice } from '@/core';
import { buildGhostRows, type ImportPreview, type SlotRowLike, findFirstFreeRow } from './usePresetImport';

const LAST_ROW = ROW_COUNT - 1;

type FileRow = Parameters<typeof buildGhostRows>[0][number];
type SlotRow = SlotRowLike;

export interface ImportFlags {
  rowComments: boolean;
  rowColors: boolean;
  globalComment: boolean;
}

/**
 * The row range of an import dialog, shared by LocalImportModal and PresetLibraryModal: an empty
 * slot takes the whole file (rows 0-69 at row 0, plan 0001 Decision 14), otherwise a block of the
 * file's rows at a row of the slot.
 */
export function useImportRange(
  fileRows: () => FileRow[] | null,
  slotRows: () => SlotRow[],
  slotIsEmpty: () => boolean,
) {
  const startLine = ref(0);
  const endLine = ref(0);
  const targetRow = ref(0);

  const wholeFile = computed(() => slotIsEmpty());
  const selectedRangeCount = computed(() => (fileRows() ? endLine.value - startLine.value + 1 : 0));
  /** The last slot row the block writes (it is cut at the last row). */
  const lastTargetRow = computed(() => Math.min(targetRow.value + selectedRangeCount.value - 1, LAST_ROW));

  /** A new file: its rows up to the last one in use as the block, at the slot's first free row. */
  function resetFor(rows: SlotRow[]): void {
    startLine.value = 0;
    endLine.value = Math.max(0, findFirstFreeRow(rows) - 1);
    targetRow.value = firstFreeRow();
  }

  /** The row after the slot's last row in use (the last row when that one is in use). */
  function firstFreeRow(): number {
    return Math.min(findFirstFreeRow(slotRows()), LAST_ROW);
  }

  function clampStart(val: number): void {
    startLine.value = Math.max(0, Math.min(val, endLine.value, LAST_ROW));
  }

  function clampEnd(val: number): void {
    endLine.value = Math.max(startLine.value, Math.min(val, LAST_ROW));
  }

  /** The insert row, kept where the whole block fits. */
  function clampTargetRow(val: number): void {
    const maxStart = Math.max(0, LAST_ROW - (selectedRangeCount.value - 1));
    targetRow.value = Math.max(0, Math.min(val, maxStart));
  }

  watch(startLine, (val) => { if (val > endLine.value) endLine.value = val; });
  watch(endLine, (val) => { if (val < startLine.value) startLine.value = val; });

  /** What importMapping is asked to do. */
  function choice(flags: ImportFlags): ImportChoice {
    return wholeFile.value
      ? { kind: 'whole-file', ...flags }
      : {
        kind: 'block', first: startLine.value, last: endLine.value, at: targetRow.value,
        rowComments: flags.rowComments, rowColors: flags.rowColors,
      };
  }

  /** The ghost rows the table shows while the dialog is open. */
  const preview = computed<ImportPreview | null>(() => {
    const rows = fileRows();
    if (!rows) return null;
    const [first, last, at] = wholeFile.value
      ? [0, LAST_ROW, 0]
      : [startLine.value, endLine.value, targetRow.value];
    if (last < first) return null;
    const { ghostRows, cutCount } = buildGhostRows(rows, first, last, at);
    return { targetIndex: at, blockSize: last - first + 1, ghostRows, cutCount };
  });

  return {
    LAST_ROW, startLine, endLine, targetRow, wholeFile, selectedRangeCount, lastTargetRow,
    resetFor, firstFreeRow, clampStart, clampEnd, clampTargetRow, choice, preview,
  };
}
