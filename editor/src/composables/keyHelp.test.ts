import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { keyHelpSections } from './keyHelp';
import { KEY_TABLE } from './keyTable';

// The `?` key help and the documentation's key page (plan 0016 step 4) list from the same sections.
const docs = new URL('../../../documentation/', import.meta.url);

describe('key help sections', () => {
  const all = keyHelpSections(true).flatMap((section) => section.lines);

  it('name every key of the key table', () => {
    const chips = all.flatMap((line) => line.chips);
    for (const binding of KEY_TABLE) for (const chip of binding.chips) expect(chips).toContain(chip);
    expect(chips.length).toBe(KEY_TABLE.reduce((sum, binding) => sum + binding.chips.length, 0));
  });

  it('mark the Vim keys, and leave them out with the setting off', () => {
    const vim = KEY_TABLE.filter((binding) => binding.vim).flatMap((binding) => binding.chips);
    expect(all.flatMap((line) => line.vimChips).sort()).toEqual(vim.sort());
    expect(keyHelpSections(false).flatMap((section) => section.lines).flatMap((line) => line.vimChips)).toEqual([]);
  });

  it('are what the key page of the documentation draws', () => {
    const component = readFileSync(new URL('.vitepress/theme/KeyList.vue', docs), 'utf8');
    expect(component).toContain('keyHelpSections(true)');
    expect(readFileSync(new URL('keys.md', docs), 'utf8')).toContain('<KeyList />');
  });
});
