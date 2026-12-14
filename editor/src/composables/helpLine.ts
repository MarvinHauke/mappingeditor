/**
 * What the help line says: the idle line (a mapping field speaks through the core's fieldHelp). Plain TypeScript (plan 0003).
 */
import { isRowInUse, type DocumentUses, type MappingDocument, type Uses } from '@/core';
import { rowNumber } from '../services/rowWords';

/** What a help line with a manual link ends in (plan 0004 Decision 60). */
export const withManual = (text: string, url: string | null): string => (url ? `${text} · F1: XOR manual ↗` : text);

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

/** "Variable F · start value 967 · read by rows 21, 22 · written by row 18 while running" (plan 0008 Decisions 10, 15). */
export function variableHelp(index: number, value: number, uses: Uses): string {
  return [
    `Variable ${String.fromCharCode(65 + index)}`,
    `start value ${value}`,
    usesText(uses) + (uses.writes.length > 0 ? ' while running' : ''),
  ].filter(Boolean).join(' · ');
}
