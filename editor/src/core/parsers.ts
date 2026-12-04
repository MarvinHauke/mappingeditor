import * as docModel from './documentModel.js'
import * as dataModel from './dataModel.js'
import { decodeText, trimName } from './text.js'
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
}

export class MappingDocumentParser {

  /** Reads a .MAP file and reports what it did not know. Throws on a file too short to read. */
  public static parseWithWarnings(buffer: Uint8Array): MapReadResult {
    const warnings: string[] = [];
    const document = MappingDocumentParser.parse(buffer, warnings);
    return { document, warnings };
  }

  /** `warnings` collects one line per value the reader did not know (the value is kept). */
  public static parse(buffer: Uint8Array, warnings: string[] = []): docModel.MappingDocument {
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
      document.rows = RowsParser.parse(rowsData, warnings);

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

/** One mapping row from its 10 words, as the .MAP reader decodes it; the JSON reader uses it too. */
export function decodeRow(words: ArrayLike<number>, rowIndex: number, warnings: string[]): docModel.Row {
  return RowParser.parse(Uint16Array.from(words), rowIndex, warnings);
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
  public static parse(buffer: Uint8Array, warnings: string[]): docModel.Row[] {
    const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    const rows: docModel.Row[] = new Array<docModel.Row>(ROW_COUNT);
    for (let rowIndex = 0; rowIndex < ROW_COUNT; rowIndex++) {
      // Words are little-endian by the file format, whatever the host's byte order
      const words = Uint16Array.from({ length: ROW_WORDS }, (_, w) => view.getUint16(rowIndex * ROW_LENGTH + w * 2, true));
      rows[rowIndex] = RowParser.parse(words, rowIndex, warnings);
    }
    return rows;
  }
}

class RowParser {
  /** One row from its 10 words: source (0-2), destination (3-5), words 6-9 kept as read. */
  public static parse(words: Uint16Array, rowIndex: number, warnings: string[]): docModel.Row {
    const row = new docModel.Row(rowIndex);

    // The tables list the empty base (0xFFFF), so an empty row needs no case of its own
    row.source = SourceParser.parse(words.slice(0, 3), warnings);
    row.destination = DestinationParser.parse(words.slice(3, 6), warnings);

    // Words 6-9 as read; the device ignores 6-8 and clears word 9 (SPECIALS) on load
    row.unused1 = words[6];
    row.unused2 = words[7];
    row.unused3 = words[8];
    row.unused4 = words[9];

    return row;
  }
}

class SourceParser {
  public static parse(buffer: Uint16Array, warnings: string[]): docModel.Source {
    const source = new docModel.Source();
    const typeKey = buffer[0];
    const functionKey = buffer[1];
    const extraKey = buffer[2];
    const [sourceType, mappingType] = SourceTypeParser.parse(typeKey, warnings);
    source.type = sourceType;
    source.function = SourceFunctionParser.parse(functionKey, mappingType, warnings);
    source.extra = SourceExtraParser.parse(extraKey, functionKey, mappingType, warnings);
    return source;
  }
}

class SourceTypeParser {
  public static parse(key: number, warnings: string[]): [docModel.SourceType, dataModel.MappingType] {
    const sourceMappingType = dataModel.DataModel.sourceTypes.find((c) => c.key === key) as dataModel.MappingType;
    if (!sourceMappingType) {
      warnings.push(`Unknown source base ${key}, using fallback`);
      const fallback: dataModel.MappingType = {
        key, abbr: `S?${key}`, description: `Unknown Source ${key}`,
        functions: [{ key: dataModel.EMPTY_KEY, abbr: dataModel.EMPTY_ABBR, description: dataModel.EMPTY_DESCRIPTION }],
        extras: [{ key: dataModel.EMPTY_KEY, abbr: dataModel.EMPTY_ABBR, description: dataModel.EMPTY_DESCRIPTION }],
      };
      return [new docModel.SourceType(key, fallback.abbr, fallback.description), fallback];
    }
    const sourceType = new docModel.SourceType(sourceMappingType.key, sourceMappingType.abbr, sourceMappingType.description)
    return [sourceType, sourceMappingType];
  }
}

class SourceFunctionParser {
  public static parse(key: number, sourceTypeLookup: dataModel.MappingType, warnings: string[]): docModel.SourceFunction {
    const sourceMappingFunction = sourceTypeLookup?.functions.find((c) => c.key === key) as dataModel.MappingTuple;
    if (!sourceMappingFunction) {
      warnings.push(`Unknown source function ${key} for source base ${sourceTypeLookup.key}, using fallback`);
      return new docModel.SourceFunction(key, `F?${key}`, `Unknown Function ${key}`);
    }
    const sourceFunction = new docModel.SourceFunction(sourceMappingFunction.key, sourceMappingFunction.abbr, sourceMappingFunction.description);
    return sourceFunction;
  }
}

export class SourceExtraParser {
  public static parse(key: number, sourceFunctionKey: number, sourceMappingType: dataModel.MappingType, warnings: string[] = []): docModel.SourceExtra {
    if
      (!sourceMappingType) {
      throw new Error(`sourceTypeLookup is null or undefined`);
    }



    if (key === dataModel.EMPTY_KEY) {
      return new docModel.SourceExtra(dataModel.EMPTY_KEY, dataModel.EMPTY_ABBR, dataModel.EMPTY_DESCRIPTION);
    }

    let sourceExtra: docModel.SourceExtra;

    switch (sourceMappingType.key) {
      case dataModel.MIDI_NRPN_SOURCE_TYPE_KEY:
        {
          const { abbr, description } = dataModel.genNrpnSourceExtraDnA(key);
          sourceExtra = new docModel.SourceExtra(key, abbr, description);
          break;
        }
      case dataModel.VAR_SOURCE_TYPE_KEY:
        {
          const { abbr, description } = dataModel.genVarSourceExtraDnA(key);
          sourceExtra = new docModel.SourceExtra(key, abbr, description);
          break;
        }
      case dataModel.CALC_SOURCE_TYPE_KEY:
      case dataModel.SKIP_SOURCE_TYPE_KEY:
        {
          const { abbr, description } = dataModel.genCalcSkipSourceExtraDnA(key);
          sourceExtra = new docModel.SourceExtra(key, abbr, description);
          break;
        }
      case dataModel.EXTERNAL_SOURCE_TYPE_KEY:
        {
          switch (sourceFunctionKey) {
            case dataModel.EMPTY_KEY:
              {
                sourceExtra = new docModel.SourceExtra(dataModel.EMPTY_KEY, dataModel.EMPTY_ABBR, dataModel.EMPTY_DESCRIPTION);
                break;
              }
            case dataModel.KEYBOARD_EXTERNAL_SOURCE_FUNCTION_KEY:
              {
                const sourceEx = dataModel.keyboardSourceExtras.find((c) => c.key === key) as dataModel.MappingTuple
                if (!sourceEx) {
                  warnings.push(`Unknown Keyboard Source Function Extra ${key}, using fallback`);
                  sourceExtra = new docModel.SourceExtra(key, `E?${key}`, `Unknown Extra ${key}`);
                  break;
                }
                sourceExtra = new docModel.SourceExtra(key, sourceEx.abbr, sourceEx.description);
                break;
              }
            case dataModel.SEGA_GAMEPAD_EXTERNAL_SOURCE_FUNCTION_KEY:
              {
                const sourceEx = dataModel.segaGamepadSourceExtras.find((c) => c.key === key) as dataModel.MappingTuple
                if (!sourceEx) {
                  warnings.push(`Unknown Sega GamePad Source Function Extra ${key}, using fallback`);
                  sourceExtra = new docModel.SourceExtra(key, `E?${key}`, `Unknown Extra ${key}`);
                  break;
                }
                sourceExtra = new docModel.SourceExtra(key, sourceEx.abbr, sourceEx.description);
                break;
              }
            case dataModel.NERDSEQ_BUTTONS_EXTERNAL_SOURCE_FUNCTION_KEY:
              {
                const sourceEx = dataModel.nerdseqButtonsSourceExtras.find((c) => c.key === key) as dataModel.MappingTuple
                if (!sourceEx) {
                  warnings.push(`Unknown NerdSEQ Buttons Source Function Extra ${key}, using fallback`);
                  sourceExtra = new docModel.SourceExtra(key, `E?${key}`, `Unknown Extra ${key}`);
                  break;
                }
                sourceExtra = new docModel.SourceExtra(key, sourceEx.abbr, sourceEx.description);
                break;
              }
            default:
              {
                warnings.push(`Unknown External Source Function ${sourceFunctionKey}, using fallback`);
                sourceExtra = new docModel.SourceExtra(key, `E?${key}`, `Unknown Extra ${key}`);
                break;
              }
          }
          break;
        }
      default:
        {
          const sourceEx = sourceMappingType?.extras.find((e) => e.key === key) as dataModel.MappingTuple;
          if (!sourceEx) {
            warnings.push(`Unknown Source Function Extra ${key}, using fallback`);
            sourceExtra = new docModel.SourceExtra(key, `E?${key}`, `Unknown Extra ${key}`);
            break;
          }
          sourceExtra = new docModel.SourceExtra(key, sourceEx.abbr, sourceEx.description);
          break;
        }
    }
    return sourceExtra ?? new docModel.SourceExtra(dataModel.EMPTY_KEY, dataModel.EMPTY_ABBR, dataModel.EMPTY_DESCRIPTION);
  }
}

class DestinationParser {
  public static parse(buffer: Uint16Array, warnings: string[]): docModel.Destination {
    const destination = new docModel.Destination();
    const typeKey = buffer[0];
    const functionKey = buffer[1];
    const extraKey = buffer[2];
    const [destinationType, mappingType] = DestinationTypeParser.parse(typeKey, warnings);
    destination.type = destinationType;
    destination.function = DestinationFunctionParser.parse(functionKey, mappingType, warnings);
    destination.extra = DestinationExtraParser.parse(extraKey, functionKey, mappingType, warnings);
    return destination;
  }
}

class DestinationTypeParser {
  public static parse(key: number, warnings: string[]): [docModel.DestinationType, dataModel.MappingType] {
    const destinationMappingType = dataModel.DataModel.destinationTypes?.find((c) => c.key === key) as dataModel.MappingType;
    if (!destinationMappingType) {
      warnings.push(`Unknown destination base ${key}, using fallback`);
      const fallback: dataModel.MappingType = {
        key, abbr: `D?${key}`, description: `Unknown Destination ${key}`,
        functions: [{ key: dataModel.EMPTY_KEY, abbr: dataModel.EMPTY_ABBR, description: dataModel.EMPTY_DESCRIPTION }],
        extras: [{ key: dataModel.EMPTY_KEY, abbr: dataModel.EMPTY_ABBR, description: dataModel.EMPTY_DESCRIPTION }],
      };
      return [new docModel.DestinationType(key, fallback.abbr, fallback.description), fallback];
    }
    const destinationType = new docModel.DestinationType(destinationMappingType.key, destinationMappingType.abbr, destinationMappingType.description)
    return [destinationType, destinationMappingType];
  }
}

class DestinationFunctionParser {
  public static parse(key: number, destinationMappingType: dataModel.MappingType, warnings: string[]): docModel.DestinationFunction {
    const destinationFunctionLookup = destinationMappingType?.functions.find((c) => c.key === key) as dataModel.MappingTuple;
    if (!destinationFunctionLookup) {
      warnings.push(`Unknown destination function ${key} for destination base ${destinationMappingType.key}, using fallback`);
      return new docModel.DestinationFunction(key, `F?${key}`, `Unknown Function ${key}`);
    }
    const destinationFunction = new docModel.DestinationFunction(destinationFunctionLookup.key, destinationFunctionLookup.abbr, destinationFunctionLookup.description);
    return destinationFunction;
  }
}

class DestinationExtraParser {
  public static parse(key: number, destinationFunctionKey: number, destinationMappingType: dataModel.MappingType, warnings: string[]): docModel.DestinationExtra {
    if
      (!destinationMappingType) {
      throw new Error(`destinationMappingType is null or undefined`);
    }

    if (key === dataModel.EMPTY_KEY) {
      return new docModel.DestinationExtra(dataModel.EMPTY_KEY, dataModel.EMPTY_ABBR, dataModel.EMPTY_DESCRIPTION);
    }

    let destinationExtra: docModel.DestinationExtra;

    switch (destinationMappingType.key) {
      case dataModel.GLOBAL_DESTINATION_TYPE_KEY:
        {
          switch (destinationFunctionKey) {
            case dataModel.GLOBAL_BUTTONS_DESTINATION_FUNCTION_KEY:
              {
                const destExtra = dataModel.globalButtonsDestinationExtras.find((e) => e.key === key) as dataModel.MappingTuple;
                if (!destExtra) {
                  warnings.push(`Unknown Global Buttons Destination Function Extra ${key}, using fallback`);
                  destinationExtra = new docModel.DestinationExtra(key, `E?${key}`, `Unknown Extra ${key}`);
                  break;
                }
                destinationExtra = new docModel.DestinationExtra(key, destExtra.abbr, destExtra.description);
                break;
              }
            case dataModel.GLOBAL_SCREENS_DESTINATION_FUNCTION_KEY:
              {
                const destExtra = dataModel.globalScreensDestinationExtras.find((e) => e.key === key) as dataModel.MappingTuple;
                if (!destExtra) {
                  warnings.push(`Unknown Global Screens Destination Function Extra ${key}, using fallback`);
                  destinationExtra = new docModel.DestinationExtra(key, `E?${key}`, `Unknown Extra ${key}`);
                  break;
                }
                destinationExtra = new docModel.DestinationExtra(key, destExtra.abbr, destExtra.description);
                break;
              }
            case dataModel.GLOBAL_MODES_DESTINATION_FUNCTION_KEY:
              {
                const destExtra = dataModel.globalModesDestinationExtras.find((e) => e.key === key) as dataModel.MappingTuple;
                if (!destExtra) {
                  warnings.push(`Unknown Global Modes Destination Function Extra ${key}, using fallback`);
                  destinationExtra = new docModel.DestinationExtra(key, `E?${key}`, `Unknown Extra ${key}`);
                  break;
                }
                destinationExtra = new docModel.DestinationExtra(key, destExtra.abbr, destExtra.description);
                break;
              }
            default:
              {
                // A known function's extra "depends on the function" (Appendix A): a valid value, no warning.
                if (!destinationMappingType.functions.some((f) => f.key === destinationFunctionKey)) {
                  warnings.push(`Unknown Global destination function ${destinationFunctionKey}, extra ${key} kept`);
                }
                destinationExtra = new docModel.DestinationExtra(key, `E?${key}`, `Unknown Extra ${key}`);
                break;
              }
          }
          break;
        }
      case dataModel.MIDI_CC_DESTINATION_TYPE_KEY:
        {
          const { abbr, description } = dataModel.genMidiCcDestinationDnA(key);
          destinationExtra = new docModel.DestinationExtra(key, abbr, description);
          break
        }
      case dataModel.VISU_DESTINATION_TYPE_KEY:
        {
          switch (destinationFunctionKey) {
            case dataModel.VISU_SHADER_SELECT_FUNCTION_KEY:
              {
                const destExtra = dataModel.visuShaderSelectExtras.find((e) => e.key === key) as dataModel.MappingTuple;
                if (!destExtra) {
                  warnings.push(`Unknown VISU Shader Select Destination Function Extra ${key}, using fallback`);
                  destinationExtra = new docModel.DestinationExtra(key, `E?${key}`, `Unknown Extra ${key}`);
                  break;
                }
                destinationExtra = new docModel.DestinationExtra(key, destExtra.abbr, destExtra.description);
                break;
              }
            case dataModel.VISU_SHADER_FUNCTIONS_FUNCTION_KEY:
              {
                const destExtra = dataModel.visuShaderFunctionsExtras.find((e) => e.key === key) as dataModel.MappingTuple;
                if (!destExtra) {
                  warnings.push(`Unknown VISU Shader Functions Destination Function Extra ${key}, using fallback`);
                  destinationExtra = new docModel.DestinationExtra(key, `E?${key}`, `Unknown Extra ${key}`);
                  break;
                }
                destinationExtra = new docModel.DestinationExtra(key, destExtra.abbr, destExtra.description);
                break;
              }
            case dataModel.VISU_MODULATORS_FUNCTION_KEY:
              {
                const destExtra = dataModel.visuModulatorsExtras.find((e) => e.key === key) as dataModel.MappingTuple;
                if (!destExtra) {
                  warnings.push(`Unknown VISU Modulators Destination Function Extra ${key}, using fallback`);
                  destinationExtra = new docModel.DestinationExtra(key, `E?${key}`, `Unknown Extra ${key}`);
                  break;
                }
                destinationExtra = new docModel.DestinationExtra(key, destExtra.abbr, destExtra.description);
                break;
              }
            case dataModel.VISU_ENVELOPES_FUNCTION_KEY:
              {
                const destExtra = dataModel.visuEnvelopesExtras.find((e) => e.key === key) as dataModel.MappingTuple;
                if (!destExtra) {
                  warnings.push(`Unknown VISU Envelopes Destination Function Extra ${key}, using fallback`);
                  destinationExtra = new docModel.DestinationExtra(key, `E?${key}`, `Unknown Extra ${key}`);
                  break;
                }
                destinationExtra = new docModel.DestinationExtra(key, destExtra.abbr, destExtra.description);
                break;
              }
            case dataModel.VISU_LFOS_FUNCTION_KEY:
              {
                const destExtra = dataModel.visuLfosExtras.find((e) => e.key === key) as dataModel.MappingTuple;
                if (!destExtra) {
                  warnings.push(`Unknown VISU LFOs Destination Function Extra ${key}, using fallback`);
                  destinationExtra = new docModel.DestinationExtra(key, `E?${key}`, `Unknown Extra ${key}`);
                  break;
                }
                destinationExtra = new docModel.DestinationExtra(key, destExtra.abbr, destExtra.description);
                break;
              }
            default:
              {
                warnings.push(`Unknown VISU Destination Function ${destinationFunctionKey}, using fallback`);
                destinationExtra = new docModel.DestinationExtra(key, `E?${key}`, `Unknown Extra ${key}`);
                break;
              }
          }
          break;
        }
      case dataModel.SKIP_DESTINATION_TYPE_KEY:
        {
          const { abbr, description } = dataModel.genCalcSkipSourceExtraDnA(key);
          destinationExtra = new docModel.DestinationExtra(key, abbr, description);
          break;
        }
      default:
        {
          const destExtra = destinationMappingType?.extras.find((e) => e.key === key) as dataModel.MappingTuple;
          if (!destExtra) {
            warnings.push(`Unknown Destination Function Extra ${key}, using fallback`);
            destinationExtra = new docModel.DestinationExtra(key, `E?${key}`, `Unknown Extra ${key}`);
            break;
          }
          destinationExtra = new docModel.DestinationExtra(key, destExtra.abbr, destExtra.description);
          break;
        }
    }
    return destinationExtra ?? new docModel.DestinationExtra(dataModel.EMPTY_KEY, dataModel.EMPTY_ABBR, dataModel.EMPTY_DESCRIPTION);
  }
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




