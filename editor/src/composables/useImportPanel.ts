/**
 * The Import panel's state (plan 0014 step 1): a file or a preset chosen, its name and description, and
 * Replace: the whole mapping of the slot swapped for it as one undo step. Opening the panel shows all
 * 70 incoming rows dimmed in the table (the preview); closing it puts the table back.
 */
import { computed, ref, shallowRef } from 'vue';
import { ROW_COUNT, type Annotations, type MappingDocument } from '@/core';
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
  /** Saves the slot now, not after its wait. */
  saveNow: () => void;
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
      o.reportWarnings(`Opened ${file.name}`, result.warnings, result.notes);
      source.value = {
        kind: 'file', label: file.name, name: result.doc.header.fileName, description: result.globalComment,
        doc: result.doc, annotations: { rowComments: result.rowComments, rowColors: result.rowColors, globalComment: result.globalComment }, file,
      };
    } catch (error) {
      source.value = null;
      o.showToast(`Failed to load "${file.name}": ${error instanceof Error ? error.message : String(error)}`, 'error');
    } finally {
      loading.value = false;
    }
  }

  async function choosePreset(entry: PresetManifestEntry): Promise<void> {
    loading.value = true;
    try {
      const { doc, warnings, notes } = await loadPreset(entry.filename);
      o.reportWarnings(`Opened ${entry.label}`, warnings, notes);
      source.value = {
        kind: 'preset', label: entry.label, name: doc.header.fileName, description: entry.description ?? '',
        doc, annotations: { rowComments: {}, rowColors: {}, globalComment: '' },
      };
    } catch (error) {
      source.value = null;
      o.showToast(`Failed to load preset "${entry.label}": ${error instanceof Error ? error.message : String(error)}`, 'error');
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
    // The reload right after must not lose it
    o.saveNow();
    close();
    return true;
  }

  /** The table's preview: all incoming rows as ghosts, from row 0. */
  const preview = computed<ImportPreview | null>(() => {
    if (!open.value || !source.value) return null;
    const { ghostRows, cutCount } = buildGhostRows(source.value.doc.rows, 0, ROW_COUNT - 1, 0);
    return { targetIndex: 0, blockSize: ROW_COUNT, ghostRows, cutCount };
  });

  return { open, tab, source, loading, presets, presetsError, show, close, setTab, chooseFile, choosePreset, replace, preview };
}
