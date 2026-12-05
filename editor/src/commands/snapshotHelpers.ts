/**
 * Shared snapshot types and helpers for row-level undo/redo commands
 */

import {
  Source, SourceType, SourceFunction, SourceExtra,
  Destination, DestinationType, DestinationFunction, DestinationExtra,
  Row as MappingRow
} from '@/core';
import { EMPTY_KEY, EMPTY_LABEL } from '@/core';

export interface SourceSnapshot {
  typeKey: number; typeAbbr: string; typeDesc: string;
  funcKey: number; funcAbbr: string; funcDesc: string;
  extraKey: number; extraAbbr: string; extraDesc: string;
  /** Written by older app versions (the removed per-row type selection); ignored. */
  selectedTypeKey?: number;
}

export interface DestinationSnapshot {
  typeKey: number; typeAbbr: string; typeDesc: string;
  funcKey: number; funcAbbr: string; funcDesc: string;
  extraKey: number; extraAbbr: string; extraDesc: string;
  /** Written by older app versions (the removed per-row type selection); ignored. */
  selectedTypeKey?: number;
}

/** Row words 6–9 (unused1–4), kept as read (plan 0001, Decision 5). */
export interface RowWords {
  unused1: number; unused2: number; unused3: number; unused4: number;
}

export interface RowSnapshot {
  rowIndex: number;
  source: SourceSnapshot;
  destination: DestinationSnapshot;
  comment: string | null;
  /** Words 6–9; absent (older snapshots, copy/clear/move) leaves the row's words as they are. */
  words?: RowWords;
}

export function captureRowWords(row: MappingRow): RowWords {
  return { unused1: row.unused1, unused2: row.unused2, unused3: row.unused3, unused4: row.unused4 };
}

/** A source's fields as a snapshot (a row's, or a copied one). */
export function sourceSnapshotOf(source: Source): SourceSnapshot {
  return {
    typeKey: source.type.key, typeAbbr: source.type.abbr, typeDesc: source.type.description,
    funcKey: source.function.key, funcAbbr: source.function.abbr, funcDesc: source.function.description,
    extraKey: source.extra.keyOrValue, extraAbbr: source.extra.abbr, extraDesc: source.extra.description
  };
}

export function captureSourceSnapshot(row: MappingRow): SourceSnapshot {
  return sourceSnapshotOf(row.source);
}

/** A destination's fields as a snapshot (a row's, or a copied one). */
export function destinationSnapshotOf(destination: Destination): DestinationSnapshot {
  return {
    typeKey: destination.type.key, typeAbbr: destination.type.abbr, typeDesc: destination.type.description,
    funcKey: destination.function.key, funcAbbr: destination.function.abbr, funcDesc: destination.function.description,
    extraKey: destination.extra.keyOrValue, extraAbbr: destination.extra.abbr, extraDesc: destination.extra.description
  };
}

export function captureDestinationSnapshot(row: MappingRow): DestinationSnapshot {
  return destinationSnapshotOf(row.destination);
}

export function captureRowSnapshot(
  row: MappingRow,
  rowComments: Record<number, string>
): RowSnapshot {
  return {
    rowIndex: row.index,
    source: captureSourceSnapshot(row),
    destination: captureDestinationSnapshot(row),
    comment: rowComments[row.index] ?? null
  };
}

export function applySourceSnapshot(
  row: MappingRow,
  snap: SourceSnapshot
): void {
  row.source = new Source(
    new SourceType(snap.typeKey, snap.typeAbbr, snap.typeDesc),
    new SourceFunction(snap.funcKey, snap.funcAbbr, snap.funcDesc),
    new SourceExtra(snap.extraKey, snap.extraAbbr, snap.extraDesc)
  );
}

export function applyDestinationSnapshot(
  row: MappingRow,
  snap: DestinationSnapshot
): void {
  row.destination = new Destination(
    new DestinationType(snap.typeKey, snap.typeAbbr, snap.typeDesc),
    new DestinationFunction(snap.funcKey, snap.funcAbbr, snap.funcDesc),
    new DestinationExtra(snap.extraKey, snap.extraAbbr, snap.extraDesc)
  );
}

export function applyRowSnapshot(
  rows: MappingRow[],
  snap: RowSnapshot,
  rowComments: Record<number, string>
): void {
  const row = rows.find(r => r.index === snap.rowIndex);
  if (!row) return;

  applySourceSnapshot(row, snap.source);
  applyDestinationSnapshot(row, snap.destination);
  if (snap.words) {
    row.unused1 = snap.words.unused1;
    row.unused2 = snap.words.unused2;
    row.unused3 = snap.words.unused3;
    row.unused4 = snap.words.unused4;
  }

  if (snap.comment === null || snap.comment === '') {
    delete rowComments[snap.rowIndex];
  } else {
    rowComments[snap.rowIndex] = snap.comment;
  }
}

export function createEmptySourceSnapshot(): SourceSnapshot {
  return {
    typeKey: EMPTY_KEY, typeAbbr: EMPTY_LABEL, typeDesc: EMPTY_LABEL,
    funcKey: EMPTY_KEY, funcAbbr: EMPTY_LABEL, funcDesc: EMPTY_LABEL,
    extraKey: EMPTY_KEY, extraAbbr: EMPTY_LABEL, extraDesc: EMPTY_LABEL
  };
}

export function createEmptyDestinationSnapshot(): DestinationSnapshot {
  return {
    typeKey: EMPTY_KEY, typeAbbr: EMPTY_LABEL, typeDesc: EMPTY_LABEL,
    funcKey: EMPTY_KEY, funcAbbr: EMPTY_LABEL, funcDesc: EMPTY_LABEL,
    extraKey: EMPTY_KEY, extraAbbr: EMPTY_LABEL, extraDesc: EMPTY_LABEL
  };
}
