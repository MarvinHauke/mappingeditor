import { readMap, readJson } from '@/core';
import type { MappingDocument } from '@/core';
import { ROW_COUNT, isRowInUse } from '@/core';
import type { RowWordsView } from '@/core';

export interface LoadedFileResult {
  doc: MappingDocument;
  rowComments: Record<number, string>;
  rowColors: Record<number, string>;
  globalComment: string;
  /** What the core reported while reading (unknown values, a partial file); the app shows them. */
  warnings: string[];
  /** The reader's notes (an operand FF): for the log only, no toast. */
  notes: string[];
}

export interface PresetManifestEntry {
  id: string;
  filename: string;
  label: string;
  category?: string;
  description?: string;
  tags?: string[];
  author?: string;
}

export interface GhostRow {
  srcIndex: number;
  sourceType: string;
  sourceFunc: string;
  destType: string;
  destFunc: string;
}

export interface ImportPreview {
  targetIndex: number;
  blockSize: number;
  ghostRows: GhostRow[];
  cutCount: number;
}

export async function loadLocalFile(file: File): Promise<LoadedFileResult> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.map')) {
    const { document, warnings, notes } = readMap(new Uint8Array(await file.arrayBuffer()));
    return { doc: document, rowComments: {}, rowColors: {}, globalComment: '', warnings, notes };
  }
  if (name.endsWith('.json')) {
    const { document, annotations, warnings, notes } = readJson(await file.text());
    return { doc: document, ...annotations, warnings, notes };
  }
  throw new Error(`Unsupported file type: ${file.name}`);
}

// Structural interface to handle both real class instances and Vue's UnwrapRef versions
interface GhostRowLike {
  source: { type: { key: number; abbr: string }; function: { abbr: string } };
  destination: { type: { abbr: string }; function: { abbr: string } };
}

export function buildGhostRows(
  sourceRows: GhostRowLike[],
  startLine: number,
  endLine: number,
  targetIndex: number
): { ghostRows: GhostRow[]; cutCount: number } {
  const ghostRows: GhostRow[] = [];
  let cutCount = 0;
  for (let i = 0; i <= endLine - startLine; i++) {
    const srcRow = sourceRows[startLine + i];
    if (!srcRow) { cutCount++; continue; }
    if (targetIndex + i >= ROW_COUNT) { cutCount++; continue; }
    ghostRows.push({
      srcIndex: startLine + i,
      sourceType: srcRow.source.type.abbr,
      sourceFunc: srcRow.source.function.abbr,
      destType: srcRow.destination.type.abbr,
      destFunc: srcRow.destination.function.abbr,
    });
  }
  return { ghostRows, cutCount };
}

/** A row as isRowInUse reads it: a MappingDocument row or its Vue-unwrapped form. */
export type SlotRowLike = RowWordsView;

/** The rows in use (isRowInUse: a source or a destination field set). */
export function getUsedRowCount(doc: { rows: SlotRowLike[] }): number {
  return doc.rows.filter(isRowInUse).length;
}

/**
 * The first free row: the one after the last row in use (isRowInUse), 0 when no row is in use.
 * It can be ROW_COUNT when the last row is in use; callers clamp it.
 */
export function findFirstFreeRow(rows: SlotRowLike[]): number {
  let lastInUse = -1;
  rows.forEach((row, i) => { if (isRowInUse(row)) lastInUse = i; });
  return lastInUse + 1;
}

export function usePresetImport() {
  async function fetchPresetManifest(): Promise<PresetManifestEntry[]> {
    const response = await fetch('/examples/manifest.json');
    if (!response.ok) {
      throw new Error(`Failed to load preset manifest: ${response.statusText}`);
    }
    const data = await response.json() as { presets: PresetManifestEntry[] };
    return data.presets;
  }

  async function loadPreset(filename: string): Promise<{ doc: MappingDocument; warnings: string[]; notes: string[] }> {
    const response = await fetch(`/examples/${filename}`);
    if (!response.ok) {
      throw new Error(`Failed to load preset "${filename}": ${response.statusText}`);
    }
    const buffer = await response.arrayBuffer();
    const { document, warnings, notes } = readMap(new Uint8Array(buffer));
    return { doc: document, warnings, notes };
  }

  return {
    fetchPresetManifest,
    loadPreset,
    getUsedRowCount,
    findFirstFreeRow,
  };
}
