/**
 * One import as one undo step (plan 0001, Decision 18): the mapping and its Annotations before and
 * after, put into the live mapping in place. A mark's paste and empty use it too (plan 0012).
 */

import type { Command, CommandMetadata, SerializedCommand } from './Command';
import { importMapping, type MappingWithAnnotations } from '@/core';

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

export class ImportMappingCommand implements Command {
  private before: MappingWithAnnotations;
  private after: MappingWithAnnotations;
  private timestamp: number;

  constructor(
    private target: ImportTarget,
    after: MappingWithAnnotations,
    private description: string,
    private affectedRows: number[],
  ) {
    this.timestamp = Date.now();
    this.before = copyMapping(target.read());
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
    return this.description;
  }

  getMetadata(): CommandMetadata {
    return {
      timestamp: this.timestamp,
      type: 'ImportMappingCommand',
      affectedRows: this.affectedRows,
      description: this.description,
    };
  }

  // Metadata only: the undo stacks are not restored after a reload (useActionHistory.initialize),
  // so this command has no fromJSON; a stored one is skipped as an unknown type.
  toJSON(): SerializedCommand {
    return {
      type: 'ImportMappingCommand',
      metadata: this.getMetadata(),
      payload: { description: this.description, affectedRows: this.affectedRows },
    };
  }
}
