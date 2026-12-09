/**
 * The undo history as it is stored (IndexedDB) and parked (a slot switch): plain data that says which
 * slot state it belongs to. Plain TypeScript, no IndexedDB here.
 *
 * A command holds the live mapping, comment record and colour Map, so a stored history is rebuilt
 * against the live ones (`DeserializationContext`), and only when the slot it was made for is the
 * slot that came back: the marker is `stateKey` of what the slot saved. A history without a marker,
 * with another marker or that cannot be read is dropped, never replayed over other data.
 */

import { toRaw } from 'vue';
import type { Annotations } from '@/core';
import type { Command, SerializedCommand, DeserializationContext } from '../commands/Command';
import { deserializeCommand } from '../commands';

/** The stored form. Histories saved before the marker existed have no `format` and are dropped. */
export const HISTORY_FORMAT = 2;

export interface StoredHistory {
  format: typeof HISTORY_FORMAT;
  slotId: string;
  /** `stateKey` of the slot as last saved with this history. */
  key: string;
  undoStack: SerializedCommand[];
  redoStack: SerializedCommand[];
  lastModified: number;
}

/** What a slot holds (the part of a cached slot that decides what the mapping is; no timestamp). */
export interface SlotState {
  mapBytes: Uint8Array;
  annotations: Annotations;
}

/** Two 32-bit hashes over the bytes and the Annotations (keys in order): equal states, equal key. */
export function stateKey(state: SlotState): string {
  const sorted = (record: Record<number, unknown>): [number, unknown][] =>
    Object.entries(record).map(([k, v]) => [Number(k), v] as [number, unknown]).sort((a, b) => a[0] - b[0]);
  const text = JSON.stringify([
    sorted(state.annotations.rowComments),
    sorted(state.annotations.rowColors),
    state.annotations.globalComment,
  ]);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  const mix = (code: number): void => {
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  };
  for (const byte of state.mapBytes) mix(byte);
  mix(0x100); // between the bytes and the text
  for (let i = 0; i < text.length; i++) mix(text.charCodeAt(i));
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const hex = (n: number): string => (n >>> 0).toString(16).padStart(8, '0');
  return `${state.mapBytes.length}-${hex(h2)}${hex(h1)}`;
}

/** The type of a command that could not be turned into data: it breaks the chain when read back. */
const UNSAVED = 'Unsaved';

/** Plain data only (the stacks sit in a Vue ref: proxies cannot be cloned by IndexedDB). */
function serializeStack(stack: Command[]): SerializedCommand[] {
  return JSON.parse(JSON.stringify(stack.map((command) => {
    const raw = toRaw(command);
    try {
      return raw.toJSON();
    } catch {
      return { type: UNSAVED, payload: null, metadata: raw.getMetadata() };
    }
  })));
}

export function packHistory(slot: string, key: string, undoStack: Command[], redoStack: Command[]): StoredHistory {
  return {
    format: HISTORY_FORMAT,
    slotId: slot,
    key,
    undoStack: serializeStack(undoStack),
    redoStack: serializeStack(redoStack),
    lastModified: Date.now(),
  };
}

export type Unpacked =
  /** Nothing stored, or nothing in it. */
  | { kind: 'none' }
  /** Stored for other data (or in the old form): dropped. */
  | { kind: 'dropped'; reason: 'old' | 'mismatch' | 'unreadable' }
  /** The commands, bound to the live mapping. `lost`: steps left out because one of them (or an older one) could not be rebuilt. */
  | { kind: 'ok'; undoStack: Command[]; redoStack: Command[]; lost: number };

/**
 * A stack is a chain: a step that cannot be rebuilt (an unknown type, an `Unsaved` one) makes every
 * step older than it useless, for undo as for redo. The newer steps stay.
 */
function rebuild(stack: SerializedCommand[], context: DeserializationContext): { commands: Command[]; lost: number } {
  const built = stack.map((s) => deserializeCommand(s, context));
  const lastBad = built.lastIndexOf(null);
  return { commands: built.slice(lastBad + 1) as Command[], lost: lastBad + 1 };
}

/** `key`: `stateKey` of the slot that is now loaded. */
export function unpackHistory(stored: unknown, key: string, context: DeserializationContext): Unpacked {
  if (stored === undefined || stored === null) return { kind: 'none' };
  if (typeof stored !== 'object') return { kind: 'dropped', reason: 'unreadable' };
  const record = stored as Partial<StoredHistory>;
  const empty = !record.undoStack?.length && !record.redoStack?.length;
  if (record.format !== HISTORY_FORMAT || typeof record.key !== 'string') {
    return empty ? { kind: 'none' } : { kind: 'dropped', reason: 'old' };
  }
  if (!Array.isArray(record.undoStack) || !Array.isArray(record.redoStack)) return { kind: 'dropped', reason: 'unreadable' };
  if (empty) return { kind: 'none' };
  if (record.key !== key) return { kind: 'dropped', reason: 'mismatch' };
  const undo = rebuild(record.undoStack, context);
  const redo = rebuild(record.redoStack, context);
  return { kind: 'ok', undoStack: undo.commands, redoStack: redo.commands, lost: undo.lost + redo.lost };
}
