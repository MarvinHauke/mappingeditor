/**
 * Seen marks on the Problems list (plan 0015 Decision 8): a problem is marked by its kind, row and
 * text, per slot. A seen problem dims and moves to the bottom; a mark of a problem that is gone is
 * dropped, so one that comes back is new. Plain TypeScript.
 */

/** What a mark needs of a problem (the analyzer's warning has more): its key, free of the row number format. */
export interface ProblemLike {
  key: string;
}

export type ProblemSlot = 'A' | 'B';

export const problemKey = (p: ProblemLike): string => p.key;

export interface ProblemLine<T extends ProblemLike = ProblemLike> {
  problem: T;
  seen: boolean;
}

/** The unseen problems first, the seen ones after; each part keeps the analyzer's order. */
export function problemLines<T extends ProblemLike>(problems: T[], seen: ReadonlySet<string>): ProblemLine<T>[] {
  const lines = problems.map((problem) => ({ problem, seen: seen.has(problemKey(problem)) }));
  return lines.filter((l) => !l.seen).concat(lines.filter((l) => l.seen));
}

/** The tab's count: the unseen ones, and how many are seen. */
export function problemCounts(problems: ProblemLike[], seen: ReadonlySet<string>): { unseen: number; seen: number } {
  const seenCount = problems.filter((p) => seen.has(problemKey(p))).length;
  return { unseen: problems.length - seenCount, seen: seenCount };
}

/** The marks that still belong to a problem. `keepOnEmpty`: an empty list may only be a slot not analysed yet, so it drops nothing. */
export function pruneSeen(seen: ReadonlySet<string>, problems: ProblemLike[], keepOnEmpty = false): Set<string> {
  if (keepOnEmpty && problems.length === 0) return new Set(seen);
  const present = new Set(problems.map(problemKey));
  return new Set(Array.from(seen).filter((key) => present.has(key)));
}

export function toggleSeen(seen: ReadonlySet<string>, problem: ProblemLike): Set<string> {
  const next = new Set(seen);
  const key = problemKey(problem);
  if (!next.delete(key)) next.add(key);
  return next;
}

export interface SeenStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const storageKey = (slot: ProblemSlot): string => `problems-seen-${slot}`;

export function loadSeen(storage: SeenStorage, slot: ProblemSlot): Set<string> {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(storageKey(slot)) ?? '[]');
    return new Set(Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === 'string') : []);
  } catch {
    return new Set();
  }
}

export function saveSeen(storage: SeenStorage, slot: ProblemSlot, seen: ReadonlySet<string>): void {
  storage.setItem(storageKey(slot), JSON.stringify(Array.from(seen)));
}
