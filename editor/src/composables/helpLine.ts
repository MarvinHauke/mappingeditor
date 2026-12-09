/**
 * What the help line says: the idle line (a mapping field speaks through the core's fieldHelp). Plain TypeScript (plan 0003).
 */
import { isRowInUse, type DocumentUses, type MappingDocument, type Uses } from '@/core';
import { rowNumber } from '../services/rowWords';
import { hex3 } from './variableEntry';

/** "name · v3.03 · 12 of 70 rows · 4 variables in use" (Decision 7). */
export function idleLine(document: MappingDocument, uses: DocumentUses): string {
  const { fileName, majorVersion, minorVersion } = document.header;
  const rowsInUse = document.rows.filter(isRowInUse).length;
  // In use: read or written by a row (the core's usesOf) or a start value other than 0
  const used = document.variables.filter((variable, i) => variable.value !== 0 || uses.variables[i].reads.length > 0 || uses.variables[i].writes.length > 0).length;
  const name = fileName.trim() || 'unnamed';
  return `${name} · v${majorVersion}.${String(minorVersion).padStart(2, '0')} · ${rowsInUse} of ${document.rows.length} rows · ${used} variable${used === 1 ? '' : 's'} in use`;
}

/** "row 24" / "rows 21, 22, 27": row numbers as the setting says, hex by default (Decisions 10, 16). */
function rowList(rows: number[]): string {
  return `row${rows.length === 1 ? '' : 's'} ${rows.map(rowNumber).join(', ')}`;
}

/** "read by rows 21, 22 · written by row 18"; a part with no rows is left out. `self`: a row's own write is not told. */
export function usesText(uses: Uses, self?: number): string {
  const writes = uses.writes.filter((n) => n !== self);
  return [
    uses.reads.length > 0 ? `read by ${rowList(uses.reads)}` : '',
    writes.length > 0 ? `written by ${rowList(writes)}` : '',
  ].filter(Boolean).join(' · ');
}

/** "Variable F · start value 967 (3C7) · read by rows 21, 22 · written by row 18" (Decision 10); `shown`: what the panel shows for a written variable. */
export function variableHelp(index: number, value: number, uses: Uses, shown?: string): string {
  const hex = hex3(value);
  // A variable a row writes shows what the rows write, not its start value: both are named
  return [
    `Variable ${String.fromCharCode(65 + index)}`,
    shown === undefined ? '' : `shows ${shown}, what a row writes`,
    `start value ${value} (${hex})`,
    usesText(uses),
  ].filter(Boolean).join(' · ');
}
