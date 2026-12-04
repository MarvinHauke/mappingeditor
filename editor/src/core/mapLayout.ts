// The .MAP layout (Appendix A), defined once: a 70-byte header, 70 rows of 10 little-endian
// words, 16 variables. Used by the reader (parsers.ts) and the writer (mapWriter.ts).

/** 0xFFFF: an empty field (Appendix A, "Payload definition"). */
export const EMPTY_KEY = 0xffff;

export const HEADER_LENGTH = 70;
export const HEADER_TEXT_LENGTH = 16;
export const MAJOR_VERSION_OFFSET = 16;
export const MINOR_VERSION_OFFSET = 17;
export const FILE_NAME_OFFSET = 18;
export const FILE_NAME_LENGTH = 12;
/** The name proper: bytes 18-27 (at most 10 characters, 0x00-padded); bytes 28-29 are two spaces (v3.03). */
export const FILE_NAME_TEXT_LENGTH = 10;

/** Version 3.03 as one number (major << 8 | minor): the first firmware of the v3.03 layout. */
export const V303 = 0x0303;
/** True for a mapping of version 3.03 or later (filename padding, I2C extras: plan 0002). */
export function isV303OrLater(major: number, minor: number): boolean {
  return ((major << 8) | minor) >= V303;
}
/** Header bytes 30-69: the v3.03 partial-mapping flag and row range (30-32), the rest unused. */
export const RESERVED_OFFSET = 30;
export const RESERVED_LENGTH = 40;
/** Byte 30 = 0x01: a partial file; 31/32 = its first and last row. Any other flag = complete. */
export const PARTIAL_FLAG_OFFSET = 30;
export const PARTIAL_FLAG = 0x01;
export const PARTIAL_FIRST_ROW_OFFSET = 31;
export const PARTIAL_LAST_ROW_OFFSET = 32;

export const ROWS_OFFSET = HEADER_LENGTH;
export const ROW_COUNT = 70;
export const ROW_WORDS = 10;
export const ROW_LENGTH = ROW_WORDS * 2;

export const VARIABLES_OFFSET = ROWS_OFFSET + ROW_COUNT * ROW_LENGTH; // 1470
export const VARIABLE_COUNT = 16;
export const FILE_LENGTH = VARIABLES_OFFSET + VARIABLE_COUNT * 2; // 1502
