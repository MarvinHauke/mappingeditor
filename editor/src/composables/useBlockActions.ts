/**
 * Copy, paste (over or inserting) and clear of a mark (plan 0012 steps 1 and 2, Decision 23), through the
 * core's block operations. A change is one undo step; what happened comes back as the help line's words. The copied block stays
 * across slots.
 */
import { shallowRef } from 'vue';
import {
  copyBlock, deleteRows, emptyBlock, pasteBlock, PasteFitError, RowsInUseError, ROW_COUNT,
  type Block, type BlockResult, type Mark,
} from '@/core';
import { copyMapping, ImportMappingCommand, type ImportTarget } from '../commands';
import type { Command, CommandResult } from '../commands/Command';
import { columnsText, isWholeRows, markText } from './tableMark';
import { useWarningLog } from './useWarningLog';
import { resolveRows, rowLabel, rowNumber } from '../services/rowWords';

export interface BlockOutcome { ok: boolean; message: string }

const rowSpan = (first: number, last: number): string =>
  first === last ? `row ${rowLabel(first)}` : `rows ${rowLabel(first)}–${rowLabel(last)}`;

/** Why a paste or insert was refused, in the app's row numbers; anything else goes on up. */
function refusal(what: 'Paste' | 'Insert', error: unknown): BlockOutcome {
  if (error instanceof PasteFitError) {
    const { atRow, rowCount, overflow } = error;
    return { ok: false, message: `${what} refused: ${overflow} of ${rowCount} rows ${overflow === 1 ? 'does' : 'do'} not fit from row ${rowNumber(atRow)} (the last row is ${rowNumber(ROW_COUNT - 1)})` };
  }
  if (error instanceof RowsInUseError) {
    const rows = error.rows.map(rowNumber).join(', ');
    return { ok: false, message: `${what} refused: ${error.rows.length === 1 ? 'row' : 'rows'} ${rows} would be pushed off the end` };
  }
  throw error;
}

export function useBlockActions(target: ImportTarget, executeCommand: (cmd: Command) => CommandResult) {
  const clipboard = shallowRef<Block | null>(null);
  const { addWarning } = useWarningLog();

  /** Puts the changed rows and the Annotations into the slot as one command. */
  function apply(result: BlockResult, description: string, done: string): BlockOutcome {
    if (!result.rows.length) return { ok: true, message: `${resolveRows(done)} · nothing changed` };
    const after = copyMapping(target.read());
    const changed = new Map(result.rows.map((row) => [row.index, row]));
    after.document.rows = after.document.rows.map((row) => changed.get(row.index) ?? row);
    after.annotations = result.annotations;
    const outcome = executeCommand(new ImportMappingCommand(target, after, description, [...changed.keys()]));
    if (!outcome.success) return { ok: false, message: `${resolveRows(description)} failed: ${outcome.error ?? 'unknown error'}` };
    result.warnings.forEach((warning) => addWarning('system', `${resolveRows(description)}: ${warning}`));
    return { ok: true, message: [resolveRows(done), ...result.warnings].join(' · ') };
  }

  function copy(mark: Mark): BlockOutcome {
    clipboard.value = copyBlock(target.read(), mark);
    return { ok: true, message: `Copied ${markText(mark)}` };
  }

  /** The block lands in its own columns, from `atRow` down. */
  function paste(atRow: number): BlockOutcome {
    const block = clipboard.value;
    if (!block) return { ok: false, message: 'Nothing copied yet' };
    const where = `${rowSpan(atRow, atRow + block.rows.length - 1)}, ${columnsText(block)}`;
    try {
      return apply(pasteBlock(target.read(), block, atRow, 'over', rowNumber), `Paste over ${where}`, `Pasted over ${where}`);
    } catch (error) {
      return refusal('Paste', error);
    }
  }

  /** The block's rows go in at `atRow` as whole rows (Decision 10); the rows from there move down. */
  function insert(atRow: number): BlockOutcome {
    const block = clipboard.value;
    if (!block) return { ok: false, message: 'Nothing copied yet' };
    const where = rowSpan(atRow, atRow + block.rows.length - 1);
    const whole = isWholeRows(block) ? '' : ', as whole rows';
    try {
      return apply(pasteBlock(target.read(), block, atRow, 'insert', rowNumber), `Insert ${where}`, `Inserted ${where}${whole} · rows below moved down`);
    } catch (error) {
      return refusal('Insert', error);
    }
  }

  /**
   * Clear is a cut (the mark is copied first). Whole rows lose their comment and colour and warn for
   * every row that reads them (the core's deleteRows); fields empty as clearing them does (emptyBlock).
   * No row moves (Decisions 21, 23).
   */
  function clear(mark: Mark): BlockOutcome {
    copy(mark);
    const rows = rowSpan(mark.firstRow, mark.lastRow);
    if (isWholeRows(mark)) {
      return apply(deleteRows(target.read(), mark, rowNumber), `Clear ${rows}`, `Cleared ${rows} · no row moved`);
    }
    const where = `${rows}, ${columnsText(mark)}`;
    return apply(emptyBlock(target.read(), mark), `Clear ${where}`, `Cleared ${where}`);
  }

  return { clipboard, copy, paste, insert, clear };
}
