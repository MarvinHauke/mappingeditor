/**
 * The Import panel's state (plan 0014 step 1): a file or a preset chosen, its name and description, and
 * Replace: the whole mapping of the slot swapped for it as one undo step. Opening the panel shows all
 * 70 incoming rows dimmed in the table (the preview); closing it puts the table back.
 */
import { computed, reactive, ref, shallowRef, watch } from 'vue';
import { ROW_COUNT, type Annotations, type ImportChoice, type ImportResult, type MappingDocument, type MappingWithAnnotations } from '@/core';
import { useImportRange } from './useImportRange';
import type { SlotRowLike } from './usePresetImport';
import { ImportMappingCommand, type ImportTarget } from '../commands';
import type { Command, CommandResult } from '../commands/Command';
import {
  buildGhostRows, loadLocalFile, usePresetImport, type ImportPreview, type PresetManifestEntry,
} from './usePresetImport';
import { lockedText } from './slotLock';

export type ImportTab = 'file' | 'presets';

/** What was chosen: where it came from and what it says about itself. */
export interface ImportSource {
  kind: 'file' | 'preset';
  /** The file name, or the preset's label. */
  label: string;
  /** The mapping's own name (its header). */
  name: string;
  /** The description: the global comment of a .JSON; a preset's manifest text; none for a .MAP. */
  description: string;
  doc: MappingDocument;
  annotations: Annotations;
  /** The chosen file, kept for the Add rows path. */
  file?: File;
  /** Writes the reader's warnings to the History: run when the import happens, not when the file is chosen. */
  report: () => void;
}

export interface UseImportPanelOptions {
  target: ImportTarget;
  executeCommand: (cmd: Command) => CommandResult;
  /** The slot refuses changes (locked, or unreadable). */
  isLocked: () => boolean;
  /** "1" or "2". */
  slotNumber: () => string;
  reportWarnings: (title: string, warnings: string[], notes?: string[]) => void;
  showToast: (message: string, type?: 'success' | 'info' | 'warning' | 'error', duration?: number) => void;
  /** A notice in the History: a file that could not be read (plan 0015 Decision 1). */
  reportError: (message: string) => void;
  /** Saves the slot now, not after its wait. */
  saveNow: () => void;
  /** The slot's rows, for the first free row. */
  slotRows: () => SlotRowLike[];
  /** Imports a block (the core's importMapping, one undo step); null when nothing was imported. */
  importInto: (from: MappingWithAnnotations, choice: ImportChoice, label: string) => ImportResult | null;
  /** Brings the left column to the panel (the Selection tab, a folded column's drawer). */
  reveal: () => void;
}

