import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readMap, toHtml, toMarkdown, type Annotations } from './index';

const EXAMPLES = fileURLToPath(new URL('../../../examples/', import.meta.url));
const bounce = () => readMap(new Uint8Array(readFileSync(EXAMPLES + 'bounce/BOUNCE1.map'))).document;
const none: Annotations = { rowComments: {}, rowColors: {}, globalComment: '' };

describe('toMarkdown: BOUNCE1', () => {
  const annotations: Annotations = { rowComments: { 0: 'first row', 5: '  five ' }, rowColors: {}, globalComment: ' Global note \n' };
  const md = toMarkdown(bounce(), annotations);
  const lines = md.split('\n');

  it('starts with the header table', () => {
    expect(lines.slice(0, 10)).toEqual([
      '# NerdSeq Mapping File', '', '## Header', '',
      '| Property | Value |', '| --- | --- |',
      '| Header Text | NerdSEQ Mapping |', '| Major Version | 2 |', '| Minor Version | 0 |',
      '| FileName | BOUNCE1 |',
    ]);
  });
  it('has the global comment as "## Description", trimmed', () => {
    expect(md).toContain('## Description\n\nGlobal note\n\n## Rows');
  });
  it('has 70 rows with the labels and the row comments, trimmed', () => {
    expect(lines.filter((l) => /^\| \d+ \|/.test(l))).toHaveLength(70);
    expect(md).toContain('| 0 | Skip rows on a condition | Skip 01 rows while = | Operand A: constant 0, Operand B: constant 0 | ---- | ---- | ---- | first row |');
    expect(md).toContain('| 5 | A variable or a row value | Variable B | Set Variable/Row to 0/000 | ---- | ---- | ---- | five |');
    expect(md).toContain('| 9 | Skip rows on a condition | Skip 04 rows while < | Operand A: variable E, Operand B: variable A | ---- | ---- | ---- | ---- |');
  });
  it('ends with the 16 variables', () => {
    expect(md).toContain('## Variables\n\n| Name | Value |\n| --- | --- |\n| Variable A | ');
    expect(lines.filter((l) => /^\| Variable [A-P] \| \d+ \|$/.test(l))).toHaveLength(16);
  });
  it('has no Description without a global comment, and row numbers in hex with abbreviations', () => {
    const short = toMarkdown(bounce(), none, true);
    expect(short).not.toContain('## Description');
    expect(short).toContain('| 0A | ');
  });
});

describe('toHtml: BOUNCE1', () => {
  const html = toHtml(bounce());

  it('has the header fields', () => {
    expect(html).toContain('<tr><td>FileName: </td><td>BOUNCE1</td></tr>');
    expect(html).toContain('<tr><td>Major Version: </td><td>2</td></tr>');
  });
  it('has 70 rows of six cells, each with a closed title attribute', () => {
    const cells = html.match(/<td title="[^"<>]*">/g) ?? [];
    expect(cells).toHaveLength(70 * 6);
    expect(html).not.toMatch(/title="[^"]*>[^"]*"/);
  });
  it('escapes the text of a cell', () => {
    expect(html).toContain('>Skip 04 rows while &lt;</td>');
    expect(html).toContain('>Skip 02 rows while &gt;</td>');
  });
  it('has the 16 variables', () => {
    expect(html.match(/<tr><td>Variable [A-P]: <\/td><td>\d+<\/td><\/tr>/g)).toHaveLength(16);
  });
});

describe('text exports say base, as XOR does (plan 0002, Decision 14)', () => {
  it('Markdown: Source Base / Destination Base', () => {
    expect(toMarkdown(bounce(), none)).toContain('| Index | Source Base | Source Function | Source Extra | Destination Base | Destination Function | Destination Extra | Row Comment |');
  });
  it('HTML: Source Base / Destination Base', () => {
    const html = toHtml(bounce(), false);
    expect(html).toContain('<th>Source Base </th>');
    expect(html).toContain('<th>Destination Base </th>');
    expect(html).not.toMatch(/Type </);
  });
});
