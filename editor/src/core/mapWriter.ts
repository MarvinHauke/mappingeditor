import type { MappingDocument, Header } from './documentModel.js'
import { decodeText, encodeText, trimName } from './text.js'

// The .MAP layout (Appendix A): 70-byte header, 70 rows x 10 little-endian words, 16 variables.
const FILE_LENGTH = 1502;
const HEADER_TEXT_LENGTH = 16;
const MAJOR_VERSION_OFFSET = 16;
const MINOR_VERSION_OFFSET = 17;
const FILE_NAME_OFFSET = 18;
const FILE_NAME_LENGTH = 12;
const RESERVED_OFFSET = 30;
const RESERVED_LENGTH = 40;
const ROWS_OFFSET = 70;
const ROW_COUNT = 70;
const ROW_LENGTH = 20;
const VARIABLES_OFFSET = 1470;
const VARIABLE_COUNT = 16;

/**
 * Writes a mapping as the bytes of a .MAP file. Bytes the editor does not interpret (filename
 * padding, header bytes 30-69, row words 6-9) are written as the model holds them, so a file
 * loaded and saved without edits comes back byte-identical. Throws an error naming the field
 * and value when a value does not fit its field.
 */
export function writeMap(document: MappingDocument): Uint8Array {
  const bytes = new Uint8Array(FILE_LENGTH);
  const view = new DataView(bytes.buffer);
  const header = document.header;

  bytes.set(encodeText(header.headerText.padEnd(HEADER_TEXT_LENGTH, '\0')).slice(0, HEADER_TEXT_LENGTH), 0);
  bytes[MAJOR_VERSION_OFFSET] = byte('Header major version', header.majorVersion);
  bytes[MINOR_VERSION_OFFSET] = byte('Header minor version', header.minorVersion);
  bytes.set(fileNameBytes(header), FILE_NAME_OFFSET);
  if (header.reserved?.length === RESERVED_LENGTH) {
    bytes.set(header.reserved, RESERVED_OFFSET);
  } else {
    bytes.fill(0xff, RESERVED_OFFSET, RESERVED_OFFSET + RESERVED_LENGTH);
  }

  if (document.rows.length !== ROW_COUNT) {
    throw new Error(`Rows: expected ${ROW_COUNT}, got ${document.rows.length}`);
  }
  document.rows.forEach((row, r) => {
    const name = `Row ${r.toString(16).toUpperCase().padStart(2, '0')}`;
    const words: [string, number][] = [
      ['source base', row.source.type.key],
      ['source function', row.source.function.key],
      ['source extra', row.source.extra.keyOrValue],
      ['destination base', row.destination.type.key],
      ['destination function', row.destination.function.key],
      ['destination extra', row.destination.extra.keyOrValue],
      ['word 6', row.unused1],
      ['word 7', row.unused2],
      ['word 8', row.unused3],
      ['word 9 (SPECIALS)', row.unused4],
    ];
    words.forEach(([field, value], w) => {
      view.setUint16(ROWS_OFFSET + r * ROW_LENGTH + w * 2, uint16(`${name} ${field}`, value), true);
    });
  });

  if (document.variables.length !== VARIABLE_COUNT) {
    throw new Error(`Variables: expected ${VARIABLE_COUNT}, got ${document.variables.length}`);
  }
  document.variables.forEach((variable, i) => {
    const name = `Variable ${String.fromCharCode(65 + i)}`;
    view.setUint16(VARIABLES_OFFSET + i * 2, uint16(name, variable.value), true);
  });

  return bytes;
}

/**
 * The filename bytes as read while they still read as the current name; otherwise the name as
 * the device writes it: the name (at most 11 characters), one 0x00, then spaces (0x20).
 */
function fileNameBytes(header: Header): Uint8Array {
  const asRead = header.fileNameBytes;
  if (asRead?.length === FILE_NAME_LENGTH && trimName(decodeText(asRead)) === header.fileName) {
    return asRead;
  }
  const out = new Uint8Array(FILE_NAME_LENGTH).fill(0x20);
  const name = encodeText(header.fileName).slice(0, FILE_NAME_LENGTH - 1);
  out.set(name, 0);
  out[name.length] = 0x00;
  return out;
}

function uint16(field: string, value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > 0xffff) {
    throw new Error(`${field}: ${value} is not a 16-bit value (0-65535)`);
  }
  return value;
}

function byte(field: string, value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > 0xff) {
    throw new Error(`${field}: ${value} is not a byte (0-255)`);
  }
  return value;
}
