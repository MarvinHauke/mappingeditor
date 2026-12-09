/**
 * The MIDI monitor's filter toggles (plan 0008 Decision 8): one letter each, like the Log's, and the
 * help line says the name. Plain TypeScript.
 */
export interface MidiFilter {
  type: 'note' | 'cc' | 'nrpn' | 'pitchbend' | 'aftertouch';
  letter: string;
  /** What the help line calls the messages. */
  name: string;
}

export const MIDI_FILTERS: MidiFilter[] = [
  { type: 'note', letter: 'N', name: 'note messages' },
  { type: 'cc', letter: 'C', name: 'CC messages (control change)' },
  { type: 'nrpn', letter: 'R', name: 'NRPN messages' },
  { type: 'pitchbend', letter: 'P', name: 'pitchbend messages' },
  { type: 'aftertouch', letter: 'A', name: 'aftertouch messages' },
];

/** What the toggle is called in the help line: "N, note messages". */
export const filterWhat = (filter: MidiFilter): string => `${filter.letter}, ${filter.name}`;
