import { describe, expect, it } from 'vitest';
import { shownUndo } from './historyView';
import { sessionLogText, toggleHelp } from './logView';
import { SetRowColorCommand } from '../commands';
import type { CommandMetadata } from '../commands/Command';

const meta = (n: number): CommandMetadata => ({ timestamp: n, type: 'T', affectedRows: [n], description: `step ${n}` });

describe('shownUndo', () => {
  const undo = [1, 2, 3, 4].map(meta);
  it('lists newest first with the stack number', () => {
    expect(shownUndo(undo, 0, false).map((e) => [e.stackNum, e.item.description])).toEqual([[4, 'step 4'], [3, 'step 3'], [2, 'step 2'], [1, 'step 1']]);
  });
  it('leaves the hidden oldest ones out, or shows them marked', () => {
    // after a clear the visible entries are numbered from 1 again
    expect(shownUndo(undo, 2, false).map((e) => e.stackNum)).toEqual([2, 1]);
    expect(shownUndo(undo, 2, true).map((e) => [e.stackNum, e.wasHidden])).toEqual([[4, false], [3, false], [2, true], [1, true]]);
  });
});

describe('logView', () => {
  it('says what a toggle does now', () => {
    expect(toggleHelp('Info entries', true)).toBe('Info entries: shown · click hides them');
    expect(toggleHelp('Info entries', false)).toBe('Info entries: hidden · click shows them');
  });
  it('writes the session log with the undo and redo history', () => {
    const text = sessionLogText([], [meta(1)], [], 'B', new Date(0));
    expect(text).toContain('Undo History — Slot 2 (1 action)');
    expect(text).toContain('Redo Stack — Slot 2 (0 actions available to redo)');
    expect(text).toContain('(empty)');
  });
});

describe('the History text of a colour change', () => {
  it('names the toolbar colour, not its rgba value', () => {
    const colors = new Map<number, string>();
    expect(new SetRowColorCommand(1, 'rgba(220, 53, 69, 0.35)', colors).getDescription()).toMatch(/color to red$/);
    expect(new SetRowColorCommand(1, 'rgba(1, 2, 3, 1)', colors).getDescription()).toMatch(/color to rgba\(1, 2, 3, 1\)$/);
  });
});
