// The check of an uploaded JSON mapping (plan 0001, Decision 3): the shape the editor writes
// (header string, mappings, placeholderBytes) and the old one (header object, rows with
// source/destination). It checks types and ranges only; every field is optional, and unknown
// fields are allowed. Words are 0-65535 so that values the editor does not know survive.

const word = { type: 'integer', minimum: 0, maximum: 0xffff };
const byte = { type: 'integer', minimum: 0, maximum: 0xff };
const text = { type: 'string' };
const triplet = { type: 'object', properties: { type: word, function: word, extra: word } };
const indexedTexts = { type: 'object', additionalProperties: text };

export const mappingJsonSchema = {
  type: 'object',
  properties: {
    header: {
      anyOf: [
        text,
        { type: 'object', properties: { headerText: text, majorVersion: byte, minorVersion: byte, fileName: text } },
      ],
    },
    versionMajor: byte,
    versionMinor: byte,
    filename: text,
    placeholderBytes: { type: 'array', items: byte },
    mappings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          sourceType: word, sourceFunction: word, sourceFunctionExtra: word,
          destinationType: word, destinationFunction: word, destinationFunctionExtra: word,
          unused1: word, unused2: word, unused3: word, unused4: word,
        },
      },
    },
    rows: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          source: triplet, destination: triplet,
          unused1: word, unused2: word, unused3: word, unused4: word,
        },
      },
    },
    variables: {
      type: 'array',
      items: { anyOf: [word, { type: 'object', properties: { value: word } }] },
    },
    editorMetadata: {
      type: 'object',
      properties: { rowComments: indexedTexts, rowColors: indexedTexts, globalComment: text },
    },
  },
} as const;
