// Which rows listen to a MIDI message (plan 0006 step 2, Decision 4).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { readMap, writeMap, listeningRows, packExtra, MappingDocument, SOURCE_BASE as S, EMPTY_KEY as E, type LearnMessage } from './index';

/** A mapping whose rows have these source halves [base, function, extra]. */
function mapping(sources: Record<number, [number, number, number]>) {
  const bytes = writeMap(new MappingDocument());
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  for (const [row, words] of Object.entries(sources)) words.forEach((w, i) => view.setUint16(70 + Number(row) * 20 + i * 2, w, true));
  return readMap(bytes).document;
}
const cc = (channel: number, n: number, value = 1): LearnMessage => ({ type: 'cc', channel, cc: n, value });
const note = (channel: number, n: number, type = 'note'): LearnMessage => ({ type, channel, note: n });

describe('EDTEST.MAP', () => {
  const { document } = readMap(new Uint8Array(readFileSync(new URL('../../../examples/device-tests/EDTEST.MAP', import.meta.url))));
  it('finds the MCC rows by controller: level row 05 and event row 04', () => {
    expect(listeningRows(document, cc(0, 21))).toEqual([5]);
    expect(listeningRows(document, cc(0, 0x14))).toEqual([4]);
  });
  it('matches the channel', () => {
    expect(listeningRows(document, cc(1, 21))).toEqual([]);
  });
  it('finds the NRPN row on channel 16', () => {
    expect(listeningRows(document, { type: 'nrpn', channel: 15, nrpn: 1234 })).toEqual([10]);
    expect(listeningRows(document, { type: 'nrpn', channel: 15, nrpn: 1235 })).toEqual([]);
  });
  it('finds the MIDI rows: C-3N a note, GATE any note', () => {
    expect(listeningRows(document, note(15, 36))).toEqual([13, 14]);
    expect(listeningRows(document, note(15, 40))).toEqual([14]);
  });
});

describe('MCC', () => {
  it('reads a level row by controller, on any port, rows in order', () => {
    const doc = mapping({ 9: [S.MCC, 33, 7], 3: [S.MCC, 1, 7], 5: [S.MCC, 2, 7], 6: [S.MCC, 17, 8] });
    expect(listeningRows(doc, cc(1, 7))).toEqual([3, 9]);
  });
  it('reads an event row by controller whatever the value', () => {
    const doc = mapping({ 0: [S.MCC, 0, packExtra('mccEvent', [1, 20, 5])] });
    expect(listeningRows(doc, cc(0, 20, 5))).toEqual([0]);
    expect(listeningRows(doc, cc(0, 20, 99))).toEqual([0]);
    expect(listeningRows(doc, cc(0, 21, 5))).toEqual([]);
  });
  it('reads an empty extra as controller 0, ignores an unknown extra', () => {
    const doc = mapping({ 0: [S.MCC, 0, E], 1: [S.MCC, 0, 300] });
    expect(listeningRows(doc, cc(0, 0))).toEqual([0]);
    expect(listeningRows(doc, cc(0, 1))).toEqual([]);
  });
  it('ignores other message types', () => {
    expect(listeningRows(mapping({ 0: [S.MCC, 0, 7] }), note(0, 7))).toEqual([]);
  });
});

describe('MIDI source', () => {
  const doc = mapping({
    0: [S.MIDI, 0, 0], 1: [S.MIDI, 16, 3], 2: [S.MIDI, 0, 4], 3: [S.MIDI, 0, 5],
    4: [S.MIDI, 0, 6 + 60], 5: [S.MIDI, 0, 126 + 60], 6: [S.MIDI, 0, 246 + 60], 7: [S.MIDI, 0, E], 8: [S.MIDI, 48, 0], 9: [S.MIDI, 0, 366],
  });
  it('any-note extras read every note on their channel', () => {
    expect(listeningRows(doc, note(0, 1))).toEqual([0]);
  });
  it('a selected note reads that note, on/off and velocity both a note message', () => {
    expect(listeningRows(doc, note(0, 60))).toEqual([0, 4, 5]);
    expect(listeningRows(doc, note(0, 61))).toEqual([0]);
  });
  it('selected note aftertouch reads polyaftertouch of that note', () => {
    expect(listeningRows(doc, note(0, 60, 'polyaftertouch'))).toEqual([6]);
  });
  it('pressure, pitch bend and program change by channel', () => {
    expect(listeningRows(doc, { type: 'aftertouch', channel: 1, value: 9 })).toEqual([]);
    expect(listeningRows(doc, { type: 'aftertouch', channel: 0, value: 9 })).toEqual([1]); // row 1 is USB host channel 1
    expect(listeningRows(doc, { type: 'pitchbend', channel: 0, value: 9 })).toEqual([2]);
    expect(listeningRows(doc, { type: 'program', channel: 0, value: 9 })).toEqual([3]);
  });
  it('empty, Learn and out-of-range extras listen to nothing', () => {
    for (const ch of [0, 1, 2]) for (const n of [0, 60, 127]) expect(listeningRows(doc, note(ch, n)).filter((r) => r >= 7)).toEqual([]);
  });
});

describe('other halves', () => {
  it('an empty mapping listens to nothing; bases that do not read MIDI are skipped', () => {
    expect(listeningRows(new MappingDocument(), cc(0, 0))).toEqual([]);
    expect(listeningRows(mapping({ 0: [S.CV, 0, 7], 1: [S.I2C, 0, 7] }), cc(0, 7))).toEqual([]);
  });
  it('NRPN needs a message with that number', () => {
    expect(listeningRows(mapping({ 0: [S.NRPN, 2, 5] }), { type: 'nrpn', channel: 2, nrpn: 5 })).toEqual([0]);
    expect(listeningRows(mapping({ 0: [S.NRPN, 2, 5] }), cc(2, 5))).toEqual([]);
  });
});
