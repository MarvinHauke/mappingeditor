/**
 * Which value a step key turns and by how much (plan 0004 step 6, Decisions 39, 48). Plain
 * TypeScript; what the step does to the field is the core's stepField.
 */
import type { StepAction } from './keyTable';

export interface Step {
  /** The drawn value of the cell: 0 the first, 1 the second. */
  value: 0 | 1;
  delta: number;
}

type Arrow = Extract<StepAction, 'stepUp' | 'stepDown' | 'stepLeft' | 'stepRight'>;

/** Shift+arrows on a one-value field: Left/Right by 1, Up/Down by 16. */
const ONE_VALUE: Record<Arrow, Step> = {
  stepUp: { value: 0, delta: 16 }, stepDown: { value: 0, delta: -16 },
  stepRight: { value: 0, delta: 1 }, stepLeft: { value: 0, delta: -1 },
};

/** On a two-value extra: Up/Down turn the first value, Left/Right the second. */
const TWO_VALUES: Record<Arrow, Step> = {
  stepUp: { value: 0, delta: 1 }, stepDown: { value: 0, delta: -1 },
  stepRight: { value: 1, delta: 1 }, stepLeft: { value: 1, delta: -1 },
};

/** `+` `-` turn the first value whatever the cell holds. */
const PLUS_MINUS: Record<Exclude<StepAction, Arrow>, Step> = {
  stepPlus: { value: 0, delta: 1 }, stepMinus: { value: 0, delta: -1 },
  stepPlus16: { value: 0, delta: 16 }, stepMinus16: { value: 0, delta: -16 },
};

export function stepOf(action: StepAction, twoValues: boolean): Step {
  if (action in PLUS_MINUS) return PLUS_MINUS[action as keyof typeof PLUS_MINUS];
  return (twoValues ? TWO_VALUES : ONE_VALUE)[action as Arrow];
}
