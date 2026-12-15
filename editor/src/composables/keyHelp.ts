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
  rows: 'Marked rows',
  undo: 'Undo',
  slots: 'Slots',
  help: 'Help',
};

export interface KeyHelpSection {
  title: string;
  /** `vimChips`: those of the chips that work only with Vim keys on. */
  lines: { chips: string[]; what: string; vimChips: string[] }[];
}

/** One line per action of an area, all its keys together; Vim keys only with the setting on. */
export function keyHelpSections(vim: boolean): KeyHelpSection[] {
  const sections = (Object.keys(TITLES) as KeyArea[]).map((area) => {
    const lines = new Map<string, KeyHelpSection['lines'][number]>();
    for (const binding of KEY_TABLE) {
      if (binding.area !== area || (binding.vim && !vim)) continue;
      const line = lines.get(binding.action);
      const vimChips = binding.vim ? binding.chips : [];
      if (line) {
        line.chips.push(...binding.chips);
        line.vimChips.push(...vimChips);
      } else {
        lines.set(binding.action, { chips: [...binding.chips], what: binding.what, vimChips: [...vimChips] });
      }
    }
    return { title: TITLES[area], lines: [...lines.values()] };
  });
  return sections.filter((s) => s.lines.length);
}
