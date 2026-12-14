import { describe, expect, it } from 'vitest';
import { createKeyMatcher, type KeyPress } from './keyTable';

const press = (key: string): KeyPress => ({ key, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false });
const action = (result: ReturnType<ReturnType<typeof createKeyMatcher>>) => (result === 'pending' || !result ? result : result.action);

describe('the manual keys', () => {
  it('opens on F1, with and without Vim keys', () => {
    expect(action(createKeyMatcher()(press('F1'), false))).toBe('manual');
    expect(action(createKeyMatcher()(press('F1'), true))).toBe('manual');
  });

  it('takes gx as the manual and a lone x as clearing the mark', () => {
    const match = createKeyMatcher(() => 0);
    expect(action(match(press('g'), true))).toBe('pending');
    expect(action(match(press('x'), true))).toBe('manual');
    expect(action(match(press('x'), true))).toBe('markEmpty');
  });

  it('forgets the g after a second', () => {
    let at = 0;
    const match = createKeyMatcher(() => at);
    match(press('g'), true);
    at = 1500;
    expect(action(match(press('x'), true))).toBe('markEmpty');
  });

  it('has no gx without Vim keys', () => {
    const match = createKeyMatcher(() => 0);
    match(press('g'), false);
    expect(match(press('x'), false)).toBeNull();
  });
});
