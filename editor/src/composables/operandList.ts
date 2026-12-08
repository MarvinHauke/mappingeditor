/**
 * What a column of the operand editor lists (plan 0004 step 5, Decision 21): the categories, folded
 * but for the one opened, and with something typed every matching operand under its category. Plain
 * TypeScript over the core's operandGroups.
 */
import { operandGroups, operandOf, type OperandGroup } from '@/core';

export type OperandRow =
  | { kind: 'group'; group: OperandGroup; name: string; open: boolean; count: number }
  | { kind: 'entry'; group: OperandGroup; code: number; label: string; longName: string; inverted: boolean };

const GROUPS = operandGroups();

const plain = (text: string): string => text.toLowerCase().replace(/\s/g, '');

export function operandRows(open: ReadonlySet<OperandGroup>, typed: string): OperandRow[] {
  const query = plain(typed);
  return GROUPS.flatMap(({ group, name, entries }) => {
    const found = query ? entries.filter((e) => plain(e.label).includes(query) || plain(e.longName).includes(query)) : entries;
    if (!found.length) return [];
    const unfolded = !!query || open.has(group);
    const header: OperandRow = { kind: 'group', group, name, open: unfolded, count: found.length };
    const rows = unfolded ? found.map((e): OperandRow => ({
      kind: 'entry', group, code: e.value, label: e.label, longName: e.longName, inverted: operandOf(e.value).inverted ?? false,
    })) : [];
    return [header, ...rows];
  });
}
