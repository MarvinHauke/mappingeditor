import { describe, expect, it } from 'vitest';
import {
  MAX_LINES, applyMessage, lineMessage, inputChoices, lineHelp, lineParts, parseSelectedInput, statusText, visibleLines, latestLine, followHelp,
  type MonitorInput, type MonitorMessage,
} from './monitorLines';

const kb: MonitorInput = { id: 'a', name: 'Keyboard' };
const pad: MonitorInput = { id: 'b', name: 'Pad' };
const cc = (number: number, value: number, channel = 0): MonitorMessage => ({ type: 'cc', channel, cc: number, value });

describe('monitor lines', () => {
  it('a new value changes the line in place, with its time and a hit', () => {
    let lines = applyMessage([], cc(74, 10), kb, 100);
    lines = applyMessage(lines, cc(74, 64), kb, 250);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ number: 74, value: 64, time: 250, hits: 2 });
  });
  it('keeps the order of first arrival', () => {
    let lines = applyMessage([], cc(1, 1), kb, 1);
    lines = applyMessage(lines, cc(2, 1), kb, 2);
    lines = applyMessage(lines, cc(1, 5), kb, 3);
    expect(lines.map((l) => l.number)).toEqual([1, 2]);
  });
  it('is one line per input, channel, type and number', () => {
    let lines = applyMessage([], cc(1, 1), kb, 1);
    lines = applyMessage(lines, cc(1, 1), pad, 2);
    lines = applyMessage(lines, cc(1, 1, 3), kb, 3);
    lines = applyMessage(lines, { type: 'note', channel: 0, note: 1, velocity: 9 }, kb, 4);
    expect(lines).toHaveLength(4);
  });
  it('shows an NRPN as one line with its value, and bend and aftertouch by channel', () => {
    let lines = applyMessage([], { type: 'nrpn', channel: 1, nrpn: 300, nrpnValue: 2000 }, kb, 1);
    lines = applyMessage(lines, { type: 'nrpn', channel: 1, nrpn: 300, nrpnValue: 2100 }, kb, 2);
    lines = applyMessage(lines, { type: 'pitchbend', channel: 1, value: 8192 }, kb, 3);
    lines = applyMessage(lines, { type: 'pitchbend', channel: 1, value: 8000 }, kb, 4);
    expect(lines.map((l) => lineParts(l))).toEqual([
      { channel: 'Ch 2', what: 'NRPN 300', value: '2100' },
      { channel: 'Ch 2', what: 'Bend', value: '8000' },
    ]);
  });
  it('names a note and says a line in the help line', () => {
    const [line] = applyMessage([], { type: 'note', channel: 0, note: 60, velocity: 100 }, kb, 1);
    expect(lineParts(line).what).toBe('Note 60 C-5');
    expect(lineHelp(line)).toBe('Keyboard · Ch 1 · Note 60 C-5 = 100 · no row reads it');
    // Above 119 the device has no name: the number alone
    const [high] = applyMessage([], { type: 'note', channel: 0, note: 125, velocity: 1 }, kb, 1);
    expect(lineParts(high).what).toBe('Note 125');
  });
  it('drops the oldest line beyond the limit', () => {
    let lines: ReturnType<typeof applyMessage> = [];
    for (let i = 0; i < MAX_LINES + 5; i++) lines = applyMessage(lines, { type: 'note', channel: 0, note: i % 128, velocity: 1 }, { id: String(Math.floor(i / 128)), name: 'x' }, i);
    expect(lines).toHaveLength(MAX_LINES);
    expect(lines[lines.length - 1].time).toBe(MAX_LINES + 4);
  });
  it('shows the lines of the chosen input and of the types switched on', () => {
    let lines = applyMessage([], cc(1, 1), kb, 1);
    lines = applyMessage(lines, cc(1, 1), pad, 2);
    lines = applyMessage(lines, { type: 'note', channel: 0, note: 1, velocity: 1 }, pad, 3);
    expect(visibleLines(lines, null, new Set(['cc', 'note']))).toHaveLength(3);
    expect(visibleLines(lines, 'b', new Set(['cc', 'note']))).toHaveLength(2);
    expect(visibleLines(lines, 'b', new Set(['cc']))).toHaveLength(1);
  });
});

