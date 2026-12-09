// examples/device-tests/EDTEST.MAP, the device check file: every row draws as EDTEST.md lists it.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { readMap, writeMap, cellText, tripletOf, type Side } from './index';

const bytes = new Uint8Array(readFileSync(new URL('../../../examples/device-tests/EDTEST.MAP', import.meta.url)));
const { document, warnings } = readMap(bytes);

const draw = (row: number, side: Side) =>
  (['base', 'function', 'extra'] as const).map((field) => cellText(side, field, tripletOf(document.rows[row][side]), document.header).text);

const NONE = ['----', '----', '----'];
// Source and destination cells of rows 00-0E. EDTEST.md's table leaves the '|' out in rows 01-03 and
// writes it in rows 06-07; these follow its "Divider (answered by the photos)" line instead.
const ROWS: [source: string[], destination: string[]][] = [
  [['CALC', 'ADD', 'VA|64'], ['SETV', 'V  B', 'SRC']],
  [['CALC', 'IF >', '00|TH'], NONE],
  [['CALC', 'INC', 'VC|=0'], NONE],
  [['SKIP', '02<=', '01|=1'], NONE],
  [['MCC', 'TC 1', '14|7F'], ['SETV', 'V  C', 'INC^']],
  [['MCC', 'TC 1', '# 21'], ['SETV', 'V  D', 'SRC']],
  [NONE, ['I2C', 'A CV', '3101']],
  [NONE, ['I2C', 'AESC', '4105']],
  [NONE, ['DUAL', 'NSA1', 'PSET']],
  [NONE, ['MCON', 'TC16', 'N300']],
  [['NRPN', 'TC16', '1234'], NONE],
  [['CV', 'IN 1', 'VAL'], ['CALC', 'CLMP', '=0|VA']],
  [['VAR', 'RW0B', 'SRC'], NONE],
  [['MIDI', 'TC16', 'C-3N'], NONE],
  [['MIDI', 'TC16', 'GATE'], NONE],
];

describe('EDTEST.MAP', () => {
  it('reads without warnings, named EDTEST, with variable A = 5', () => {
    expect(warnings).toEqual([]);
    expect(document.header.fileName).toBe('EDTEST');
    expect(document.variables.map((v) => v.value)).toEqual([5, ...Array(15).fill(0)]);
  });
  it.each(ROWS.map((cells, row) => [row.toString(16).toUpperCase().padStart(2, '0'), row, ...cells] as const))(
    'row %s draws as listed', (_, row, source, destination) => {
      expect([draw(row, 'source'), draw(row, 'destination')]).toEqual([source, destination]);
    });
  it('rows 0F-45 are empty', () => {
    for (let row = ROWS.length; row < 70; row++) expect([draw(row, 'source'), draw(row, 'destination')]).toEqual([NONE, NONE]);
  });
  it('writes the same 1502 bytes back', () => {
    expect(bytes).toHaveLength(1502);
    expect(writeMap(document)).toEqual(bytes);
  });
});
