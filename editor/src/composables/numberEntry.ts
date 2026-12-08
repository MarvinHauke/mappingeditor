/**
 * What the number box says about what was typed (plan 0004 step 3, Decisions 16 and 30): the box takes
 * decimal, the ghost text and the help line show the cell the table will draw, naming hex when it is.
 * Plain TypeScript; what is accepted and stored is the core's (numberBox, typedExtra).
 */
import { numberBox, typedExtra, type NumberBox, type Side, type Triplet, type Version } from '@/core';

export interface TypedNumber {
  /** The extra word the text stores; absent for an empty or refused text. */
  word?: number;
  /** "64 → hex 40"; '' while there is nothing to show. */
  ghost: string;
  /** The core's refusal, naming the field and its range. */
  error?: string;
}

/** The cell reads the typed number in hex, and not in decimal. */
function isHex(cell: string, typed: string): boolean {
  const digits = cell.replace(/^[^0-9A-F]+/, '');
  return /^\d+$/.test(typed) && /^[0-9A-F]+$/.test(digits)
    && parseInt(digits, 16) === Number(typed) && parseInt(digits, 10) !== Number(typed);
}

export function readTyped(side: Side, triplet: Triplet, version: Version, text: string): TypedNumber {
  const typed = text.trim().toUpperCase();
  if (!typed) return { ghost: '' };
  try {
    const { word, cell } = typedExtra(side, triplet, version, typed);
    return { word, ghost: typed === cell ? cell : `${typed} → ${isHex(cell, typed) ? 'hex ' : ''}${cell}` };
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
