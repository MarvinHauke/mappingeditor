import { computed, type Ref } from 'vue';
import {
  importMapping, isEmptyMapping,
  type MappingDocument, type MappingWithAnnotations, type ImportChoice, type ImportResult,
} from '@/core';
import { ImportMappingCommand, type ImportTarget } from '../commands';
import type { CommandResult, Command } from '../commands/Command';
import { useWarningLog } from './useWarningLog';
import { rowNumber } from '../services/rowWords';

type ToastType = 'success' | 'info' | 'warning' | 'error';

export interface UseMappingImportOptions {
  /** Returns the correctly-typed live MappingDocument (bypasses Vue UnwrapRef). */
  doc: () => MappingDocument;
  rowComments: Ref<Record<number, string>>;
  rowColors: Ref<Map<number, string>>;
  globalComment: Ref<string>;
  executeCommand: (cmd: Command) => CommandResult;
  /** Runs the static analysis after the mapping changed. */
  analyze: () => void;
  /** A toast that is logged too. */
  showToast: (message: string, type?: ToastType, duration?: number) => void;
  /** A toast only, for messages already in the log. */
  notify: (message: string, type?: ToastType, duration?: number) => void;
}

/**
 * Imports into the active slot through the core's importMapping (plan 0001, Decisions 16, 18):
 * one undo step, the core's warnings in the log and a toast.
 */
export function useMappingImport(options: UseMappingImportOptions) {
  const {
    doc, rowComments, rowColors, globalComment,
    executeCommand, analyze, showToast, notify,
  } = options;
  const { addEntry, addInfo } = useWarningLog();

  /**
   * What the core reported about a file, visible: one log entry with the warnings as children
   * and one toast (`title` e.g. "Opened FIVE.MAP"). Unknown values and a partial file (Decision 19).
   * The reader's `notes` (an operand FF, plan 0002 Decision 13) go to the log only, as info
   * entries: no toast, not counted in it.
   */
  function reportWarnings(title: string, warnings: string[], notes: string[] = []): void {
    notes.forEach((note) => addInfo('system', `${title}: ${note}`));
    if (warnings.length === 0) return;
    addEntry({
      type: 'warning',
      source: 'system',
      message: `${title}: ${warnings.length} warning${warnings.length === 1 ? '' : 's'}`,
      children: warnings.map((message) => ({ type: 'warning' as const, message })),
    });
    notify(
      warnings.length === 1 ? `${title}: ${warnings[0]}` : `${title}: ${warnings.length} warnings, see the log.`,
      'warning', 8000,
    );
  }

  /** "Empty slot" (GLOSSARY): no row in use; the dialogs then offer the whole-file import. */
  const slotIsEmpty = computed(() => isEmptyMapping(doc()));

  const target: ImportTarget = {
    read: () => ({
      document: doc(),
      annotations: {
        rowComments: { ...rowComments.value },
        rowColors: Object.fromEntries(rowColors.value),
        globalComment: globalComment.value,
      },
    }),
    write: ({ document, annotations }) => {
      // In place: undo commands hold the live document, the comment record and the colour Map
      const live = doc();
      live.header = document.header;
      live.rows = document.rows;
      live.variables = document.variables;

      const comments = rowComments.value;
      for (const key of Object.keys(comments)) delete comments[Number(key)];
      Object.assign(comments, annotations.rowComments);
      rowColors.value.clear();
      for (const [key, color] of Object.entries(annotations.rowColors)) rowColors.value.set(Number(key), color);
      globalComment.value = annotations.globalComment;

      analyze();
    },
  };

  /**
   * Imports `from` (named `label` in messages) into the active slot. Returns the core's result, or
   * null when nothing was imported (the reason is in a toast).
   */
  function importIntoSlot(from: MappingWithAnnotations, choice: ImportChoice, label: string): ImportResult | null {
    let result: ImportResult;
    try {
      result = importMapping(target.read(), from, choice, rowNumber);
    } catch (error) {
      // The core's messages start with "Import: "; the toast says it already
      const reason = (error instanceof Error ? error.message : String(error)).replace(/^Import: /, '');
      showToast(`Import failed: ${reason}`, 'error');
      return null;
    }
    if (!result.rows) {
      showToast('No rows imported: the insert row is past the last row.', 'warning');
      return null;
    }

    const { first, last } = result.rows;
    const affected = Array.from({ length: last - first + 1 }, (_, i) => first + i);
    const description = choice.kind === 'whole-file'
      ? `Import ${label} (whole file)`
      : `Import ${label}: rows ${rowNumber(choice.first)}–${rowNumber(choice.first + affected.length - 1)} at row ${rowNumber(first)}`;
    const outcome = executeCommand(new ImportMappingCommand(target, result, description, affected));
    if (!outcome.success) {
      showToast(`Import failed: ${outcome.error ?? 'unknown error'}`, 'error');
      return null;
    }

    if (result.cut > 0) {
      showToast(
        `Block truncated: ${affected.length} of ${affected.length + result.cut} rows imported (mapping is full).`,
        'warning',
      );
    }
    showToast(
      choice.kind === 'whole-file'
        ? `File imported: ${label}, all ${affected.length} rows, name and variables.`
        : `File imported: ${affected.length} rows from rows ${rowNumber(choice.first)}–${rowNumber(choice.first + affected.length - 1)}.`,
      'success',
    );
    if (result.renames.length > 0) {
      // Plan 0010: imported rows whose variable letter was taken in the mapping (a kept row or a start value)
      const letter = (index: number) => String.fromCharCode(65 + index);
      showToast(
        `Variables moved: ${result.renames.map((r) => `${letter(r.from)} → ${letter(r.to)}`).join(', ')}`,
        'info', 8000,
      );
    }
    reportWarnings(`Import ${label}`, result.warnings);
    return result;
  }

  return { slotIsEmpty, importIntoSlot, reportWarnings, target };
}
