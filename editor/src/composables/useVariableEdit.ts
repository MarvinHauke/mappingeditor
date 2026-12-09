import type { MappingDocument } from '@/core';
import { SetVariableValueCommand, type Command, type CommandResult } from '../commands';
import { showHelpError } from './useHelpLine';

/** A variable's start value, typed in the Variables panel: one undo step; nothing when it is unchanged. */
export function useVariableEdit(doc: () => MappingDocument, executeCommand: (cmd: Command) => CommandResult) {
  function setVariableValue(index: number, value: number): void {
    if (doc().variables[index].value === value) return;
    const result = executeCommand(new SetVariableValueCommand(index, value, doc()));
    if (!result.success) showHelpError(result.error ?? 'Not stored');
  }
  return { setVariableValue };
}
