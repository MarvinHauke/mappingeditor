/**
 * What the number box says about what was typed (plan 0004 step 3, Decisions 16 and 30): the box takes
 * decimal, the ghost text and the help line show the cell the table will draw, naming hex when it is
 * (numberBox's `hex`).
 * Plain TypeScript; what is accepted and stored is the core's (numberBox, typedExtra).
 */
import {
  editPackedExtra, fitExtra, numberBox, partBoxes, typedExtra, typedPart,
  type NumberBox, type PartBox, type Side, type Triplet, type Version,
} from '@/core';

export interface TypedNumber {
  /** The extra word the text stores; absent for an empty or refused text. */
  word?: number;
  /** "64 → hex 40"; '' while there is nothing to show. */
  ghost: string;
  /** The core's refusal, naming the field and its range. */
  error?: string;
}

export function readTyped(side: Side, triplet: Triplet, version: Version, text: string): TypedNumber {
  const typed = text.trim().toUpperCase();
  if (!typed) return { ghost: '' };
  try {
    const { word, cell } = typedExtra(side, triplet, version, typed);
    // Below 10 both read the same, so hex goes unnamed
    const hex = numberBox(side, triplet)!.hex && Number(typed) > 9 ? 'hex ' : '';
    return { word, ghost: typed === cell ? cell : `${typed} → ${hex}${cell}` };
  } catch (error) {
    return { ghost: '', error: error instanceof Error ? error.message : String(error) };
  }
}

/** The numbers the box takes, in words. */
export function rangeText(box: NumberBox): string {
  const range = `${box.min}–${box.max}`;
  if (box.takesSrc) return `${range}, or SRC`;
  if (box.controllerMax === undefined) return range;
  return `${range} (up to ${box.controllerMax} a controller, above or after N an NRPN)`;
}

export function numberHelp(side: Side, triplet: Triplet, typed: TypedNumber): string {
  const box = numberBox(side, triplet);
  if (!box) return '';
  if (typed.error) return typed.error;
  const shows = typed.ghost ? ` · the device shows ${typed.ghost}` : '';
  return `Type a decimal number ${rangeText(box)}${shows}`;
}

/** As readTyped, for one value of a two-value extra (I2C, MIDI CC source; plan 0004 step 4). */
export function readPart(side: Side, triplet: Triplet, version: Version, box: PartBox, text: string): TypedNumber {
  const typed = text.trim();
  if (!typed) return { ghost: '' };
  try {
    const { word, cell } = typedPart(side, triplet, version, box.part, typed);
    const hex = box.hex && Number(typed) > 9 ? 'hex ' : '';
    return { word, ghost: typed === cell ? cell : `${typed} → ${hex}${cell}` };
  } catch (error) {
    return { ghost: '', error: error instanceof Error ? error.message : String(error) };
  }
}

export function partHelp(box: PartBox, typed: TypedNumber): string {
  if (typed.error) return typed.error;
  const shows = typed.ghost ? ` · the device shows ${typed.ghost}` : '';
  return `${box.name}: type a decimal number ${box.min}–${box.max}${shows}`;
}

/**
 * A MIDI CC source's word with level and event mode switched (Decision 33); null for any other extra.
 * Like a typed value, it starts from the extra fitted to its function.
 */
export function switchedCcMode(side: Side, triplet: Triplet, version: Version): number | null {
  const boxes = partBoxes(side, triplet, version);
  if (boxes?.[0].name !== 'controller') return null;
  const fitted = { ...triplet, extra: fitExtra(side, triplet, version) };
  // Part 0 is the mode; a level has the controller's box only
  return editPackedExtra(side, fitted, version, 0, boxes.length > 1 ? 0 : 1);
}
