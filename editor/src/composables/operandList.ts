/**
 * What a column of the operand editor lists (plan 0004 step 5, Decision 21): the categories, folded
 * but for the one opened, and with something typed every matching operand under its category. Plain
 * TypeScript over the core's operandGroups.
 */
import { operandGroups, operandOf, type OperandGroup } from '@/core';
import { rowNumber } from '../services/rowWords';

export type OperandRow =
  | { kind: 'group'; group: OperandGroup; name: string; open: boolean; count: number }
  | { kind: 'entry'; group: OperandGroup; code: number; label: string; longName: string; inverted: boolean };

const GROUPS = operandGroups();

const plain = (text: string): string => text.toLowerCase().replace(/\s/g, '');

/** An operand's long name; a row's number follows Row Index Format, its code stays the device's hex. */
export function operandLongName(code: number): string {
  const o = operandOf(code);
  return o.kind === 'row' ? `row ${rowNumber(o.value!)}` : o.longName;
}

export function operandRows(open: ReadonlySet<OperandGroup>, typed: string): OperandRow[] {
  const query = plain(typed);
  return GROUPS.flatMap(({ group, name, entries }) => {
    const found = entries.filter((e) => !query || plain(e.label).includes(query) || plain(operandLongName(e.value)).includes(query));
    if (!found.length) return [];
    const unfolded = !!query || open.has(group);
    const header: OperandRow = { kind: 'group', group, name, open: unfolded, count: found.length };
    const rows = unfolded ? found.map((e): OperandRow => ({
      kind: 'entry', group, code: e.value, label: e.label, longName: operandLongName(e.value), inverted: operandOf(e.value).inverted ?? false,
    })) : [];
    return [header, ...rows];
  });
}
