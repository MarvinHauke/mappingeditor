/**
 * Editing one part of a packed extra (plan 0002 step 5; Decisions 5, 8, 13, 16, 27, 28): the CALC/SKIP
 * operand pair, the I2C address + port and the MIDI CC source event word. The word a part edit
 * writes, as the NerdSEQ writes it:
 *
 * - editing one part never changes another as stored (an operand FF read from a file stays FF);
 * - a part not yet set (empty word) is written as the device writes it: operand 00, I2C the default
 *   address (defaultI2cAddress) and port 0, MIDI CC level mode, controller 0, value 0;
 * - I2C is always written packed: an old-form value (high byte 00, file below 3.03) is read as
 *   address 31, so its first edit writes 31pp;
 * - a part of a value the device would clamp (I2C or MIDI CC part above 127) is clamped on the next
 *   edit of another part (Decision 19); the edited part itself must be in range.
 */

import {
  choicesFor, defaultI2cAddress, packExtra, unpackExtra, convertOldI2cExtra,
  type Side, type Triplet, type Version,
} from './lookup';
import { EMPTY_KEY, isV303OrLater } from './mapLayout';

const clamp127 = (n: number) => Math.min(127, n);

/**
 * The extra word after setting part `part` of the row's packed extra to `value`. Parts as
 * `unpackExtra`: operands [A, B] (codes 0-255; 255 only to pass a stored FF back, the device never writes it), i2c [address, port] (0-127), mccEvent [mode 0 level /
 * 1 event, controller, value] (0-127; value only in event mode). `value` EMPTY_KEY clears the whole
 * extra. Throws an error naming the field for an extra that is not packed, a part the packing lacks,
 * or a value out of range.
 */
export function editPackedExtra(side: Side, triplet: Triplet, version: Version, part: number, value: number): number {
  const c = choicesFor(side, 'extra', { base: triplet.base, function: triplet.function });
  if (c.kind !== 'packed') {
    throw new Error(side + ' extra of base ' + triplet.base + ' function ' + triplet.function + ' is not a packed word');
  }
  if (!Number.isInteger(part) || part < 0 || part >= c.parts.length) {
    throw new Error(c.packing + ': no part ' + part + ' (parts 0-' + (c.parts.length - 1) + ')');
  }
  if (value === EMPTY_KEY) return EMPTY_KEY;
  const empty = triplet.extra === EMPTY_KEY;

  switch (c.packing) {
    case 'operands': {
      // Decision 13: an untouched half of a new word is 00; a stored half (FF too) is kept
      const parts = empty ? [0, 0] : unpackExtra('operands', triplet.extra);
      parts[part] = value;
      return packExtra('operands', parts);
    }
    case 'i2c': {
      // Decision 30: below 3.03 an address 00 would be read as 31 (old form), so it can't be stored
      if (part === 0 && value === 0 && !isV303OrLater(version.majorVersion, version.minorVersion)) {
        throw new Error("I2C address: 00 can't be stored in a mapping below 3.03 (the NerdSEQ reads it as 31)");
      }
      // Decisions 5, 16, 27: the parts as the device reads them, written packed
      const parts = empty ? [defaultI2cAddress(triplet.function), 0]
        : unpackExtra('i2c', convertOldI2cExtra(triplet.extra, version) ?? triplet.extra).map(clamp127);
      parts[part] = value;
      return packExtra('i2c', parts);
    }
    case 'mccEvent': {
      // Decision 8: level = controller (0-127), event = 8000 | cc << 8 | value
      const [event, cc, v] = empty ? [0, 0, 0] : unpackExtra('mccEvent', triplet.extra);
      const parts = [event, clamp127(cc), clamp127(v)];
      if (part === 2 && !event) throw new Error('MIDI CC value: only in event mode, this extra is in level mode');
      parts[part] = value;
      if (!parts[0]) parts[2] = 0;
      return packExtra('mccEvent', parts);
    }
  }
}
