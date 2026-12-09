import { describe, it, expect } from 'vitest';
import { opensAbove, sidewaysShift } from './popupFit';

const area = { top: 44, bottom: 872, left: 352, right: 810 };
const cell = (top: number) => ({ top, bottom: top + 24, left: 500, right: 545 });

describe('an editor above or below its cell', () => {
  it('opens below while there is room', () => {
    expect(opensAbove(cell(100), area, 300)).toBe(false);
  });
  it('opens above near the bottom of the table', () => {
    expect(opensAbove(cell(800), area, 300)).toBe(true);
  });
  it('stays below when neither side has room', () => {
    expect(opensAbove(cell(200), area, 800)).toBe(false);
  });
});

describe('an editor sideways', () => {
  const popup = (left: number, width: number) => ({ top: 0, bottom: 0, left, right: left + width });
  it('stays where it fits', () => {
    expect(sidewaysShift(popup(360, 400), area)).toBe(0);
  });
  it('moves right when it sticks out on the left', () => {
    expect(sidewaysShift(popup(300, 400), area)).toBe(56);
  });
  it('moves left when it sticks out on the right', () => {
    expect(sidewaysShift(popup(600, 400), area)).toBe(-194);
  });
  it('starts at the left edge when wider than the area', () => {
    expect(sidewaysShift(popup(500, 505), area)).toBe(-144);
  });
});
