import { computed, type Ref, type ComputedRef } from 'vue';
import { SOURCE_BASE, DESTINATION_BASE, rangeNumber } from '@/core';
import { operandVariables } from '../services/rowWords';
import { targetOf } from '../services/rowValues';

/**
 * Interfaces for reactive document structure (Vue unwraps class instances)
 */
interface TypeLike {
  key: number;
  abbr: string;
  description: string;
}

interface ExtraLike {
  keyOrValue: number;
  abbr: string;
  description: string;
}

interface SourceLike {
  type: TypeLike;
  function: TypeLike;
  extra: ExtraLike;
}

interface DestinationLike {
  type: TypeLike;
  function: TypeLike;
  extra: ExtraLike;
}

interface RowLike {
  index: number;
  source: SourceLike;
  destination: DestinationLike;
  channel: number;
  minValue: number;
  maxValue: number;
  offset: number;
}

interface MappingDocumentLike {
  rows: RowLike[];
}

/**
 * Information about how a single variable (A-P) is used in the mapping
 */
export interface VariableUsageInfo {
  index: number;           // 0-15 (A-P)
  name: string;            // A-P
  isUsed: boolean;         // Read OR written
  isRead: boolean;         // Used as Variable source in read mode, or Calc/Skip parameter
  isWritten: boolean;      // Used as SetVar destination or Variable source in write/fader mode
  readByRows: number[];    // Row indices that read this variable
  writtenByRows: number[]; // Row indices that write to this variable (SetVar dest or Variable source fader)
  lastWriteRow: number | null; // Most recent write (highest row index)
  lastWriteValue: number | null; // Statically known write value (from fader), null if dynamic (SetVar)
}

export interface UseVariableUsageReturn {
  variableUsage: ComputedRef<VariableUsageInfo[]>;
  isVariableUsed: (index: number) => boolean;
  getVariableReaders: (index: number) => number[];
  getVariableWriters: (index: number) => number[];
}

/**
 * Composable for tracking variable usage across all mapping rows
 *
 * Detects:
 * - Variable source reads (source type 9)
 * - Operand reads (CALC/SKIP sources, SKIP and CALC destinations; decoded by the core)
 * - SetVar destination writes (destination type 8)
 *
 * @param mappingDocument - Reactive reference to the mapping document
 * @returns Object with variable usage information and helper functions
 */
export function useVariableUsage(
  mappingDocument: Ref<MappingDocumentLike>
): UseVariableUsageReturn {

  const variableUsage = computed(() => {
    const usage: VariableUsageInfo[] = [];

    // Initialize all 16 variables (A-P)
    for (let i = 0; i < 16; i++) {
      usage[i] = {
        index: i,
        name: String.fromCharCode(65 + i), // A-P
        isUsed: false,
        isRead: false,
        isWritten: false,
        readByRows: [],
        writtenByRows: [],
        lastWriteRow: null,
        lastWriteValue: null
      };
    }

    // Scan all 70 rows for variable usage
    mappingDocument.value.rows.forEach((row, rowIndex) => {
      // Check for Variable source - distinguish read vs write mode
      // extra === 0: read (pass value from variable/row)
      // extra 1-4096: write (set variable/row to value 0-4095)
      // extra === EMPTY_KEY: unset/default (neither read nor write)
      if (row.source.type.key === SOURCE_BASE.VAR) {
        // The variable from the core (a row reference isn't one); the mode from the VAR range rule:
        // SRC reads, a fader value writes, empty only refers to it
        const target = targetOf('source', row.source);
        if (target?.kind === 'variable') {
          const varIdx = target.index;
          const n = rangeNumber('var', row.source.extra.keyOrValue);
          if (n?.kind === 'pass') {
            usage[varIdx].isRead = true;
            usage[varIdx].isUsed = true;
            if (!usage[varIdx].readByRows.includes(rowIndex)) {
              usage[varIdx].readByRows.push(rowIndex);
            }
          } else if (n?.kind === 'value') {
            usage[varIdx].isWritten = true;
            usage[varIdx].isUsed = true;
            if (!usage[varIdx].writtenByRows.includes(rowIndex)) {
              usage[varIdx].writtenByRows.push(rowIndex);
            }
            const currentLast = usage[varIdx].lastWriteRow;
            if (currentLast === null || rowIndex > currentLast) {
              usage[varIdx].lastWriteRow = rowIndex;
              usage[varIdx].lastWriteValue = n.number;
            }
          } else {
            // Empty (or unreadable): unconfigured but the variable is still referenced
            usage[varIdx].isUsed = true;
          }
        }
      }

      // Operand reads, decoded by the core: CALC/SKIP sources, SKIP and CALC destinations
      const operandWords: number[] = [];
      if (row.source.type.key === SOURCE_BASE.CALC || row.source.type.key === SOURCE_BASE.SKIP) {
        operandWords.push(row.source.extra.keyOrValue);
      }
      if (row.destination.type.key === DESTINATION_BASE.SKIP || row.destination.type.key === DESTINATION_BASE.CALC) {
        operandWords.push(row.destination.extra.keyOrValue);
      }
      operandWords.flatMap(operandVariables).forEach((varIdx) => {
        usage[varIdx].isRead = true;
        usage[varIdx].isUsed = true;
        if (!usage[varIdx].readByRows.includes(rowIndex)) {
          usage[varIdx].readByRows.push(rowIndex);
        }
      });

      // Check for SetVar destination (writes)
      if (row.destination.type.key === DESTINATION_BASE.SETV) {
        const target = targetOf('destination', row.destination);
        const varIdx = target?.kind === 'variable' ? target.index : -1;
        if (varIdx >= 0) {
          usage[varIdx].isWritten = true;
          usage[varIdx].isUsed = true;
          if (!usage[varIdx].writtenByRows.includes(rowIndex)) {
            usage[varIdx].writtenByRows.push(rowIndex);
          }
          // Track last write (highest row index)
          const currentLast = usage[varIdx].lastWriteRow;
          if (currentLast === null || rowIndex > currentLast) {
            usage[varIdx].lastWriteRow = rowIndex;
            // SetVar destination value is dynamic (depends on source), mark unknown
            usage[varIdx].lastWriteValue = null;
          }
        }
      }
    });

    return usage;
  });

  const isVariableUsed = (index: number): boolean => {
    return variableUsage.value[index]?.isUsed ?? false;
  };

  const getVariableReaders = (index: number): number[] => {
    return variableUsage.value[index]?.readByRows ?? [];
  };

  const getVariableWriters = (index: number): number[] => {
    return variableUsage.value[index]?.writtenByRows ?? [];
  };

  return {
    variableUsage,
    isVariableUsed,
    getVariableReaders,
    getVariableWriters
  };
}
