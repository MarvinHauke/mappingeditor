import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MappingDocument, readMap, writeMap, type Annotations } from '@/core';
import {
  BatchCommand, ClearRowCommand, ImportMappingCommand, MoveRowsCommand, SetRowColorCommand, SetRowCommentCommand,
  SetSourceCommand, SetVariableValueCommand, captureSourceSnapshot, copyMapping,
  type Command, type DeserializationContext, type ImportTarget,
} from '../commands';
import { HISTORY_FORMAT, packHistory, stateKey, unpackHistory, type StoredHistory } from './historyStore';

const bounce = new Uint8Array(readFileSync(fileURLToPath(new URL('../../../examples/', import.meta.url)) + 'bounce/BOUNCE1.map'));

type Live = { document: MappingDocument; rowComments: Record<number, string>; rowColors: Map<number, string>; globalComment: string };

const annotationsOf = (live: Live): Annotations =>
  ({ rowComments: { ...live.rowComments }, rowColors: Object.fromEntries(live.rowColors), globalComment: live.globalComment });

/** What a slot saves: the bytes and the Annotations. */
const savedState = (live: Live) => ({ mapBytes: writeMap(live.document), annotations: annotationsOf(live) });

/** A mapping as the app holds it: the document, the comment record and the colour Map, and what a command needs of them. */
function liveMapping(bytes: Uint8Array, annotations?: Annotations) {
  const live: Live = {
    document: readMap(bytes).document,
    rowComments: { ...(annotations?.rowComments ?? {}) },
    rowColors: new Map(Object.entries(annotations?.rowColors ?? {}).map(([k, v]) => [Number(k), v] as [number, string])),
    globalComment: annotations?.globalComment ?? '',
  };
  const target: ImportTarget = {
    read: () => ({ document: live.document, annotations: annotationsOf(live) }),
    write: ({ document, annotations }) => {
      live.document.header = document.header;
      live.document.rows = document.rows;
      live.document.variables = document.variables;
      for (const key of Object.keys(live.rowComments)) delete live.rowComments[Number(key)];
      Object.assign(live.rowComments, annotations.rowComments);
      live.rowColors.clear();
      for (const [k, v] of Object.entries(annotations.rowColors)) live.rowColors.set(Number(k), v);
      live.globalComment = annotations.globalComment;
    },
  };
  const context: DeserializationContext = {
    rowColors: live.rowColors, rowComments: live.rowComments, mappingDocument: live.document, importTarget: target,
  };
  return { live, target, context };
}

describe('stateKey', () => {
  const base = () => ({ mapBytes: new Uint8Array([1, 2, 3]), annotations: { rowComments: { 2: 'a', 10: 'b' }, rowColors: { 1: 'red' }, globalComment: 'g' } as Annotations });
  it('is the same for the same state, whatever the order of the keys', () => {
    const other = base();
    other.annotations.rowComments = { 10: 'b', 2: 'a' };
    expect(stateKey(other)).toBe(stateKey(base()));
  });
  it('differs when a byte, a comment, a colour, the global comment or the length differs', () => {
    const bytes = base(); bytes.mapBytes = new Uint8Array([1, 2, 4]);
    const comment = base(); comment.annotations.rowComments = { 2: 'a', 10: 'c' };
    const colour = base(); colour.annotations.rowColors = { 1: 'blue' };
    const global = base(); global.annotations.globalComment = 'h';
    const longer = base(); longer.mapBytes = new Uint8Array([1, 2, 3, 0]);
    const keys = new Set([base(), bytes, comment, colour, global, longer].map(stateKey));
    expect(keys.size).toBe(6);
  });
});

