import Ajv from 'ajv'
import { MappingDocument } from './documentModel.js'
import { EMPTY_KEY } from './dataModel.js'
import { decodeRow, ReadReport } from './parsers.js'
import { writeMap } from './mapWriter.js'
import { mappingJsonSchema } from './jsonSchema.js'
import { RESERVED_LENGTH, ROW_COUNT } from './mapLayout.js'
import type { Annotations } from './annotations.js'

export interface JsonReadResult {
  document: MappingDocument;
  annotations: Annotations;
  /** One line per value the reader did not know or left out; known values are kept as read. */
  warnings: string[];
  /** Lines for the log only, as readMap's (operand FF = 168). */
  notes: string[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

let validate: ReturnType<Ajv['compile']> | null = null;
const MAX_ERRORS_SHOWN = 5;

/**
 * Reads the editor's JSON (today's shape or the old one) into a mapping and its Annotations.
 * Row words go through the same decoder as readMap, so unknown values are kept and reported.
 * Fewer than 70 rows give a full mapping, the missing rows empty. Throws an error naming the
 * field and value when the text is not JSON or does not pass the schema check.
 */
export function readJson(text: string): JsonReadResult {
  let j: Json;
  try {
    j = JSON.parse(text);
  } catch (error) {
    throw new Error(`The file is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  validate ??= new Ajv({ allErrors: true }).compile(mappingJsonSchema);
  if (!validate(j)) {
    const errors = validate.errors ?? [];
    const details = errors.slice(0, MAX_ERRORS_SHOWN)
      .map((e) => `${e.instancePath || '/'}: ${e.message}${e.instancePath ? ` (value: ${JSON.stringify(valueAt(j, e.instancePath))})` : ''}`)
      .join('; ');
    const more = errors.length > MAX_ERRORS_SHOWN ? ` (+${errors.length - MAX_ERRORS_SHOWN} more)` : '';
    throw new Error(`The JSON file does not match the mapping format: ${details}${more}. Export the mapping again from the editor, or fix the named fields.`);
  }

  const report = new ReadReport();
  const { document, annotations } = fromJsonObject(j, report);
  return { document, annotations, warnings: report.warnings, notes: report.notes() };
}

/**
 * Writes a mapping and its Annotations as the editor's JSON (the shape is unchanged by plan 0001).
 * The Annotations go into `editorMetadata`, written only when there is one. Throws an error
 * naming the field and value, as writeMap does, when a value does not fit its field.
 */
export function writeJson(document: MappingDocument, annotations: Annotations): string {
  writeMap(document); // the same field checks, so a bad value fails at export, not at the next import
  return JSON.stringify(toJsonObject(document, annotations), null, 2);
}

// The JSON shape, one function each way: every JSON field name lives in toJsonObject and
// fromJsonObject (and the schema check), so a later switch to other names changes only these.

function toJsonObject(document: MappingDocument, annotations: Annotations): Record<string, unknown> {
  const header = document.header;
  const json: Record<string, unknown> = {
    header: header.headerText,
    versionMajor: header.majorVersion,
    versionMinor: header.minorVersion,
    filename: header.fileName,
    placeholderBytes: Array.from(header.reserved),
    mappings: document.rows.map((row) => ({
      sourceType: row.source.type.key,
      sourceFunction: row.source.function.key,
      sourceFunctionExtra: row.source.extra.keyOrValue,
      destinationType: row.destination.type.key,
      destinationFunction: row.destination.function.key,
      destinationFunctionExtra: row.destination.extra.keyOrValue,
      unused1: row.unused1,
      unused2: row.unused2,
      unused3: row.unused3,
      unused4: row.unused4,
    })),
    variables: document.variables.map((variable) => variable.value),
  };

  const metadata: Record<string, unknown> = {};
  if (Object.keys(annotations.rowColors).length > 0) metadata.rowColors = annotations.rowColors;
  if (Object.keys(annotations.rowComments).length > 0) metadata.rowComments = annotations.rowComments;
  if (annotations.globalComment) metadata.globalComment = annotations.globalComment;
  if (Object.keys(metadata).length > 0) json.editorMetadata = metadata;
  return json;
}

/** Today's shape (header string, mappings) and the old one (header object, rows with source/destination). */
function fromJsonObject(j: Json, report: ReadReport): { document: MappingDocument; annotations: Annotations } {
  const warnings = report.warnings;
  const document = new MappingDocument();
  const header = document.header;

  const old = j.header && typeof j.header === 'object';
  const h = old
    ? { text: j.header.headerText, major: j.header.majorVersion, minor: j.header.minorVersion, name: j.header.fileName }
    : { text: j.header, major: j.versionMajor, minor: j.versionMinor, name: j.filename };
  if (typeof h.text === 'string') header.headerText = h.text;
  if (typeof h.major === 'number') header.majorVersion = h.major;
  if (typeof h.minor === 'number') header.minorVersion = h.minor;
  if (typeof h.name === 'string') header.fileName = h.name;
  if (Array.isArray(j.placeholderBytes)) {
    if (j.placeholderBytes.length === RESERVED_LENGTH) {
      header.reserved = new Uint8Array(j.placeholderBytes);
    } else {
      warnings.push(`JSON: placeholderBytes has ${j.placeholderBytes.length} bytes, expected ${RESERVED_LENGTH}; header bytes 30-69 written as for a new mapping`);
    }
  }

  const rows: Json[] = Array.isArray(j.mappings) ? j.mappings : Array.isArray(j.rows) ? j.rows : [];
  if (rows.length > ROW_COUNT) warnings.push(`JSON: ${rows.length} rows, rows after ${ROW_COUNT} ignored`);
  rows.slice(0, ROW_COUNT).forEach((row, i) => {
    if (!row) return;
    const words = [
      row.source?.type ?? row.sourceType,
      row.source?.function ?? row.sourceFunction,
      row.source?.extra ?? row.sourceFunctionExtra,
      row.destination?.type ?? row.destinationType,
      row.destination?.function ?? row.destinationFunction,
      row.destination?.extra ?? row.destinationFunctionExtra,
      row.unused1, row.unused2, row.unused3, row.unused4,
    ];
    document.rows[i] = decodeRow(words.map((w, k) => (typeof w === 'number' ? w : NEW_ROW_WORDS[k])), i, report, header);
  });

  if (Array.isArray(j.variables)) {
    j.variables.slice(0, document.variables.length).forEach((v: Json, i: number) => {
      document.variables[i].value = typeof v === 'number' ? v : v.value ?? document.variables[i].value;
    });
  }

  const meta = j.editorMetadata ?? {};
  const annotations: Annotations = {
    rowComments: byRow(meta.rowComments, 'row comment', warnings),
    rowColors: byRow(meta.rowColors, 'row colour', warnings),
    globalComment: typeof meta.globalComment === 'string' ? meta.globalComment : '',
  };
  return { document, annotations };
}

/** A missing word is what a new row holds (plan 0001, Decision 5). */
const NEW_ROW_WORDS = [EMPTY_KEY, EMPTY_KEY, EMPTY_KEY, EMPTY_KEY, EMPTY_KEY, EMPTY_KEY, 0xffff, 0xffff, 0xffff, 0];

function byRow(texts: Record<string, string> | undefined, what: string, warnings: string[]): Record<number, string> {
  const out: Record<number, string> = {};
  for (const [key, value] of Object.entries(texts ?? {})) {
    const row = Number(key);
    if (Number.isInteger(row) && row >= 0 && row < ROW_COUNT) out[row] = value;
    else warnings.push(`JSON: ${what} for row "${key}" ignored (rows are 0-${ROW_COUNT - 1})`);
  }
  return out;
}

function valueAt(j: Json, pointer: string): unknown {
  return pointer.split('/').slice(1).reduce((v, key) => v?.[key.replace(/~1/g, '/').replace(/~0/g, '~')], j);
}
