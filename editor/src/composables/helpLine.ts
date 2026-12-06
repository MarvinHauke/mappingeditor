/**
 * What the help line says: the idle line (a mapping field speaks through the core's fieldHelp). Plain TypeScript (plan 0003).
 */
import {
  isRowInUse, referencesOf, type MappingDocument,
} from '@/core';

/** "name · v3.03 · 12 of 70 rows · 4 variables in use" (Decision 7). */
export function idleLine(document: MappingDocument): string {
  const { fileName, majorVersion, minorVersion } = document.header;
  const rowsInUse = document.rows.filter(isRowInUse).length;
  // In use: read or written by a row (for now referencesOf; plan 0003 step 6 brings usesOf) or a start value other than 0
  const used = new Set<number>();
  for (const row of document.rows) referencesOf(row).variables.forEach((n) => used.add(n));
  document.variables.forEach((variable, index) => { if (variable.value !== 0) used.add(index); });
  const name = fileName.trim() || 'unnamed';
  return `${name} · v${majorVersion}.${String(minorVersion).padStart(2, '0')} · ${rowsInUse} of ${document.rows.length} rows · ${used.size} variable${used.size === 1 ? '' : 's'} in use`;
}