/** A session on BOUNCE1 with every kind of command; the saved state after each step is kept. */
function session() {
  const m = liveMapping(bounce);
  const states = [savedState(m.live)];
  const stack: Command[] = [];
  const run = (command: Command): void => {
    command.execute();
    stack.push(command);
    states.push(savedState(m.live));
  };
  const rowSource = captureSourceSnapshot(m.live.document.rows[0]);
  run(new SetVariableValueCommand(3, 77, m.live.document));
  run(new SetRowCommentCommand(5, 'kick', m.live.rowComments));
  run(new SetRowColorCommand(5, 'row-3', m.live.rowColors));
  run(new SetSourceCommand(20, rowSource, m.live.document));
  run(new MoveRowsCommand([5], 'down', m.live.document, m.live.rowComments));
  run(new ClearRowCommand(0, m.live.document, m.live.rowComments));
  const other = readMap(writeMap(m.live.document)).document;
  other.variables[0].value = 9;
  run(new ImportMappingCommand(
    m.target,
    copyMapping({ document: other, annotations: { rowComments: { 1: 'imp' }, rowColors: {}, globalComment: 'imported' } }),
    'Import X', [1],
  ));
  run(new BatchCommand([
    new SetRowCommentCommand(8, 'one', m.live.rowComments),
    new SetVariableValueCommand(4, 5, m.live.document),
  ], 'Batch label'));
  return { m, states, stack };
}

/** The reload: a new document, comment record and colour Map made from what the slot saved. */
function reload(saved: ReturnType<typeof savedState>) {
  return liveMapping(saved.mapBytes, saved.annotations);
}

