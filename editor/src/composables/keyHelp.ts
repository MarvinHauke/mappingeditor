/**
 * The `?` key help (plan 0004 Decisions 31, 47): what it lists, read from the key table, and whether it
 * is open.
 */
import { ref } from 'vue';
import { KEY_TABLE, type KeyArea } from './keyTable';

export const keyHelpOpen = ref(false);

const TITLES: Record<KeyArea, string> = {
  moving: 'Moving',
  editing: 'Editing a field',
  stepping: 'Changing a value',
  picker: 'Field picker and editors',
  mark: 'Mark mode',
  rows: 'Mark and selected rows',
  undo: 'Undo',
  slots: 'Slots',
  help: 'Help',
};

export interface KeyHelpSection {
  title: string;
  lines: { chips: string[]; what: string }[];
}

/** One line per action of an area, all its keys together; Vim keys only with the setting on. */
export function keyHelpSections(vim: boolean): KeyHelpSection[] {
  const sections = (Object.keys(TITLES) as KeyArea[]).map((area) => {
    const lines = new Map<string, { chips: string[]; what: string }>();
    for (const binding of KEY_TABLE) {
      if (binding.area !== area || (binding.vim && !vim)) continue;
      const line = lines.get(binding.action);
      if (line) line.chips.push(...binding.chips);
      else lines.set(binding.action, { chips: [...binding.chips], what: binding.what });
    }
    return { title: TITLES[area], lines: [...lines.values()] };
  });
  return sections.filter((s) => s.lines.length);
}
