/**
 * The Log's filter toggles as they are kept across reloads (plan 0008 Decision 13): the three level
 * dots, the source letters, N and E. One record in localStorage, not per slot. Plain TypeScript.
 */
import type { LogEntrySource, LogEntryType } from './useWarningLog';

export const FILTERS_KEY = 'log-filters';

export interface LogFilters {
  types: LogEntryType[];
  sources: LogEntrySource[];
  noticed: boolean;
  edits: boolean;
}

/** The levels that can be switched: debug is never shown. */
const TYPES: LogEntryType[] = ['info', 'warning', 'error'];
const SOURCES: LogEntrySource[] = ['analyzer', 'reference', 'system', 'midi', 'command'];

export const defaultFilters = (): LogFilters => ({ types: [...TYPES], sources: [...SOURCES], noticed: true, edits: true });

/** What was stored, tolerant: anything missing or unknown falls back to the default (all shown). */
export function parseFilters(text: string | null): LogFilters {
  const fallback = defaultFilters();
  if (!text) return fallback;
  try {
    const stored = JSON.parse(text) as Partial<Record<keyof LogFilters, unknown>>;
    const pick = <T extends string>(value: unknown, known: T[], otherwise: T[]): T[] =>
      Array.isArray(value) ? known.filter((k) => value.includes(k)) : otherwise;
    return {
      types: pick(stored.types, TYPES, fallback.types),
      sources: pick(stored.sources, SOURCES, fallback.sources),
      noticed: typeof stored.noticed === 'boolean' ? stored.noticed : fallback.noticed,
      edits: typeof stored.edits === 'boolean' ? stored.edits : fallback.edits,
    };
  } catch {
    return fallback;
  }
}

export const stringifyFilters = (filters: LogFilters): string => JSON.stringify(filters);
