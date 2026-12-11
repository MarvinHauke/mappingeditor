import { describe, expect, it } from 'vitest';
import { isBesideRows } from './besideRows';

const scroll = { clientWidth: 800, clientHeight: 600, getBoundingClientRect: () => ({ left: 100, top: 50 }) };
const press = (over: object = {}) => ({ target: {}, clientX: 200, clientY: 100, button: 0, ...over });

describe('isBesideRows', () => {
  it('takes a press on an empty box', () => {
    expect(isBesideRows(press(), scroll, () => true)).toBe(true);
  });
  it('leaves a press on a cell, row number or popup', () => {
    expect(isBesideRows(press(), scroll, () => false)).toBe(false);
  });
  it('leaves the scroll bars and other buttons', () => {
    expect(isBesideRows(press({ clientX: 905 }), scroll, () => true)).toBe(false);
    expect(isBesideRows(press({ clientY: 655 }), scroll, () => true)).toBe(false);
    expect(isBesideRows(press({ button: 2 }), scroll, () => true)).toBe(false);
  });
});
