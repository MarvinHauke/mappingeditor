import { describe, it, expect } from 'vitest';
import { MIDI_FILTERS, filterWhat } from './midiFilters';

describe('the MIDI filters', () => {
  it('are N C R P A, one letter each', () => {
    expect(MIDI_FILTERS.map((f) => f.letter).join('')).toBe('NCRPA');
    expect(new Set(MIDI_FILTERS.map((f) => f.letter)).size).toBe(MIDI_FILTERS.length);
  });
  it('are named in the help line', () => {
    expect(filterWhat(MIDI_FILTERS[2])).toBe('R, NRPN messages');
  });
});
