// The help line's text for one mapping field, in the device's words only (plan 0003, Decisions 3, 13).
// Built from describeTriplet; the only text written here is the joining words.

import { describeTriplet, type Side, type FieldName, type Triplet, type Version } from './lookup.js';

const FIELD_WORD: Record<FieldName, string> = { base: 'base', function: 'function', extra: 'extra' };
const SIDE_WORD: Record<Side, string> = { source: 'Source', destination: 'Destination' };

/**
 * "<Field> · <label> <long name> · <effect text>", a packed value lists its parts, an empty field
 * says "empty", an unknown value says it is kept as read, a field note comes last.
 */
export function fieldHelp(side: Side, field: FieldName, triplet: Triplet, version: Version): string {
  const m = describeTriplet(side, triplet, version)[field];
  const title = SIDE_WORD[side] + ' ' + FIELD_WORD[field];
  const out: string[] = [title];
  if (m.empty) out.push('empty');
  else if (!m.known) out.push(m.label + ' unknown value ' + m.value + (m.note?.includes('kept') ? '' : ', kept as read'));
  else {
    // a packed value's long name already lists its parts; some long names are the start of their help text: say each once
    const text = m.help?.startsWith(m.longName) ? m.help : m.longName;
    out.push(m.label + (text && text !== m.label ? ' ' + text : ''));
    if (m.help && text !== m.help && m.help !== m.longName) out.push(m.help);
  }
  if (m.note) out.push(m.note);
  return out.join(' · ');
}
