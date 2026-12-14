// The help line's texts for the mapping fields (plan 0003 Decisions 3, 13; plan 0004 Decisions 22,
// 43, 57). Built from describeTriplet and halfSentence; the scaling words are the editor's own
// (tools/gen-tables/scaling.json), as is one hint (an empty CALC/SKIP operand word).

import { SCALING_RULES } from './tables/generated/tables.js';
import { EMPTY_KEY } from './mapLayout.js';
import { SOURCE_BASE, DESTINATION_BASE } from './bases.js';
import { describeTriplet, operandOf, tripletOf, type Side, type FieldName, type Triplet, type Version, type FieldMeaning, type Reference } from './lookup.js';
import { halfSentence } from './sentence.js';
import { usesOf } from './uses.js';
import { manualLink, manualText } from './manualLink.js';
import { isRowInUse } from './importMapping.js';
import type { MappingDocument } from './documentModel.js';
import { hexRow, type RowName } from './rowName.js';

const FIELD_WORD: Record<FieldName, string> = { base: 'base', function: 'function', extra: 'extra' };
const SIDE_WORD: Record<Side, string> = { source: 'Source', destination: 'Destination' };

/** CALC / SKIP hold two operands in the extra (the editor's hint, not a device word). */
function isOperandWord(side: Side, t: Triplet): boolean {
  const [calc, skip] = side === 'source' ? [SOURCE_BASE.CALC, SOURCE_BASE.SKIP] : [DESTINATION_BASE.CALC, DESTINATION_BASE.SKIP];
  return (t.base === calc || t.base === skip) && t.function !== EMPTY_KEY;
}

// a version only matters for how an old I2C word reads, never for a label
const ANY_VERSION: Version = { majorVersion: 3, minorVersion: 3 };

/** How a destination scales the row result 0-FFF (guide §11), or null where the guide gives nothing. */
export function scalingOf(destination: Triplet): string | null {
  const m = describeTriplet('destination', destination, ANY_VERSION);
  const label = (f: FieldMeaning) => (f.known && !f.empty ? f.label : null);
  const base = label(m.base), fn = label(m.function), extra = label(m.extra);
  if (base === null || fn === null) return null;
  const fits = (pattern: string | undefined, text: string | null) => !pattern || (text !== null && new RegExp(pattern).test(text));
  return SCALING_RULES.find((r) => r.base === base && fits(r.fn, fn) && fits(r.x, extra))?.text ?? null;
}

/**
 * The help line of a field: "<half sentence> · <effect text> · <scaling> · <note>", each left out
 * where there is none; the effect text is the manual's where it has a short one (Decision 61). An
 * empty or unknown field, or a half without a sentence, reads "<Field> · <label> <long name>". `row` (0-69) names the chained row of a CALC.
 */
export function fieldHelp(side: Side, field: FieldName, triplet: Triplet, version: Version, row?: number): string {
  const m = describeTriplet(side, triplet, version)[field];
  const sentence = m.known && !m.empty ? halfSentence(side, triplet, version, row) : null;
  const manual = manualText(side, field, triplet, version);
  if (sentence === null) return namedField(side, field, triplet, m, manual);
  const scaling = side === 'destination' ? scalingOf(triplet) : null;
  // the sentence may be built from the long name: don't say it twice
  const effect = manual ?? (sentence.includes(m.longName) ? withoutName(m) : m.help);
  return [sentence, effect, scaling, m.note].filter(Boolean).join(' · ');
}

function namedField(side: Side, field: FieldName, triplet: Triplet, m: FieldMeaning, manual: string | null): string {
  const out: string[] = [SIDE_WORD[side] + ' ' + FIELD_WORD[field]];
  if (m.empty) {
    out.push('empty');
    if (field === 'extra' && isOperandWord(side, triplet)) out.push('pick operand A or B; changing the base clears it');
  }
  else if (!m.known) out.push(m.label + ' unknown value ' + m.value + (m.note?.includes('kept') ? '' : ', kept as read'));
  else {
    // a packed value's long name already lists its parts; some long names are the start of their help text: say each once
    const text = !manual && m.help?.startsWith(m.longName) ? m.help : m.longName;
    out.push(m.label + (text && text !== m.label ? ' ' + text : ''));
    const effect = manual ?? (m.help !== m.longName ? m.help : undefined);
    if (effect && effect !== text) out.push(effect);
  }
  if (m.note) out.push(m.note);
  return out.join(' · ');
}

/** The effect text without a start that only repeats the long name. */
function withoutName(m: { help?: string; longName: string }): string {
  const help = m.help ?? '';
  return help.startsWith(m.longName) ? help.slice(m.longName.length).replace(/^[\s.:;,)–-]+/, '') : help;
}

// ---------------------------------------------------------------- the open field picker

/** Who reads and writes a variable, or what a row does. */
function referenceHelp(ref: Reference, document: MappingDocument, rowName: RowName): string {
  if (ref.kind === 'variable') {
    const uses = usesOf(document).variables[ref.index];
    const rows = (a: number[]) => (a.length ? (a.length > 1 ? 'rows ' : 'row ') + a.map(rowName).join(', ') : 'no row');
    return 'read by ' + rows(uses.reads) + ' · written by ' + rows(uses.writes);
  }
  const row = document.rows[ref.index];
  if (!isRowInUse(row)) return 'the row is empty';
  const half = (side: Side) => {
    const h = row[side];
    return halfSentence(side, tripletOf(h), document.header, ref.index);
  };
  return [half('source'), half('destination')].filter(Boolean).join(' → ') || 'no sentence for this row';
}

/**
 * The help line for the highlighted entry of an open field picker; `triplet` is the half with the
 * entry set. A variable or row entry says who uses it or what it does. Any other entry reads
 * "<label> <long name> · <effect text> · <scaling> · <note>" (the list may cut the name, Decision 59),
 * the effect text the manual's where it has a short one (Decision 61).
 * When there is nothing after the name and XOR's manual has no place to link to (manualLink; the app
 * adds the link's ending), "no description from XOR", alone for an empty entry (no name).
 * `rowName` formats row numbers as the app does (hex by default).
 */
export function pickHelp(side: Side, field: FieldName, triplet: Triplet, version: Version, document: MappingDocument, rowName: RowName = hexRow): string {
  const m = describeTriplet(side, triplet, version)[field];
  if (m.reference) return referenceHelp(m.reference, document, rowName);
  const scaling = side === 'destination' && field !== 'base' ? scalingOf(triplet) : null;
  const name = m.longName && !m.empty ? (m.longName === m.label ? m.label : m.label + ' ' + m.longName) : null;
  const rest = [manualText(side, field, triplet, version) ?? withoutName(m), scaling, m.note].filter(Boolean).join(' · ')
    || (manualLink(side, field, triplet, version) ? '' : 'no description from XOR');
  return [name, rest].filter(Boolean).join(' · ');
}

/** The help line for an operand (code 0-255) in the CALC / SKIP editor. */
export function operandHelp(code: number, document: MappingDocument, rowName: RowName = hexRow): string {
  const o = operandOf(code);
  if (o.reference) return referenceHelp(o.reference, document, rowName);
  if (o.kind === 'constant') return 'constant ' + o.value + ' (' + o.value!.toString(16).toUpperCase().padStart(2, '0') + ')';
  return 'The threshold set in the Nerd Menu, one value for the whole mapping';
}