export function useImportPanel(o: UseImportPanelOptions) {
  const open = ref(false);
  const tab = ref<ImportTab>('file');
  const source = shallowRef<ImportSource | null>(null);
  const loading = ref(false);
  const presets = ref<PresetManifestEntry[]>([]);
  const presetsError = ref('');
  const { fetchPresetManifest, loadPreset } = usePresetImport();

  // Add rows instead…: a block of the source at a row of the slot (the folded options)
  const adding = ref(false);
  const range = useImportRange(() => source.value?.doc.rows ?? null, o.slotRows);
  const rowComments = ref(false);
  const rowColors = ref(false);
  // A new source: its used rows as the block, the file's annotations on when it has them
  watch(source, (from) => {
    if (!from) return;
    range.resetFor(from.doc.rows);
    rowComments.value = Object.keys(from.annotations.rowComments).length > 0;
    rowColors.value = Object.keys(from.annotations.rowColors).length > 0;
  });

  function show(which: ImportTab): void {
    tab.value = which;
    open.value = true;
    o.reveal();
    if (which === 'presets' && presets.value.length === 0) void loadManifest();
  }

  async function loadManifest(): Promise<void> {
    try {
      presets.value = await fetchPresetManifest();
      presetsError.value = '';
    } catch (error) {
      presetsError.value = error instanceof Error ? error.message : String(error);
    }
  }

  function close(): void {
    open.value = false;
    source.value = null;
    adding.value = false;
  }

  function setTab(which: ImportTab): void {
    if (which === 'presets' && presets.value.length === 0) void loadManifest();
    tab.value = which;
  }

  /** A file from the picker or the File menu: read, and shown as the source. */
  async function chooseFile(file: File): Promise<void> {
    if (!open.value) show('file');
    loading.value = true;
    try {
      const result = await loadLocalFile(file);
      source.value = {
        kind: 'file', label: file.name, name: result.doc.header.fileName, description: result.globalComment,
        doc: result.doc, annotations: { rowComments: result.rowComments, rowColors: result.rowColors, globalComment: result.globalComment }, file,
        report: () => o.reportWarnings(`Opened ${file.name}`, result.warnings, result.notes),
      };
    } catch (error) {
      source.value = null;
      o.reportError(`Failed to load "${file.name}": ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      loading.value = false;
    }
  }

  async function choosePreset(entry: PresetManifestEntry): Promise<void> {
    loading.value = true;
    try {
      const { doc, warnings, notes } = await loadPreset(entry.filename);
      source.value = {
        kind: 'preset', label: entry.label, name: doc.header.fileName, description: entry.description ?? '',
        doc, annotations: { rowComments: {}, rowColors: {}, globalComment: '' },
        report: () => o.reportWarnings(`Opened ${entry.label}`, warnings, notes),
      };
    } catch (error) {
      source.value = null;
      o.reportError(`Failed to load preset "${entry.label}": ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      loading.value = false;
    }
  }

  /** Swaps the slot's whole mapping for the source: one undo step; a locked or unreadable slot refuses. */
  function replace(): boolean {
    const from = source.value;
    if (!from) return false;
    if (o.isLocked()) {
      o.showToast(lockedText.value, 'warning');
      return false;
    }
    const all = Array.from({ length: ROW_COUNT }, (_, i) => i);
    const outcome = o.executeCommand(new ImportMappingCommand(
      o.target, { document: from.doc, annotations: from.annotations }, `Replace slot ${o.slotNumber()} with ${from.label}`, all,
    ));
    if (!outcome.success) {
      o.showToast(`Replace failed: ${outcome.error ?? 'unknown error'}`, 'error');
      return false;
    }
    o.showToast(`Slot ${o.slotNumber()} replaced with ${from.label} · Undo brings the old mapping back`, 'success');
    from.report();
    // The reload right after must not lose it
    o.saveNow();
    close();
    return true;
  }

  /** Adds the chosen block to the slot's rows: one undo step, saved at once. */
  function addRows(): boolean {
    const from = source.value;
    if (!from) return false;
    if (o.isLocked()) {
      o.showToast(lockedText.value, 'warning');
      return false;
    }
    const result = o.importInto(
      { document: from.doc, annotations: from.annotations },
      range.choice({ rowComments: rowComments.value, rowColors: rowColors.value, globalComment: false }),
      from.label,
    );
    if (!result) return false;
    from.report();
    o.saveNow();
    close();
    return true;
  }

  /** The Add rows form as one object (reactive: the template reads it without .value). */
  const add = reactive({
    open: adding,
    startLine: range.startLine, endLine: range.endLine, targetRow: range.targetRow,
    count: range.selectedRangeCount, lastTargetRow: range.lastTargetRow, lastRow: range.LAST_ROW,
    rowCount: computed(() => source.value?.doc.rows.length ?? 0),
    rowComments, rowColors,
    setStart: range.clampStart, setEnd: range.clampEnd, setTarget: range.clampTargetRow,
    firstFree: () => range.clampTargetRow(range.freeStart()),
    toggle: () => { adding.value = !adding.value; },
    run: addRows,
  });

  /** The table's preview: all incoming rows as ghosts, from row 0; with Add rows, where the block lands. */
  const preview = computed<ImportPreview | null>(() => {
    if (!open.value || !source.value) return null;
    if (adding.value) return range.preview.value && { ...range.preview.value, document: source.value.doc };
    const { ghostRows, cutCount } = buildGhostRows(source.value.doc.rows, 0, ROW_COUNT - 1, 0);
    return { document: source.value.doc, targetIndex: 0, blockSize: ROW_COUNT, ghostRows, cutCount };
  });

  return { open, tab, source, loading, presets, presetsError, show, close, setTab, chooseFile, choosePreset, replace, add, preview };
}
