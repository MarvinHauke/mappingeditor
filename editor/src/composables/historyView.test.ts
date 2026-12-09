import { describe, expect, it, vi } from 'vitest';
import { logLines, stepHelp } from './historyView';
import type { LogEntry } from './useWarningLog';
import { sessionLogText, toggleHelp } from './logView';
import { SetRowColorCommand, SetRowCommentCommand } from '../commands';
import type { CommandMetadata } from '../commands/Command';

const meta = (n: number): CommandMetadata => ({ timestamp: n, type: 'T', affectedRows: [n], description: `step ${n}` });

const entry = (id: number, time: number): LogEntry => ({ id, timestamp: new Date(time), type: 'info', source: 'system', message: 'm' + id });

describe('logLines', () => {
  const undo = [1, 3].map(meta);
  const redo = [4].map(meta);
  it('puts entries and edits in time order, newest first, the undone one marked', () => {
    const lines = logLines([entry(9, 2), entry(8, 0)], undo, redo, true);
    expect(lines.map((l) => [l.kind, l.time, l.kind === 'edit' && l.undone])).toEqual([
      ['edit', 4, true], ['edit', 3, false], ['entry', 2, false], ['edit', 1, false], ['entry', 0, false],
    ]);
  });
  it('leaves the edits out when E is off', () => {
    expect(logLines([entry(1, 5)], undo, redo, false).map((l) => l.kind)).toEqual(['entry']);
  });
});

describe('stepHelp', () => {
  it('names the step or says there is none', () => {
    expect(stepHelp('Undo', 'Set row 3')).toBe('Undo: Set row 3 · Ctrl/⌘+Z');
    expect(stepHelp('Redo', null)).toBe('Redo: nothing to do again · Ctrl/⌘+Y');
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
