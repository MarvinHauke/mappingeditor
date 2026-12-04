import * as docModel from './documentModel.js'
import { describeTriplet, choicesFor, type Version, type Side, type FieldName, type TripletMeaning } from './lookup.js'
import { decodeText, trimName } from './text.js'
import { EMPTY_LABEL } from './bases.js'
import {
  FILE_LENGTH, HEADER_LENGTH, HEADER_TEXT_LENGTH, MAJOR_VERSION_OFFSET, MINOR_VERSION_OFFSET, FILE_NAME_OFFSET,
  FILE_NAME_LENGTH, RESERVED_OFFSET, RESERVED_LENGTH, ROWS_OFFSET, ROW_COUNT, ROW_WORDS, ROW_LENGTH,
  VARIABLES_OFFSET, VARIABLE_COUNT, PARTIAL_FLAG_OFFSET, PARTIAL_FLAG, PARTIAL_FIRST_ROW_OFFSET,
  PARTIAL_LAST_ROW_OFFSET,
} from './mapLayout.js'


export interface MapReadResult {
  document: docModel.MappingDocument;
  /** One line per value the reader did not know; the value itself is kept in the document. */
  warnings: string[];
  /** Lines for the log only: what the NerdSEQ does with a value on its own (operand FF = 168). */
  notes: string[];
}

/** What reading rows reports: warnings for unknown values, and the operand FF halves found. */
export class ReadReport {
  public readonly warnings: string[] = [];
  private readonly ffOperands: { row: number; halves: string[] }[] = [];

  public operandFF(row: number, halves: string[]): void {
    this.ffOperands.push({ row, halves });
  }

  /** Decision 13: one log line per file for every operand FF. */
  public notes(): string[] {
    const tail = ' = constant 168 on the NerdSEQ (older editors wrote this for an empty operand)';
    if (this.ffOperands.length === 0) return [];
    if (this.ffOperands.length === 1) {
      const { row, halves } = this.ffOperands[0];
      const what = halves.length === 1 ? 'operand ' + halves[0] + ' is FF' : 'operands A and B are FF';
      return ['Row ' + hexRow(row) + ': ' + what + tail];
    }
    return ['Rows ' + this.ffOperands.map((f) => hexRow(f.row)).join(', ') + ': an operand is FF' + tail];
  }
}

export class MappingDocumentParser {

  /** Reads a .MAP file and reports what it did not know. Throws on a file too short to read. */
  public static parseWithWarnings(buffer: Uint8Array): MapReadResult {
    const report = new ReadReport();
    const document = MappingDocumentParser.parse(buffer, report);
    return { document, warnings: report.warnings, notes: report.notes() };
  }

