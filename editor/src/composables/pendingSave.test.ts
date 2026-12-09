import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { pendingSave } from './pendingSave';

describe('a pending save', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  const setup = () => {
    const save = vi.fn();
    return { save, pending: pendingSave(save, 1000) };
  };

  it('waits for the changes to settle and saves once', () => {
    const { save, pending } = setup();
    pending.schedule();
    vi.advanceTimersByTime(900);
    pending.schedule();
    vi.advanceTimersByTime(900);
    expect(save).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('saves at once when the page is left within the wait, and only once', () => {
    const { save, pending } = setup();
    pending.schedule();
    pending.flush();
    expect(save).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2000);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('has nothing to flush when nothing waits, or after a cancel', () => {
    const { save, pending } = setup();
    pending.flush();
    pending.schedule();
    pending.cancel();
    pending.flush();
    vi.advanceTimersByTime(2000);
    expect(save).not.toHaveBeenCalled();
  });
});
