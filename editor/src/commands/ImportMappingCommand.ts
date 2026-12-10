/**
 * One import as one undo step (plan 0001, Decision 18): the mapping and its Annotations before and
 * after, put into the live mapping in place. A mark's paste and empty use it too (plan 0012).
 */

import type { Command, CommandMetadata, SerializedCommand, DeserializationContext } from './Command';
import { resolveRows } from '../services/rowWords';
import { importMapping, readMap, writeMap, type MappingWithAnnotations } from '@/core';

/**
 * The live mapping an import changes. `write` puts a state into it in place (the document object,
 * the comment record and the colour Map are kept, other undo commands hold them).
 */
export interface ImportTarget {
  read(): MappingWithAnnotations;
  write(state: MappingWithAnnotations): void;
}

/** A copy of a mapping and its Annotations, through the core's whole-file import. */
export function copyMapping(state: MappingWithAnnotations): MappingWithAnnotations {
  const { document, annotations } = importMapping(state, state,
    { kind: 'whole-file', rowComments: true, rowColors: true, globalComment: true });
  return { document, annotations };
}

/** A state as data: the .MAP bytes (base64) and the Annotations; throws when writeMap refuses a value. */
interface StoredState {
  mapBytes: string;
  annotations: MappingWithAnnotations['annotations'];
}

function storeState(state: MappingWithAnnotations): StoredState {
  const bytes = writeMap(state.document);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return { mapBytes: btoa(binary), annotations: state.annotations };
}

function loadState(stored: StoredState): MappingWithAnnotations {
  const binary = atob(stored.mapBytes);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return { document: readMap(bytes).document, annotations: stored.annotations };
}

export class ImportMappingCommand implements Command {
  private before: MappingWithAnnotations;
  private after: MappingWithAnnotations;
  private timestamp: number;

  constructor(
    private target: ImportTarget,
    after: MappingWithAnnotations,
    private description: string,
    private affectedRows: number[],
    before?: MappingWithAnnotations,
  ) {
    this.timestamp = Date.now();
    this.before = copyMapping(before ?? target.read());
    this.after = copyMapping(after);
  }

  // A copy each time, so later edits of the live rows never reach the stored states
  execute(): void {
    this.target.write(copyMapping(this.after));
  }

  undo(): void {
    this.target.write(copyMapping(this.before));
  }

  getDescription(): string {
    return resolveRows(this.description);
  }

  getMetadata(): CommandMetadata {
    return {
      timestamp: this.timestamp,
      type: 'ImportMappingCommand',
      affectedRows: this.affectedRows,
      description: this.getDescription(),
    };
  }

  // Both states go as .MAP bytes plus Annotations (what a slot saves), so a stored history can undo
  // and redo an import after a reload (the stored mapping is read back through the core's readMap)
  toJSON(): SerializedCommand {
    return {
      type: 'ImportMappingCommand',
      metadata: this.getMetadata(),
      payload: {
        description: this.description,
        affectedRows: this.affectedRows,
        before: storeState(this.before),
        after: storeState(this.after),
      },
    };
  }

  static fromJSON(payload: unknown, context: DeserializationContext): ImportMappingCommand {
    const p = payload as { description: string; affectedRows: number[]; before: StoredState; after: StoredState };
    if (!context.importTarget) throw new Error('no import target');
    return new ImportMappingCommand(context.importTarget, loadState(p.after), p.description, p.affectedRows, loadState(p.before));
  }
}
