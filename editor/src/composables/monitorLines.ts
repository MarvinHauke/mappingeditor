/**
 * What the MIDI monitor's lines hold (plan 0006 step 1): one line per message (the browser input,
 * channel, type and number); a new value changes the line in place and bumps `hits`, so the screen
 * can flash it; lines stay in order of first arrival. Plain TypeScript.
 */

import { noteName } from '@/core';

export type MonitorType = 'note' | 'cc' | 'nrpn' | 'pitchbend' | 'aftertouch' | 'polyaftertouch' | 'program';

/** The filter toggle a type belongs to: poly aftertouch goes with the channel aftertouch (A). */
export const filterKeyOf = (type: MonitorType): string => (type === 'polyaftertouch' ? 'aftertouch' : type);

/** What the monitor needs of a parsed message (useMidi's ParsedMidiMessage has all of it). */
export interface MonitorMessage {
  type: MonitorType;
  /** 0-15. */
  channel: number;
  note?: number;
  velocity?: number;
  cc?: number;
  value?: number;
  nrpn?: number;
  nrpnValue?: number;
}

/** A browser MIDI input. */
export interface MonitorInput { id: string; name: string }

export interface MonitorLine {
  /** Input, channel, type and number: what makes it one line. */
  key: string;
  input: MonitorInput;
  channel: number;
  type: MonitorType;
  /** The note (also of a poly aftertouch), CC or NRPN number; null for pitch bend, aftertouch and program change. */
  number: number | null;
  value: number;
  /** When the value last changed (ms, Date.now). */
  time: number;
  /** How often the value came in: a change of it flashes the line. */
  hits: number;
}

/** The most lines kept: a few hundred controllers is already a lot. */
export const MAX_LINES = 200;

const numberOf = (msg: MonitorMessage): number | null =>
  msg.type === 'note' || msg.type === 'polyaftertouch' ? msg.note ?? 0 : msg.type === 'cc' ? msg.cc ?? 0 : msg.type === 'nrpn' ? msg.nrpn ?? 0 : null;

const valueOf = (msg: MonitorMessage): number =>
  msg.type === 'note' ? msg.velocity ?? 0 : msg.type === 'nrpn' ? msg.nrpnValue ?? 0 : msg.value ?? 0;

export const lineKey = (input: MonitorInput, msg: MonitorMessage): string =>
  [input.id, msg.channel, msg.type, numberOf(msg) ?? '-'].join(':');

/** The lines after a message: its line changed in place, or a new line at the end. */
export function applyMessage(lines: readonly MonitorLine[], msg: MonitorMessage, input: MonitorInput, now: number): MonitorLine[] {
  const key = lineKey(input, msg);
  const at = lines.findIndex((l) => l.key === key);
  const value = valueOf(msg);
  if (at >= 0) {
    const next = lines.slice();
    next[at] = { ...lines[at], value, time: now, hits: lines[at].hits + 1 };
    return next;
  }
  const added: MonitorLine = { key, input, channel: msg.channel, type: msg.type, number: numberOf(msg), value, time: now, hits: 1 };
  const all = [...lines, added];
  // Beyond the limit the oldest line goes
  return all.length > MAX_LINES ? all.slice(all.length - MAX_LINES) : all;
}

/** The lines to show: of the chosen input (null: all) and of the message types switched on. */
export function visibleLines(lines: readonly MonitorLine[], inputId: string | null, types: ReadonlySet<string>): MonitorLine[] {
  return lines.filter((l) => (inputId === null || l.input.id === inputId) && types.has(filterKeyOf(l.type)));
}

/** The parts of a line as the monitor draws them: "Ch 1", "CC 74", "64". */
export function lineParts(line: MonitorLine): { channel: string; what: string; value: string } {
  const channel = `Ch ${line.channel + 1}`;
  switch (line.type) {
    case 'note': return { channel, what: `Note ${line.number}${noteName(line.number ?? 0) ? ' ' + noteName(line.number ?? 0) : ''}`, value: String(line.value) };
    case 'cc': return { channel, what: `CC ${line.number}`, value: String(line.value) };
    case 'nrpn': return { channel, what: `NRPN ${line.number}`, value: String(line.value) };
    case 'pitchbend': return { channel, what: 'Bend', value: String(line.value) };
    case 'aftertouch': return { channel, what: 'Aftertouch', value: String(line.value) };
    case 'polyaftertouch': return { channel, what: `Poly ${line.number}${noteName(line.number ?? 0) ? ' ' + noteName(line.number ?? 0) : ''}`, value: String(line.value) };
    case 'program': return { channel, what: 'Program', value: String(line.value) };
  }
}

/** The message a line stands for, as the core's listeningRows takes it. */
export function lineMessage(line: MonitorLine): { type: MonitorType; channel: number; note?: number; cc?: number; nrpn?: number } {
  const base = { type: line.type, channel: line.channel };
  if (line.type === 'note' || line.type === 'polyaftertouch') return { ...base, note: line.number ?? 0 };
  if (line.type === 'cc') return { ...base, cc: line.number ?? 0 };
  if (line.type === 'nrpn') return { ...base, nrpn: line.number ?? 0 };
  return base;
}

/** What the line says in the help line. */
export const lineHelp = (line: MonitorLine, rows: string[] = []): string => {
  const { channel, what, value } = lineParts(line);
  const heard = rows.length ? ` · read by row${rows.length === 1 ? '' : 's'} ${rows.join(', ')}` : ' · no row reads it';
  return `${line.input.name} · ${channel} · ${what} = ${value}${heard}`;
};

export interface InputChoice { value: string; label: string }

/** The drop-down: "All inputs", each input, and the chosen one when it is unplugged ("not connected"). */
export function inputChoices(inputs: readonly MonitorInput[], selected: MonitorInput | null): InputChoice[] {
  const choices: InputChoice[] = [{ value: '', label: 'All inputs' }, ...inputs.map((i) => ({ value: i.id, label: i.name }))];
  if (selected && !inputs.some((i) => i.id === selected.id)) choices.push({ value: selected.id, label: `${selected.name} (not connected)` });
  return choices;
}

export const INPUT_KEY = 'midi-monitor-input';

/** The kept choice: an input as stored, or null (all inputs) for anything else. */
export function parseSelectedInput(text: string | null): MonitorInput | null {
  if (!text) return null;
  try {
    const value = JSON.parse(text) as Partial<MonitorInput> | null;
    return value && typeof value.id === 'string' && typeof value.name === 'string' ? { id: value.id, name: value.name } : null;
  } catch {
    return null;
  }
}

/** The status line: which input, listening or not, how many lines. */
export function statusText(
  selected: MonitorInput | null, inputs: readonly MonitorInput[], enabled: boolean, shown: number,
): string {
  const connected = selected === null ? inputs.length > 0 : inputs.some((i) => i.id === selected.id);
  const which = selected === null ? 'All inputs' : connected ? selected.name : `${selected.name} (not connected)`;
  const listening = enabled && connected ? 'listening' : 'not listening';
  return `${which} · ${listening} · ${shown} line${shown === 1 ? '' : 's'}`;
}

/** The line of the latest message: the one changed last (the lines keep their first-arrival order). */
export function latestLine(lines: MonitorLine[]): MonitorLine | null {
  return lines.reduce<MonitorLine | null>((best, line) => (best === null || line.time >= best.time ? line : best), null);
}

/** The Follow toggle's help line. */
export const followHelp = (on: boolean): string =>
  `F, Follow: highlights the latest message and lights its rows · ${on ? 'on' : 'off'} · click turns it ${on ? 'off' : 'on'}`;
