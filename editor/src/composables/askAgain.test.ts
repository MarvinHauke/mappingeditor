import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { askAgain } from './askAgain';

describe('askAgain', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('the first press asks, the second confirms', () => {
    const seen: boolean[] = [];
    const ask = askAgain(4000, (a) => seen.push(a));
    expect(ask.press()).toBe(false);
    expect(ask.isAsking()).toBe(true);
    expect(ask.press()).toBe(true);
    expect(ask.isAsking()).toBe(false);
    expect(seen).toEqual([true, false]);
  });

  it('forgets the question after the time', () => {
    const ask = askAgain(4000, () => {});
    ask.press();
    vi.advanceTimersByTime(3999);
    expect(ask.isAsking()).toBe(true);
    vi.advanceTimersByTime(2);
    expect(ask.isAsking()).toBe(false);
    expect(ask.press()).toBe(false);
  });

  it('cancel forgets it at once, and a press after it asks again', () => {
    const ask = askAgain(4000, () => {});
    ask.press();
    ask.cancel();
    expect(ask.isAsking()).toBe(false);
    expect(ask.press()).toBe(false);
  });
});
