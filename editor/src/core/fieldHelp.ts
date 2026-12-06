// The help line's text for one mapping field, in the device's words only (plan 0003, Decisions 3, 13).
// Built from describeTriplet; the text written here is the joining words and one editor hint (an empty
// CALC/SKIP operand word, step 9; the architect's ruling under Decision 3).

import { EMPTY_KEY } from './mapLayout.js';
import { SOURCE_BASE, DESTINATION_BASE } from './bases.js';
import { describeTriplet, type Side, type FieldName, type Triplet, type Version } from './lookup.js';

const FIELD_WORD: Record<FieldName, string> = { base: 'base', function: 'function', extra: 'extra' };
const SIDE_WORD: Record<Side, string> = { source: 'Source', destination: 'Destination' };

/** CALC / SKIP hold two operands in the extra (the editor's hint, not a device word). */
function isOperandWord(side: Side, t: Triplet): boolean {
  const [calc, skip] = side === 'source' ? [SOURCE_BASE.CALC, SOURCE_BASE.SKIP] : [DESTINATION_BASE.CALC, DESTINATION_BASE.SKIP];
  return (t.base === calc || t.base === skip) && t.function !== EMPTY_KEY;
}

/**
 * "<Field> · <label> <long name> · <effect text>", a packed value lists its parts, an empty field
 * says "empty", an unknown value says it is kept as read, a field note comes last.
 */
export function fieldHelp(side: Side, field: FieldName, triplet: Triplet, version: Version): string {
  const m = describeTriplet(side, triplet, version)[field];
  const title = SIDE_WORD[side] + ' ' + FIELD_WORD[field];
  const out: string[] = [title];
  if (m.empty) {
    out.push('empty');
    if (field === 'extra' && isOperandWord(side, triplet)) out.push('pick operand A or B; changing the function or base clears it');
  }
  else if (!m.known) out.push(m.label + ' unknown value ' + m.value + (m.note?.includes('kept') ? '' : ', kept as read'));
  else {
    // a packed value's long name already lists its parts; some long names are the start of their help text: say each once
    // a long name that is the label with other spacing ("IF<>" / "IF <>") is not said twice
    const sameAsLabel = m.longName.replace(/ /g, '') === m.label.replace(/ /g, '');
    const text = m.help?.startsWith(m.longName) ? m.help : sameAsLabel ? m.label : m.longName;
    out.push(m.label + (text && text !== m.label ? ' ' + text : ''));
    if (m.help && text !== m.help && m.help !== m.longName) out.push(m.help);
  }
  if (m.note) out.push(m.note);
  return out.join(' · ');
}
