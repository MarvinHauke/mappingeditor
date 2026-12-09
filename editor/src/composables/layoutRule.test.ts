import { describe, it, expect } from 'vitest';
import { layoutFor, STRIP_WIDTH, TABLE_WIDTH, type LayoutInput } from './layoutRule';

const at = (width: number, height = 900, more: Partial<LayoutInput> = {}) => layoutFor({ width, height, ...more });
const NONE = { warnings: false, values: false, comment: false };

describe('side columns', () => {
  it.each([
    [1920, { state: 'open', width: 460 }, { state: 'open', width: 380 }],
    [1440, { state: 'open', width: 437 }, { state: 'open', width: 358 }],
    [1100, { state: 'open', width: 352 }, { state: 'open', width: 290 }],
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
  it.each([[900, 'full'], [636, 'full'], [635, 'two'], [560, 'two'], [460, 'two'], [459, 'line'], [420, 'line']])(
    'at %i px height is %s',
    (height, form) => { expect(at(1440, height).variables).toBe(form); },
  );
});

describe('Selection folds', () => {
  it('fold nothing in a tall window', () => {
    expect(at(1440, 900).folds).toEqual(NONE);
    expect(at(1440, 690).folds).toEqual(NONE);
  });

  it('fold Warnings, then Values, then Comment as the window gets shorter', () => {
    expect(at(1440, 680).folds).toEqual({ ...NONE, warnings: true });
    expect(at(1440, 640).folds).toEqual({ warnings: true, values: true, comment: false });
    expect(at(1440, 560).folds).toEqual({ warnings: true, values: true, comment: true });
  });

  it('fold when Selection sits below a pinned tab', () => {
    expect(at(1440, 900, { pinned: 'connections' }).folds).toEqual({ warnings: true, values: true, comment: false });
  });
});

describe('pinned split', () => {
  it('is absent without a pin', () => {
    expect(at(1440).split).toBeNull();
  });

  it('is as tall as the pinned tab needs', () => {
    expect(at(1440, 1080, { pinned: 'connections' }).split).toBe(292);
    expect(at(1440, 1080, { pinned: 'selection' }).split).toBe(618);
  });

  it('leaves the part below its least height', () => {
    expect(at(1440, 700, { pinned: 'selection' }).split).toBe(508);
  });

  it('follows the dragged height within both least heights', () => {
    expect(at(1440, 900, { pinned: 'selection', splitHeight: 400 }).split).toBe(400);
    expect(at(1440, 900, { pinned: 'selection', splitHeight: 10 }).split).toBe(120);
    expect(at(1440, 900, { pinned: 'selection', splitHeight: 5000 }).split).toBe(708);
  });

  it('folds Selection by the height of its part', () => {
    expect(at(1440, 900, { pinned: 'selection', splitHeight: 400 }).folds.comment).toBe(true);
    expect(at(1440, 900, { pinned: 'connections', splitHeight: 120 }).folds).toEqual(NONE);
  });
});
