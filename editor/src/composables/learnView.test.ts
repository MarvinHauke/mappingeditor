import { describe, it, expect } from 'vitest';
import { heardText, listeningText, messageKey, nextLearn } from './learnView';

describe('a heard message', () => {
  it('is the same one whatever its value', () => {
    expect(messageKey({ type: 'cc', channel: 0, cc: 20 })).toBe(messageKey({ type: 'cc', channel: 0, cc: 20 }));
    expect(messageKey({ type: 'cc', channel: 0, cc: 20 })).not.toBe(messageKey({ type: 'cc', channel: 0, cc: 21 }));
  });
  it('is told with its interface and channel', () => {
    expect(heardText({ type: 'note', channel: 0, note: 60 }, 'USB Host')).toBe('USB Host channel 1, Note 60');
    expect(heardText({ type: 'nrpn', channel: 2, nrpn: 300 }, 'TRS')).toBe('TRS channel 3, NRPN 300');
  });
});

describe('a listening row', () => {
  it('is named with the seconds left', () => {
    expect(listeningText('0D', 7)).toBe('Row 0D listening · 7 s');
  });
});

describe('auto-advance', () => {
  const learns = (row: number, side: string): boolean => (row === 3 && side === 'destination') || row === 5;
  it('goes to the next row on LRN, its source first', () => {
    expect(nextLearn(70, 0, learns)).toEqual({ row: 3, side: 'destination' });
    expect(nextLearn(70, 3, learns)).toEqual({ row: 5, side: 'source' });
  });
  it('ends after the last one', () => {
    expect(nextLearn(70, 5, learns)).toBeNull();
  });
});
