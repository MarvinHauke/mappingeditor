import { describe, it, expect } from 'vitest';
import { layoutFor, STRIP_WIDTH, TABLE_WIDTH, type LayoutInput } from './layoutRule';

const at = (width: number, height = 900, more: Partial<LayoutInput> = {}) => layoutFor({ width, height, ...more });

describe('side columns', () => {
  it.each([
    [1920, { state: 'open', width: 560 }, { state: 'open', width: 541 }],
    [1440, { state: 'open', width: 457 }, { state: 'open', width: 397 }],
    [1100, { state: 'open', width: 355 }, { state: 'open', width: 295 }],
    [1050, { state: 'open', width: 340 }, { state: 'open', width: 280 }],
  ])('are both open at %i px', (width, left, right) => {
    expect(at(width).left).toEqual(left);
    expect(at(width).right).toEqual(right);
  });

  it('fold the left one first, when the three no longer fit', () => {
    expect(at(1049).left).toEqual({ state: 'strip', width: STRIP_WIDTH });
    expect(at(860).left.state).toBe('strip');
    expect(at(860).right.state).toBe('open');
  });

  it('fold the right one too in a still narrower window', () => {
    expect(at(741).right).toEqual({ state: 'strip', width: STRIP_WIDTH });
    expect(at(742).right.state).toBe('open');
  });

  it.each([1920, 1440, 1100, 860, 760])('leave the table its width at %i px', (width) => {
    const { left, right } = at(width);
    expect(width - left.width - right.width).toBeGreaterThanOrEqual(TABLE_WIDTH);
  });

  it('open a folded column as a drawer', () => {
    expect(at(860, 900, { drawer: 'left' }).left).toEqual({ state: 'drawer', width: 340 });
    expect(at(700, 900, { drawer: 'right' }).right).toEqual({ state: 'drawer', width: 280 });
  });

  it('ignore a drawer once the column is open again', () => {
    expect(at(1440, 900, { drawer: 'left' }).left.state).toBe('open');
  });

  it('give an empty column no room, so the other one may stay open', () => {
    expect(at(860, 900, { empty: { left: true } }).left).toEqual({ state: 'hidden', width: 0 });
    expect(at(760, 900, { empty: { right: true } }).left.state).toBe('strip');
    expect(at(800, 900, { empty: { right: true } }).left.state).toBe('open');
  });
});

describe('Variables', () => {
  it.each([[900, 'full'], [400, 'full'], [132, 'full'], [131, 'line'], [100, 'line']])(
    'in a column of %i px (unpinned: its own tab) is %s',
    (height, form) => { expect(at(1440, height + 72).variables).toBe(form); },
  );
  it('has no dragged height or bar without a pinned tab', () => {
    expect(at(1440, 900).variablesHeight).toBeNull();
    expect(at(1440, 900).variablesRange).toBeNull();
  });
});

describe('pinned split', () => {
  it('is absent without a pin', () => {
    expect(at(1440).split).toBeNull();
  });

  it('is as tall as the pinned tab needs', () => {
    expect(at(1440, 1080, { pinned: 'connections' }).split).toBe(292);
    expect(at(1440, 1080, { pinned: 'selection' }).split).toBe(630 + 32); // NEED.selection (raised for the section rules, plan 0008 Decision 9) + tab bar
  });

  it('leaves the part below its least height', () => {
    expect(at(1440, 700, { pinned: 'selection' }).split).toBe(508);
  });

  it('follows the dragged height within both least heights', () => {
    expect(at(1440, 900, { pinned: 'selection', splitHeight: 400 }).split).toBe(400);
    expect(at(1440, 900, { pinned: 'selection', splitHeight: 10 }).split).toBe(120);
    expect(at(1440, 900, { pinned: 'selection', splitHeight: 5000 }).split).toBe(708);
  });
});

describe('the bar between Variables and a pinned History or Problems', () => {
  const pinned = (height: number, more: Partial<LayoutInput> = {}) => at(1400, height, { rightPinned: true, ...more });
  it('gives the main part what Variables needs, tab bar included', () => {
    expect(pinned(900).variablesHeight).toBe(32 + 24 + 4 + 17 * 22 + 22);
    expect(pinned(900).variablesRange).not.toBeNull();
  });
  it('keeps the main part at least a few lines and the pinned tab at its least', () => {
    const range = pinned(900).variablesRange!;
    expect(range.min).toBe(92);
    expect(pinned(900, { variablesHeight: 10 }).variablesHeight).toBe(range.min);
    expect(pinned(900, { variablesHeight: 5000 }).variablesHeight).toBe(range.max);
  });
  it('folds Variables to its line when the main part is dragged short', () => {
    expect(pinned(900, { variablesHeight: 92 }).variables).toBe('line');
    expect(pinned(900, { variablesHeight: 300 }).variables).toBe('full');
  });
  it('has no bar where there is no room for it', () => {
    expect(pinned(300).variablesRange).toBeNull();
    expect(pinned(300).variablesHeight).toBeNull();
  });
});
