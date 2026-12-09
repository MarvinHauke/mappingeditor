/**
 * Command to set/clear row background color
 */

import type { Command, CommandMetadata, SerializedCommand, DeserializationContext } from './Command';
import { rowNumber } from '../services/rowWords';
import { ROW_COLORS } from '../constants/colors';

export class SetRowColorCommand implements Command {
  private oldColor: string | null;
  private timestamp = Date.now();

  constructor(
    private rowIndex: number,
    private newColor: string | null,
    private rowColors: Map<number, string>
  ) {
    // Capture current state during construction
    this.oldColor = rowColors.get(rowIndex) ?? null;
  }

  execute(): void {
    if (this.newColor === null) {
      this.rowColors.delete(this.rowIndex);
    } else {
      this.rowColors.set(this.rowIndex, this.newColor);
    }
  }

  undo(): void {
    if (this.oldColor === null) {
      this.rowColors.delete(this.rowIndex);
    } else {
      this.rowColors.set(this.rowIndex, this.oldColor);
    }
  }

  getDescription(): string {
    if (this.newColor === null) {
      return `Clear color for row ${rowNumber(this.rowIndex)}`;
    }
    // A toolbar colour by its name ("red"), not its rgba value
    const name = ROW_COLORS.find((c) => c.value === this.newColor)?.name ?? this.newColor;
    return `Set row ${rowNumber(this.rowIndex)} color to ${name}`;
  }

  getMetadata(): CommandMetadata {
    return {
      timestamp: this.timestamp,
      type: 'SetRowColorCommand',
      affectedRows: [this.rowIndex],
      description: this.getDescription()
    };
  }

  toJSON(): SerializedCommand {
    return {
      type: 'SetRowColorCommand',
      metadata: this.getMetadata(),
      payload: {
        rowIndex: this.rowIndex,
        newColor: this.newColor,
        oldColor: this.oldColor
      }
    };
  }

  static fromJSON(
    payload: unknown,
    context: DeserializationContext
  ): SetRowColorCommand {
    const p = payload as {
      rowIndex: number;
      newColor: string | null;
      oldColor: string | null;
    };

    const cmd = new SetRowColorCommand(
      p.rowIndex,
      p.newColor,
      context.rowColors
    );

    // Restore captured old state
    cmd.oldColor = p.oldColor;

    return cmd;
  }
}
