/**
 * The MIDI monitor's filter toggles (plan 0008 Decision 8): one letter each, like the Log's, and the
 * help line says the name. Plain TypeScript.
 */
import type { MonitorType } from './monitorLines';

export interface MidiFilter {
  /** The line type it switches (poly aftertouch goes with 'aftertouch'). */
  type: Exclude<MonitorType, 'polyaftertouch'>;
  letter: string;
  /** What the help line calls the messages. */
  name: string;
}

export const MIDI_FILTERS: MidiFilter[] = [
  { type: 'note', letter: 'N', name: 'note messages' },
  { type: 'cc', letter: 'C', name: 'CC messages (control change)' },
  { type: 'nrpn', letter: 'R', name: 'NRPN messages' },
  { type: 'pitchbend', letter: 'P', name: 'pitchbend messages' },
  { type: 'aftertouch', letter: 'A', name: 'aftertouch messages (channel and per note)' },
  { type: 'program', letter: 'G', name: 'program change messages' },
];

/** What the toggle is called in the help line: "N, note messages". */
export const filterWhat = (filter: MidiFilter): string => `${filter.letter}, ${filter.name}`;
