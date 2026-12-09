/**
 * Typing a variable's start value in the Variables panel (the number box of the table, for A to P):
 * decimal in, the ghost shows its hex; the step keys turn it. Plain TypeScript.
 */

export const VARIABLE_MAX = 4095;

export interface TypedVariable {
  /** The value the text stores; absent for an empty or refused text. */
  value?: number;
  /** "64 → hex 040"; '' while there is nothing to show. */
  ghost: string;
  /** Why the text is refused. */
  error?: string;
}

/** A start value read from a file can be above what the device holds: kept as read, shown as unknown. */
export const isOutOfRange = (value: number): boolean => value > VARIABLE_MAX;

export const hex3 = (value: number): string => value.toString(16).toUpperCase().padStart(3, '0');

export function readVariableTyped(text: string): TypedVariable {
  const typed = text.trim();
  if (!typed) return { ghost: '' };
  if (!/^\d+$/.test(typed)) return { ghost: '', error: `A variable takes a decimal number 0–${VARIABLE_MAX}` };
  const value = Number(typed);
  if (value > VARIABLE_MAX) return { ghost: '', error: `${value} is above ${VARIABLE_MAX}: a variable takes 0–${VARIABLE_MAX}` };
  // Below 10 both read the same, so hex goes unnamed
  return { value, ghost: value > 9 ? `${value} → hex ${hex3(value)}` : String(value) };
}

/** One step of the value in the box: ±1, or ±16 with Shift; held inside 0–4095 (an unknown one starts from the top). */
export function stepVariable(current: number, direction: 1 | -1, big: boolean): number {
  const from = Math.min(current, VARIABLE_MAX);
  return Math.max(0, Math.min(VARIABLE_MAX, from + direction * (big ? 16 : 1)));
}

/** The help line of the box: the range, and what the device shows for what is typed. */
export function variableBoxHelp(typed: TypedVariable): string {
  if (typed.error) return typed.error;
  return `Type a decimal number 0–${VARIABLE_MAX}${typed.ghost ? ` · the value is ${typed.ghost}` : ''} · ↑↓ step by 1, Shift by 16`;
}

export const OUT_OF_RANGE_HELP = `Above ${VARIABLE_MAX}: kept as read from the file; type a new value`;
