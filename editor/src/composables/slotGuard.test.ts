import { describe, expect, it } from 'vitest';
import { refusedText, slotGuard, unreadableText } from './slotGuard';

describe('slotGuard', () => {
  it('saves everywhere until a slot is marked unreadable', () => {
    const g = slotGuard();
    expect(g.maySave('A')).toBe(true);
    g.markUnreadable('B');
    expect(g.maySave('B')).toBe(false);
    expect(g.maySave('A')).toBe(true);
  });
  it('a release lets the slot be saved again', () => {
    const g = slotGuard();
    g.markUnreadable('A');
    g.release('A');
    expect(g.maySave('A')).toBe(true);
  });
  it('calls onChange when the set changes, not otherwise', () => {
    let n = 0;
    const g = slotGuard(() => n++);
    g.markUnreadable('A');
    g.release('B');
    g.release('A');
    expect(n).toBe(2);
  });
  it('says what a refused change says', () => {
    expect(refusedText('B')).toBe('Slot 2 could not be read; reset or import to use it');
  });
  it('says which slot, as the user numbers them', () => {
    expect(unreadableText('B')).toBe('Slot 2 could not be read; its data is kept, nothing is saved there');
  });
});
