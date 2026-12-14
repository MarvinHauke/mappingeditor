// The core's front door (plan 0001, Decision 9): the app imports only from '@/core'.
// Plain TypeScript: no Vue, no DOM, no Web MIDI, no logging (Decisions 1, 2, 10).

import { MappingDocumentParser, type MapReadResult } from './parsers';

export * from './documentModel';
export type { MapReadResult } from './parsers';
export type { Annotations } from './annotations';
export { writeMap } from './mapWriter';
export { ROW_COUNT, EMPTY_KEY } from './mapLayout';
export { hexRow, type RowName } from './rowName';
export { columnOf, fieldOfColumn } from './columns';
export {
  tripletOf, type TripletWordsView,
  describeRow, describeTriplet, choicesFor, packExtra, unpackExtra, defaultI2cAddress, operandOf, operandGroups,
  type Operand, type OperandKind, type OperandGroup, type RangeRule, listFolds, type ListFold,
  type Side, type FieldName, type Version, type Triplet, type Reference, type Entry, type PartMeaning,
  type FieldMeaning, type TripletMeaning, type RowMeaning, type Choices, type Packing,
} from './lookup';
export { fieldHelp, pickHelp, operandHelp, scalingOf } from './fieldHelp';
export { manualLink } from './manualLink';
export { setField } from './setField';
export { stepField } from './stepField';
export { halfSentence } from './sentence';
export { listeningRows } from './listeningRows';
export { skipOf, skipHolds, type Skip, type SkipCondition } from './skip';
export { calcResult } from './calcResult';
export { noteName } from './noteName';
export { copyBlock, pasteBlock, emptyBlock, deleteRows, PasteFitError, RowsInUseError, type Mark, type Block, type BlockResult } from './blocks';
export { cellText, type CellText, type CellValue } from './cellText';
export { usesOf, type Uses, type DocumentUses } from './uses';
export { editPackedExtra, partBoxes, typedPart, type PartBox } from './packedEdit';
export { referencesOf, moveRowReferences, type RowReferences } from './references';
export {
  learnedExtra, rangeWord, rangeNumber, rangeLimits, fitExtra, numberBox, typedExtra,
  type NumberBox, type LearnMessage, type MidiPort, type RangeNumber,
} from './fieldRules';
export { SOURCE_BASE, DESTINATION_BASE, MIDI_LEARN_FUNCTION, EMPTY_LABEL } from './bases';
export { readJson, writeJson, type JsonReadResult } from './jsonFormat';
export { toHtml, toMarkdown } from './textExport';
export {
  importMapping, isEmptyMapping, isRowInUse,
  type MappingWithAnnotations, type ImportChoice, type ImportResult,
  type RowWordsView,
} from './importMapping';

/**
 * Reads the bytes of a .MAP file into a mapping. Values the editor does not know are kept as read
 * and listed in `warnings`. Throws an error naming the size when the file is too short to read.
 */
export function readMap(bytes: Uint8Array): MapReadResult {
  return MappingDocumentParser.parseWithWarnings(bytes);
}
