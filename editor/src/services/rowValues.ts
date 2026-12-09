/**
 * The values the row detail shows for a row (plan 0002 step 5c): what a VAR source
 * or a SETV destination refers to comes from the core (referencesOf), the VAR extra from its range
 * rule (rangeNumber), the SETV mode from the lookup's description. A row's value is known only while
 * the mapping runs (the simulator, plan 0007), so a row reference reads as unknown.
 */

import {
  describeTriplet, rangeNumber, referencesOf, skipHolds, skipOf, EMPTY_KEY, SOURCE_BASE, DESTINATION_BASE,
  type Side, type Version,
} from '@/core';
import { tripletOf, type TripletView } from './rowWords';

/** A shown value: a number, or unknown with a short label and a tooltip. */
export type ShownValue = { kind: 'value'; value: number } | { kind: 'unknown'; label: string; title: string };

export const ROW_VALUE_UNKNOWN = "a row's value is known only while the mapping runs";

const EMPTY_SIDE: TripletView = { type: { key: EMPTY_KEY }, function: { key: EMPTY_KEY }, extra: { keyOrValue: EMPTY_KEY } };

/** The one variable or row a side's function refers to (VAR source, SETV destination), from the core. */
export function targetOf(side: Side, view: TripletView): { kind: 'variable' | 'row'; index: number } | null {
  const refs = referencesOf(side === 'source'
    ? { source: view, destination: EMPTY_SIDE }
    : { source: EMPTY_SIDE, destination: view });
  if (refs.variables.length) return { kind: 'variable', index: refs.variables[0] };
  if (refs.rows.length) return { kind: 'row', index: refs.rows[0] };
  return null;
}

/** The value a reference holds now: a variable's value, a row's is unknown. */
function referencedValue(target: { kind: 'variable' | 'row'; index: number } | null, variables: { value: number }[]): ShownValue {
  if (target?.kind === 'variable' && variables[target.index]) return { kind: 'value', value: variables[target.index].value };
  return { kind: 'unknown', label: '?', title: ROW_VALUE_UNKNOWN };
}

/**
 * The incoming value of a VAR source on SRC (pass): its variable's value, or unknown for a row;
 * undefined when the source doesn't pass (a fader value, empty, another base).
 */
export function varIncomingValue(source: TripletView, variables: { value: number }[]): ShownValue | undefined {
  if (source.type.key !== SOURCE_BASE.VAR) return undefined;
  if (rangeNumber('var', source.extra.keyOrValue)?.kind !== 'pass') return undefined;
  return referencedValue(targetOf('source', source), variables);
}

/** The source value the row detail shows: a VAR source's incoming or fader value, else the extra as stored. */
export function sourceShownValue(source: TripletView, variables: { value: number }[]): ShownValue {
  const incoming = varIncomingValue(source, variables);
  if (incoming) return incoming;
  if (source.type.key === SOURCE_BASE.VAR) {
    const n = rangeNumber('var', source.extra.keyOrValue);
    if (n?.kind === 'value') return { kind: 'value', value: n.number };
  }
  return { kind: 'value', value: source.extra.keyOrValue };
}

/** What the row detail says about a SKIP half. */
export type SkipShown = 'TRUE' | 'FALSE' | '?';

/**
 * Whether a SKIP's condition holds (core skipHolds), "?" when two constants don't decide it; FALSE
 * without a condition, which skips nothing; null when the half is no SKIP.
 */
export function skipShownValue(side: Side, view: TripletView): SkipShown | null {
  if (view.type.key !== (side === 'source' ? SOURCE_BASE.SKIP : DESTINATION_BASE.SKIP)) return null;
  const half = tripletOf(view);
  if (!skipOf(side, half)) return 'FALSE';
  const holds = skipHolds(side, half);
  if (holds === null) return '?';
  return holds ? 'TRUE' : 'FALSE';
}

/**
 * The destination value the row detail shows. SETV: on SRC its target's value (a variable's, a row's
 * unknown); its other modes (RST, INC^ …) write no value of their own, so the mode label shows.
 * Others: the extra as stored.
 */
export function destinationShownValue(destination: TripletView, variables: { value: number }[], version: Version): ShownValue {
  if (destination.type.key !== DESTINATION_BASE.SETV) return { kind: 'value', value: destination.extra.keyOrValue };
  const mode = describeTriplet('destination', tripletOf(destination), version).extra;
  if (mode.empty) return { kind: 'value', value: destination.extra.keyOrValue };
  if (mode.label === 'SRC') return referencedValue(targetOf('destination', destination), variables);
  return { kind: 'unknown', label: mode.label, title: mode.longName };
}