  /** `report` collects one line per value the reader did not know (the value is kept). */
  public static parse(buffer: Uint8Array, report: ReadReport = new ReadReport()): docModel.MappingDocument {
    const warnings = report.warnings;
    try {

      if (buffer.length < FILE_LENGTH) {
        throw new Error(`File too short: ${buffer.length} bytes, expected ${FILE_LENGTH}`);
      }

      const document = new docModel.MappingDocument();

      // Parse header
      const headerData = buffer.slice(0, HEADER_LENGTH);
      document.header = HeaderParser.parse(headerData);
      const partial = partialFileWarning(buffer);
      if (partial) warnings.push(partial);

      // Parse rows
      const rowsData = buffer.slice(ROWS_OFFSET, VARIABLES_OFFSET);
      document.rows = RowsParser.parse(rowsData, report, document.header);

      // Parse variables
      const variablesData = buffer.slice(VARIABLES_OFFSET);
      document.variables = VariablesParser.parse(variablesData);


      return document;
    } catch (error) {
      throw new Error(`Binary file parsing failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

const hexRow = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');

/** Decision 19: the warning for a file flagged partial (Appendix A bytes 30-32), or null. */
function partialFileWarning(buffer: Uint8Array): string | null {
  if (buffer[PARTIAL_FLAG_OFFSET] !== PARTIAL_FLAG) return null;
  const first = buffer[PARTIAL_FIRST_ROW_OFFSET];
  const last = buffer[PARTIAL_LAST_ROW_OFFSET];
  const range = `${hexRow(first)}–${hexRow(last)}`;
  const maxRow = ROW_COUNT - 1;
  if (first > maxRow || last > maxRow) {
    return `This file is partial, but its row range ${range} is not 00–${hexRow(maxRow)}: on the NerdSEQ it only replaces rows, without variables or name.`;
  }
  return `This file is partial: on the NerdSEQ it only replaces rows ${range}, without variables or name.`;
}

/**
 * One mapping row from its 10 words, as the .MAP reader decodes it; the JSON reader uses it too.
 * `version` is the mapping's (I2C extras below 3.03 are described as the device converts them).
 */
export function decodeRow(words: ArrayLike<number>, rowIndex: number, report: ReadReport, version: Version): docModel.Row {
  return RowParser.parse(Uint16Array.from(words), rowIndex, report, version);
}

class HeaderParser {
  public static parse(buffer: Uint8Array): docModel.Header {
    const header = new docModel.Header();

    header.headerText = trimName(decodeText(buffer.slice(0, HEADER_TEXT_LENGTH))); // remove trailing nulls and spaces
    header.majorVersion = buffer[MAJOR_VERSION_OFFSET];
    header.minorVersion = buffer[MINOR_VERSION_OFFSET];
    // Keep the 12 filename bytes as read; the writer uses them while the name is unchanged
    header.fileNameBytes = buffer.slice(FILE_NAME_OFFSET, FILE_NAME_OFFSET + FILE_NAME_LENGTH);
    header.fileName = trimName(decodeText(header.fileNameBytes)); // remove trailing nulls and spaces
    header.variant = ''; // variant is not encoded in the file yet
    // Keep header bytes 30-69 as read
    header.reserved = buffer.slice(RESERVED_OFFSET, RESERVED_OFFSET + RESERVED_LENGTH);

    return header;
  }
}

class RowsParser {
  public static parse(buffer: Uint8Array, report: ReadReport, version: Version): docModel.Row[] {
    const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    const rows: docModel.Row[] = new Array<docModel.Row>(ROW_COUNT);
    for (let rowIndex = 0; rowIndex < ROW_COUNT; rowIndex++) {
      // Words are little-endian by the file format, whatever the host's byte order
      const words = Uint16Array.from({ length: ROW_WORDS }, (_, w) => view.getUint16(rowIndex * ROW_LENGTH + w * 2, true));
      rows[rowIndex] = RowParser.parse(words, rowIndex, report, version);
    }
    return rows;
  }
}

class RowParser {
  /** One row from its 10 words: source (0-2), destination (3-5), words 6-9 kept as read. */
  public static parse(words: Uint16Array, rowIndex: number, report: ReadReport, version: Version): docModel.Row {
    const row = new docModel.Row(rowIndex);

    const source = describeSide('source', words, 0, rowIndex, report, version);
    const destination = describeSide('destination', words, 3, rowIndex, report, version);
    row.source = new docModel.Source(
      new docModel.SourceType(words[0], source.base.label, describedText(source.base)),
      new docModel.SourceFunction(words[1], source.function.label, describedText(source.function)),
      new docModel.SourceExtra(words[2], source.extra.label, describedText(source.extra)));
    row.destination = new docModel.Destination(
      new docModel.DestinationType(words[3], destination.base.label, describedText(destination.base)),
      new docModel.DestinationFunction(words[4], destination.function.label, describedText(destination.function)),
      new docModel.DestinationExtra(words[5], destination.extra.label, describedText(destination.extra)));

    // Words 6-9 as read; the device ignores 6-8 and clears word 9 (SPECIALS) on load
    row.unused1 = words[6];
    row.unused2 = words[7];
    row.unused3 = words[8];
    row.unused4 = words[9];

    return row;
  }
}

/** The model's description: the long name; an empty field keeps the editor's "----". */
function describedText(field: { empty: boolean; longName: string }): string {
  return field.empty ? EMPTY_LABEL : field.longName;
}

/**
 * Describes one side of a row from the lookup tables (plan 0002 step 3) and reports what it did
 * not know: one warning for the first unknown field. An extra stored under a function that takes
 * none is kept without a warning: the device ignores it and clamps it on the next edit (Appendix A).
 */
function describeSide(side: Side, words: Uint16Array, at: number, rowIndex: number, report: ReadReport, version: Version): TripletMeaning {
  const triplet = { base: words[at], function: words[at + 1], extra: words[at + 2] };
  const meaning = describeTriplet(side, triplet, version);
  const fields: FieldName[] = ['base', 'function', 'extra'];
  const first = fields.find((f) => !meaning[f].known);
  const extraChoices = choicesFor(side, 'extra', { base: triplet.base, function: triplet.function });
  const extraTakesNone = first === 'extra' && meaning.function.known && !meaning.function.empty && extraChoices.kind === 'none';
  if (first && !extraTakesNone) {
    const of = first === 'base' || !meaning.base.known ? '' : ' of base ' + meaning.base.label;
    report.warnings.push('Row ' + hexRow(rowIndex) + ': unknown ' + side + ' ' + first + ' ' + meaning[first].value + of + ', kept as read');
  }
  const operands = extraChoices.kind === 'packed' && extraChoices.packing === 'operands';
  const ff = operands
    ? (meaning.extra.parts ?? []).map((part, i) => (part.value === 0xff ? (i === 0 ? 'A' : 'B') : '')).filter(Boolean) : [];
  if (ff.length) report.operandFF(rowIndex, ff);
  return meaning;
}

class VariablesParser {
  public static parse(buffer: Uint8Array): docModel.Variable[] {
    const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);

    const variables: docModel.Variable[] = new Array<docModel.Variable>(VARIABLE_COUNT);

    for (let index = 0; index < VARIABLE_COUNT; index++) {
      const varName = `Variable ${String.fromCharCode(65 + index)}`;
      const varValue = view.getUint16(index * 2, true); // little-endian by the file format
      const variable = new docModel.Variable(varName, varValue);
      variables[index] = variable;
    }

    return variables;
  }
}




