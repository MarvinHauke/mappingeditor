// A MIDI note's name as the device writes it (C-0 = note 0, C#3 = note 37), from the MIDI source's
// note extras; the monitor and the CALC pitch-to-note result use it.

import { choicesFor } from './lookup.js';
import { SOURCE_BASE } from './bases.js';

/** The note's name, or null where the device has none (120-127 and anything not a note). */
export function noteName(note: number): string | null {
  const c = choicesFor('source', 'extra', { base: SOURCE_BASE.MIDI, function: 0 });
  const entry = c.kind === 'list' ? c.entries.find((e) => e.longName.startsWith('Selected Midi Note ' + note + ' ')) : undefined;
  return entry ? entry.label.slice(0, -1) : null;
}