describe('the input drop-down', () => {
  it('lists all inputs and each input, and keeps an unplugged choice as not connected', () => {
    expect(inputChoices([kb, pad], null).map((c) => c.label)).toEqual(['All inputs', 'Keyboard', 'Pad']);
    expect(inputChoices([pad], kb)).toEqual([
      { value: '', label: 'All inputs' }, { value: 'b', label: 'Pad' }, { value: 'a', label: 'Keyboard (not connected)' },
    ]);
    expect(inputChoices([kb], kb)).toHaveLength(2);
  });
  it('reads the kept choice, and falls back to all inputs for anything else', () => {
    expect(parseSelectedInput('{"id":"a","name":"Keyboard"}')).toEqual(kb);
    expect(parseSelectedInput(null)).toBeNull();
    expect(parseSelectedInput('{oops')).toBeNull();
    expect(parseSelectedInput('{"id":3}')).toBeNull();
  });
});

describe('the status line', () => {
  it('says which input, whether it listens and how many lines', () => {
    expect(statusText(null, [kb, pad], true, 3)).toBe('All inputs · listening · 3 lines');
    expect(statusText(kb, [pad], true, 1)).toBe('Keyboard (not connected) · not listening · 1 line');
    expect(statusText(null, [], true, 0)).toBe('All inputs · not listening · 0 lines');
    expect(statusText(pad, [pad], false, 2)).toBe('Pad · not listening · 2 lines');
  });
});

describe('the message of a line', () => {
  it('carries the number under the field the core reads', () => {
    const [note] = applyMessage([], { type: 'note', channel: 3, note: 36, velocity: 1 }, kb, 1);
    const [nrpn] = applyMessage([], { type: 'nrpn', channel: 0, nrpn: 300, nrpnValue: 5 }, kb, 1);
    const [bend] = applyMessage([], { type: 'pitchbend', channel: 2, value: 1 }, kb, 1);
    expect(lineMessage(note)).toEqual({ type: 'note', channel: 3, note: 36 });
    expect(lineMessage(nrpn)).toEqual({ type: 'nrpn', channel: 0, nrpn: 300 });
    expect(lineMessage(bend)).toEqual({ type: 'pitchbend', channel: 2 });
  });
  it('says the rows that read it in the help line', () => {
    const [line] = applyMessage([], cc(74, 5), kb, 1);
    expect(lineHelp(line, ['0D', '0E'])).toBe('Keyboard · Ch 1 · CC 74 = 5 · read by rows 0D, 0E');
    expect(lineHelp(line)).toBe('Keyboard · Ch 1 · CC 74 = 5 · no row reads it');
  });
});

describe('poly aftertouch and program change', () => {
  it('is one line per note for poly aftertouch, one per channel for program change', () => {
    let lines = applyMessage([], { type: 'polyaftertouch', channel: 0, note: 60, value: 30 }, kb, 1);
    lines = applyMessage(lines, { type: 'polyaftertouch', channel: 0, note: 61, value: 40 }, kb, 2);
    lines = applyMessage(lines, { type: 'polyaftertouch', channel: 0, note: 60, value: 50 }, kb, 3);
    lines = applyMessage(lines, { type: 'program', channel: 0, value: 7 }, kb, 4);
    expect(lines.map((l) => [l.type, l.number, l.value])).toEqual([['polyaftertouch', 60, 50], ['polyaftertouch', 61, 40], ['program', null, 7]]);
    expect(lineParts(lines[0])).toEqual({ channel: 'Ch 1', what: 'Poly 60 C-5', value: '50' });
    expect(lineParts(lines[2])).toEqual({ channel: 'Ch 1', what: 'Program', value: '7' });
    expect(lineMessage(lines[0])).toEqual({ type: 'polyaftertouch', channel: 0, note: 60 });
    expect(lineMessage(lines[2])).toEqual({ type: 'program', channel: 0 });
  });
  it('shows poly aftertouch under the aftertouch toggle', () => {
    const lines = applyMessage(applyMessage([], { type: 'polyaftertouch', channel: 0, note: 60, value: 1 }, kb, 1), { type: 'program', channel: 0, value: 1 }, kb, 2);
    expect(visibleLines(lines, null, new Set(['aftertouch'])).map((l) => l.type)).toEqual(['polyaftertouch']);
    expect(visibleLines(lines, null, new Set(['program'])).map((l) => l.type)).toEqual(['program']);
  });
});

describe('Follow', () => {
  it('finds the line changed last, not the last one in order', () => {
    let lines = applyMessage([], cc(1, 1), kb, 100);
    lines = applyMessage(lines, cc(2, 1), kb, 200);
    lines = applyMessage(lines, cc(1, 5), kb, 300);
    expect(latestLine(lines)?.number).toBe(1);
    expect(latestLine([])).toBeNull();
  });
  it('says what it does in the help line', () => {
    expect(followHelp(true)).toContain('on · click turns it off');
    expect(followHelp(false)).toContain('off · click turns it on');
  });
});
