import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { AREAS } from './areas';

// Plan 0016 Decision 16: the documentation draws the areas from this data. What can still drift apart
// is what it holds itself: a place in the screenshot for each area, and the page using the data.
const docs = new URL('../../../documentation/', import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, docs), 'utf8');

describe('the areas', () => {
  it('are the five of the GLOSSARY, each with a title and a text', () => {
    expect(AREAS.map((area) => area.id)).toEqual(['header', 'left', 'table', 'right', 'helpline']);
    for (const area of AREAS) {
      expect(area.title).not.toBe('');
      expect(area.text).not.toBe('');
    }
  });

  it('each have a place in the screenshot of "The editor at a glance", and no other', () => {
    // Reads the component's text: a reformatted PLACES table fails here and wants this pattern updated
    const component = read('.vitepress/theme/AreasOverview.vue');
    const places = component.slice(component.indexOf('const PLACES = {'), component.indexOf('const across'));
    expect([...places.matchAll(/^  (\w+): \{ box:/gm)].map((match) => match[1])).toEqual(AREAS.map((area) => area.id));
  });

  it('are what that page draws', () => {
    expect(read('editor-at-a-glance.md')).toContain('<AreasOverview />');
    const component = read('.vitepress/theme/AreasOverview.vue');
    expect(component).toContain("import { AREAS } from '../../../editor/src/composables/areas'");
    expect(component).toContain('{{ area.title }}');
    expect(component).toContain('{{ area.text }}');
    expect(existsSync(new URL('images/editor-overview.jpg', docs))).toBe(true);
  });
});
