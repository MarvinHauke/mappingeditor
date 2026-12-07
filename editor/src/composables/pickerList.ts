/**
 * What the field picker lists and says (plan 0004 step 2): its title, the entries a typed filter
 * leaves, the position the device shows ("3/15") and the help text of an entry. Plain TypeScript.
 */
import { EMPTY_KEY, fieldHelp, setField, type FieldName, type Side, type Triplet, type Version } from '@/core';
import { baseOptions, functionOptions, type FieldOption } from './fieldChoices';

/** The fields that have a field picker so far; the extras follow in plan 0004 steps 3-5. */
export type PickerField = Extract<FieldName, 'base' | 'function'>;

export const pickerTitle = (side: Side, field: PickerField): string => `Select ${side} ${field}`;

/** `----` first, then the device's entries (and the row's own value, when the tables lack it). */
export const pickerOptions = (side: Side, field: PickerField, triplet: Triplet, version: Version): FieldOption[] =>
  (field === 'base' ? baseOptions : functionOptions)(side, triplet, version);

const plain = (text: string): string => text.toLowerCase().replace(/\s/g, '');

/** The entries whose label or long name contains what was typed; spaces don't count (`IF<` finds `IF <`). */
export function filterOptions(options: FieldOption[], typed: string): FieldOption[] {
  const query = plain(typed);
  if (!query) return options;
  return options.filter((o) => plain(o.abbr).includes(query) || (o.key !== EMPTY_KEY && plain(o.description).includes(query)));
}

/** "3/15": the entry's place among all entries, `----` not counted and itself without a position. */
export function positionText(options: FieldOption[], entry: FieldOption | undefined): string {
  if (!entry || entry.key === EMPTY_KEY) return '';
  const entries = options.filter((o) => o.key !== EMPTY_KEY);
  return `${entries.findIndex((o) => o.key === entry.key) + 1}/${entries.length}`;
}

const CLEARS: Record<PickerField, string> = { base: 'base, function and extra', function: 'function and extra' };

/** A long name that is only the label spaced differently (`IF<=` / `IF <=`) is not shown twice, as on the help line. */
export const longNameOf = (o: FieldOption): string => (plain(o.description) === plain(o.abbr) ? '' : o.description);

/** The help line's text for the highlighted entry: the field as it would read with it. */
export function entryHelp(side: Side, field: PickerField, triplet: Triplet, version: Version, entry: FieldOption | undefined): string {
  if (!entry) return 'No entry matches · Backspace takes a letter back';
  if (entry.key === EMPTY_KEY) return `---- · clears the ${side} ${CLEARS[field]}`;
  return fieldHelp(side, field, setField(side, field, triplet, entry.key), version);
}
