// What the NerdSEQ draws in a cell of a mapping row (plan 0004 step 1, Decisions 32, 36, 44).
// Built from describeTriplet; only the split of a two-value extra and its divider are decided here.

import { choicesFor, describeTriplet, type Side, type FieldName, type Triplet, type Version, type FieldMeaning, type Packing } from './lookup.js';

/** One value drawn in a cell. */
export interface CellValue {
  text: string;
  /** The part of a packed extra, as editPackedExtra numbers it; null when the cell is one plain value. */
  part: number | null;
  /** Drawn inverted (operand constants 9-167). */
  inverted: boolean;
}

/** A cell as the NerdSEQ draws it. */
export interface CellText {
  /** The whole cell: the values joined, with '|' between them where `divider` is set. */
  text: string;
  /** In drawing order; two for CALC/SKIP operands, I2C and a MIDI CC event, otherwise one. */
  values: CellValue[];
  divider: boolean;
  /** False for an unknown value (B?, F?, E?). */
  known: boolean;
  /** 0xFFFF, drawn ----. */
  empty: boolean;
}

// CALC/SKIP and MIDI CC event have the divider, I2C is one 4 digit cell (device photos, v3.03)
const DIVIDED: Record<Packing, boolean> = { operands: true, mccEvent: true, i2c: false };

export function cellText(side: Side, field: FieldName, triplet: Triplet, version: Version): CellText {
  const m = describeTriplet(side, triplet, version)[field];
  const packed = field === 'extra' ? packedValues(side, triplet, m) : null;
  const values = packed?.values ?? [{ text: m.label, part: null, inverted: false }];
  const divider = packed !== null && values.length > 1 && DIVIDED[packed.packing];
  return { text: values.map((v) => v.text).join(divider ? '|' : ''), values, divider, known: m.known, empty: m.empty };
}

/** The values of a readable packed extra; null for anything drawn as one plain value. */
function packedValues(side: Side, triplet: Triplet, m: FieldMeaning): { packing: Packing; values: CellValue[] } | null {
  const c = choicesFor(side, 'extra', { base: triplet.base, function: triplet.function });
  const parts = m.parts;
  if (c.kind !== 'packed' || !parts) return null;
  const value = (part: number, text = parts[part].label): CellValue => ({ text, part, inverted: parts[part].inverted ?? false });
  // MIDI CC parts are [mode, controller, value]; the mode is not drawn, level mode shows '# 21'
  if (c.packing === 'mccEvent') {
    return { packing: c.packing, values: parts.length === 3 ? [value(1), value(2)] : [value(1, m.label)] };
  }
  return { packing: c.packing, values: [value(0), value(1)] };
}
