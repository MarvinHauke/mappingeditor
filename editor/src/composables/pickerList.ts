/**
 * What the field picker lists and says (plan 0004 steps 2, 3 and 7): its title, the entries a typed
 * filter leaves, the folds of a long list, the position the device shows ("3/15") and the help text of an entry. Plain TypeScript.
 */
import {
  EMPTY_KEY, listFolds, manualLink, pickHelp, setField,
  type FieldName, type ListFold, type MappingDocument, type Side, type Triplet, type Version,
} from '@/core';
import { rowNumber } from '../services/rowWords';
import { baseOptions, extraOptions, functionOptions, type FieldOption } from './fieldChoices';

const OPTIONS: Record<FieldName, typeof baseOptions> = { base: baseOptions, function: functionOptions, extra: extraOptions };

export const pickerTitle = (side: Side, field: FieldName): string => `Select ${side} ${field}`;

/** `----` first, then the device's entries (and the row's own value, when the tables lack it). */
export const pickerOptions = (side: Side, field: FieldName, triplet: Triplet, version: Version): FieldOption[] =>
  OPTIONS[field](side, triplet, version);

const plain = (text: string): string => text.toLowerCase().replace(/\s/g, '');

/** The entries whose label or long name contains what was typed; spaces don't count (`IF<` finds `IF <`). */
export function filterOptions(options: FieldOption[], typed: string): FieldOption[] {
  const query = plain(typed);
  if (!query) return options;
  return options.filter((o) => plain(o.abbr).includes(query) || (o.key !== EMPTY_KEY && plain(o.description).includes(query)));
}

export type PickerRow =
  | { kind: 'fold'; fold: ListFold; open: boolean; count: number }
  | { kind: 'entry'; option: FieldOption; fold?: ListFold };

/** The ranges Appendix A gives a long list (core listFolds); none for a flat one. */
export const foldsOf = (side: Side, field: FieldName, triplet: Triplet): ListFold[] =>
  listFolds(side, field, { base: triplet.base, function: triplet.function }) ?? [];

export const foldOf = (folds: ListFold[], value: number): ListFold | undefined =>
  value === EMPTY_KEY ? undefined : folds.find((f) => value >= f.first && value <= f.last);

/**
 * The picker's lines in list order: each fold's header where its first entry stands, its entries
 * under it while it is open. Typing searches all and shows the matches unfolded (Decision 23).
 * A fold is named by its first value in `open`.
 */
export function pickerRows(options: FieldOption[], folds: ListFold[], open: ReadonlySet<number>, typed: string): PickerRow[] {
  const found = filterOptions(options, typed);
  const searching = plain(typed) !== '';
  const rows: PickerRow[] = [];
  const headed = new Set<number>();
  // A value the tables lack stays loose: it stands at the list's end, outside its range
  const of = (o: FieldOption): ListFold | undefined => (o.unknown ? undefined : foldOf(folds, o.key));
  for (const option of found) {
    const fold = of(option);
    if (!fold) {
      rows.push({ kind: 'entry', option });
      continue;
    }
    const unfolded = searching || open.has(fold.first);
    if (!headed.has(fold.first)) {
      headed.add(fold.first);
      rows.push({ kind: 'fold', fold, open: unfolded, count: found.filter((o) => of(o) === fold).length });
    }
    if (unfolded) rows.push({ kind: 'entry', option, fold });
  }
  return rows;
}

/** "3/15": the entry's place among all entries, `----` not counted and itself without a position. */
export function positionText(options: FieldOption[], entry: FieldOption | undefined): string {
  if (!entry || entry.key === EMPTY_KEY) return '';
  const entries = options.filter((o) => o.key !== EMPTY_KEY);
  return `${entries.findIndex((o) => o.key === entry.key) + 1}/${entries.length}`;
}

const CLEARS: Record<FieldName, string> = { base: 'base, function and extra', function: 'function and extra', extra: 'extra' };

/** A long name that is only the label spaced differently (`IF<=` / `IF <=`) is not shown twice, as on the help line. */
export const longNameOf = (o: FieldOption): string => (plain(o.description) === plain(o.abbr) ? '' : o.description);

/** XOR's manual for the highlighted entry; null where the manual has nothing to show. */
export function entryManual(side: Side, field: FieldName, triplet: Triplet, version: Version, entry: FieldOption | undefined): string | null {
  return entry ? manualLink(side, field, setField(side, field, triplet, entry.key), version) : null;
}

/** The help line's text for the highlighted entry: what the list can't say (core pickHelp, Decision 22). */
export function entryHelp(side: Side, field: FieldName, triplet: Triplet, version: Version, document: MappingDocument, entry: FieldOption | undefined): string {
  if (!entry) return 'No entry matches · Backspace takes a letter back';
  if (entry.key === EMPTY_KEY) return `---- · clears the ${side} ${CLEARS[field]}`;
  return pickHelp(side, field, setField(side, field, triplet, entry.key), version, document, rowNumber);
}