describe('a stored history', () => {
  it('undoes and redoes after a reload through exactly the states before it', () => {
    const { m, states, stack } = session();
    const n = stack.length;
    // Two steps are undone before the reload: they sit in the redo stack, the next redo last
    const redo = [stack.pop()!, stack.pop()!];
    redo.forEach((c) => c.undo());
    const saved = savedState(m.live);
    expect(saved).toEqual(states[n - 2]);
    // What IndexedDB would hand back: plain data
    const stored = JSON.parse(JSON.stringify(packHistory('A', stateKey(saved), stack, redo))) as StoredHistory;

    const after = reload(saved);
    const result = unpackHistory(stored, stateKey(savedState(after.live)), after.context);
    expect(result.kind).toBe('ok');
    if (result.kind !== 'ok') return;
    expect(result.lost).toBe(0);
    expect(result.undoStack).toHaveLength(n - 2);
    expect(result.redoStack).toHaveLength(2);

    // Redo to the end, then undo to the start, then redo again: each state is the one before the reload
    for (let i = n - 1; i <= n; i++) {
      const command = result.redoStack.pop()!;
      command.execute();
      result.undoStack.push(command);
      expect(savedState(after.live)).toEqual(states[i]);
    }
    for (let i = n - 1; i >= 0; i--) {
      result.undoStack.pop()!.undo();
      expect(savedState(after.live)).toEqual(states[i]);
    }
  });

  it('keeps going after the whole undo stack is redone from a stored redo stack', () => {
    const { m, states, stack } = session();
    const redo: Command[] = [];
    while (stack.length) { const c = stack.pop()!; c.undo(); redo.push(c); }
    const saved = savedState(m.live);
    expect(saved).toEqual(states[0]);
    const stored = JSON.parse(JSON.stringify(packHistory('B', stateKey(saved), [], redo))) as StoredHistory;
    const after = reload(saved);
    const result = unpackHistory(stored, stateKey(savedState(after.live)), after.context);
    if (result.kind !== 'ok') throw new Error('not restored');
    result.redoStack.reverse().forEach((c, i) => { c.execute(); expect(savedState(after.live)).toEqual(states[i + 1]); });
  });

  it('is dropped when it was saved for other data', () => {
    const { m, stack } = session();
    const saved = savedState(m.live);
    const stored = JSON.parse(JSON.stringify(packHistory('A', stateKey(saved), stack, []))) as StoredHistory;
    const other = liveMapping(bounce);
    expect(unpackHistory(stored, stateKey(savedState(other.live)), other.context)).toEqual({ kind: 'dropped', reason: 'mismatch' });
  });

  it('is dropped without a marker (saved before it existed), nothing is dropped when it holds nothing', () => {
    const { m, stack } = session();
    const live = liveMapping(bounce);
    const key = stateKey(savedState(live.live));
    const old = { slotId: 'A', undoStack: stack.map((c) => c.toJSON()), redoStack: [], lastModified: 1 };
    expect(unpackHistory(old, key, live.context)).toEqual({ kind: 'dropped', reason: 'old' });
    expect(unpackHistory({ ...old, undoStack: [] }, key, live.context)).toEqual({ kind: 'none' });
    expect(unpackHistory(undefined, key, live.context)).toEqual({ kind: 'none' });
    expect(unpackHistory({ format: HISTORY_FORMAT, key, undoStack: 3, redoStack: [] }, key, live.context).kind).toBe('dropped');
    void m;
  });

  it('keeps the steps after one that cannot be rebuilt, and drops that one and the older ones', () => {
    const { m, stack } = session();
    const saved = savedState(m.live);
    const stored = JSON.parse(JSON.stringify(packHistory('A', stateKey(saved), stack, []))) as StoredHistory;
    stored.undoStack[3] = { type: 'FromTheFuture', payload: null, metadata: stored.undoStack[3].metadata };
    const after = reload(saved);
    const result = unpackHistory(stored, stateKey(savedState(after.live)), after.context);
    if (result.kind !== 'ok') throw new Error('not restored');
    expect(result.lost).toBe(4);
    expect(result.undoStack).toHaveLength(stack.length - 4);
  });

  it('drops a batch with a part that cannot be rebuilt, whole', () => {
    const m = liveMapping(bounce);
    const batch = new BatchCommand([new SetRowCommentCommand(1, 'x', m.live.rowComments), new SetVariableValueCommand(0, 1, m.live.document)], 'B');
    batch.execute();
    const saved = savedState(m.live);
    const stored = JSON.parse(JSON.stringify(packHistory('A', stateKey(saved), [batch], []))) as StoredHistory;
    (stored.undoStack[0].payload as { commands: { type: string }[] }).commands[1].type = 'Nope';
    const after = reload(saved);
    const result = unpackHistory(stored, stateKey(savedState(after.live)), after.context);
    if (result.kind !== 'ok') throw new Error('not restored');
    expect(result.undoStack).toHaveLength(0);
    expect(result.lost).toBe(1);
  });

  it('keeps a step whose command could not be written as a break, not as an error', () => {
    const m = liveMapping(bounce);
    const bad: Command = { ...new SetRowCommentCommand(1, 'x', m.live.rowComments), execute() {}, undo() {}, getDescription: () => 'bad', getMetadata: () => ({ timestamp: 0, type: 'Bad', affectedRows: [], description: 'bad' }), toJSON: () => { throw new Error('no'); } };
    const good = new SetRowCommentCommand(2, 'y', m.live.rowComments);
    good.execute();
    const saved = savedState(m.live);
    const stored = JSON.parse(JSON.stringify(packHistory('A', stateKey(saved), [bad, good], []))) as StoredHistory;
    expect(stored.undoStack[0].type).toBe('Unsaved');
    const after = reload(saved);
    const result = unpackHistory(stored, stateKey(savedState(after.live)), after.context);
    if (result.kind !== 'ok') throw new Error('not restored');
    expect(result.undoStack).toHaveLength(1);
    result.undoStack[0].undo();
    expect(after.live.rowComments[2]).toBeUndefined();
  });
});

describe('the time of a stored step', () => {
  it('comes back as it was, and a step stored without one keeps the new time', () => {
    const { live, context } = liveMapping(bounce);
    const spy = vi.spyOn(Date, 'now').mockReturnValue(1234);
    const cmd = new SetRowColorCommand(1, 'rgba(1, 2, 3, 1)', live.rowColors);
    spy.mockReturnValue(9999);
    const stored = packHistory('A', 'k', [cmd], []);
    const noTime = JSON.parse(JSON.stringify(stored)) as StoredHistory;
    delete (noTime.undoStack[0] as { metadata?: unknown }).metadata;
    const back = unpackHistory(stored, 'k', context);
    const without = unpackHistory(noTime, 'k', context);
    spy.mockRestore();
    expect(back.kind === 'ok' && back.undoStack[0].getMetadata().timestamp).toBe(1234);
    expect(without.kind === 'ok' && without.undoStack[0].getMetadata().timestamp).toBe(9999);
  });
});
