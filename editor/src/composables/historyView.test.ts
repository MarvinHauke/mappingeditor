import { describe, expect, it, vi } from 'vitest';
import { entryHelp, logLines, rowsToShow, stepHelp, stepsTo } from './historyView';
import type { LogEntry } from './useWarningLog';
import { sessionLogText } from './logView';
import { SetRowColorCommand, SetRowCommentCommand } from '../commands';
import type { CommandMetadata } from '../commands/Command';

const meta = (n: number): CommandMetadata => ({ timestamp: n, type: 'T', affectedRows: [n], description: `step ${n}` });

const entry = (id: number, time: number): LogEntry => ({ id, timestamp: new Date(time), type: 'info', source: 'system', message: 'm' + id });

describe('logLines', () => {
  const undo = [1, 3].map(meta);
  const redo = [4].map(meta);
  it('puts entries and edits in time order, newest first, the undone one marked', () => {
    const lines = logLines([entry(9, 2), entry(8, 0)], undo, redo);
    expect(lines.map((l) => [l.kind, l.time, l.kind === 'edit' && l.undone])).toEqual([
      ['edit', 4, true], ['edit', 3, false], ['entry', 2, false], ['edit', 1, false], ['entry', 0, false],
    ]);
  });
});

describe('going back to a step', () => {
  it('undoes the steps after it, or redoes up to it', () => {
    // undo stack: 4 steps (0..3), redo stack: 3 steps (0..2, the next redo is index 2)
    expect(stepsTo({ undone: false, index: 3 }, 4, 3)).toEqual({ verb: 'undo', times: 0 });
    expect(stepsTo({ undone: false, index: 1 }, 4, 3)).toEqual({ verb: 'undo', times: 2 });
    expect(stepsTo({ undone: true, index: 2 }, 4, 3)).toEqual({ verb: 'redo', times: 1 });
    expect(stepsTo({ undone: true, index: 0 }, 4, 3)).toEqual({ verb: 'redo', times: 3 });
  });
  it('shows the first to the last row the edit names', () => {
    expect(rowsToShow([7])).toEqual({ first: 7, last: 7 });
    expect(rowsToShow([9, 4, 6])).toEqual({ first: 4, last: 9 });
    expect(rowsToShow([])).toBeNull();
  });
  it('says what a click does', () => {
    expect(entryHelp('Colour rows 0–24', false, false)).toBe('Colour rows 0–24 · Click: go back to this step');
    expect(entryHelp('Set variable A', false, true, false)).toBe('Set variable A · The current step');
    expect(entryHelp('Colour rows 0–24', true, false)).toBe('Taken back: Colour rows 0–24 · Click: redo up to this step');
  });
});

describe('stepHelp', () => {
  it('names the step or says there is none', () => {
    expect(stepHelp('Undo', 'Set row 3')).toBe('Undo: Set row 3 · Ctrl/⌘+Z');
    expect(stepHelp('Redo', null)).toBe('Redo: nothing to do again · Ctrl/⌘+Y');
  });
});

describe('logView', () => {
  it('writes the debug lines too', () => {
    const debugLine: LogEntry = { id: 1, timestamp: new Date(0), type: 'debug', source: 'system', message: 'Switched to Slot 2' };
    expect(sessionLogText([debugLine], [], [], 'A', new Date(0))).toMatch(/DEBUG\s+system\s+— Switched to Slot 2/);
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

describe('the time of a command', () => {
  it('stays the one it was made at', () => {
    const spy = vi.spyOn(Date, 'now').mockReturnValue(1000);
    const color = new SetRowColorCommand(1, null, new Map());
    const comment = new SetRowCommentCommand(1, 'x', {});
    spy.mockReturnValue(5000);
    expect(color.getMetadata().timestamp).toBe(1000);
    expect(comment.getMetadata().timestamp).toBe(1000);
    spy.mockRestore();
  });
});
