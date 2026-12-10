/**
 * The right column's tabs (plan 0005 Decision 36): Variables | History | Problems. Which show, which
 * one is pinned below the main part and which one the main part draws. Plain TypeScript.
 */
export type RightTab = 'variables' | 'history' | 'problems';
export type PinnableTab = 'history' | 'problems';

export const RIGHT_TAB_NAMES: Record<RightTab, string> = { variables: 'Variables', history: 'History', problems: 'Problems' };

export interface RightTabs {
  shown: RightTab[];
  /** The tab held in view below Variables; only when Variables and a log tab both show. */
  pinned: PinnableTab | null;
  /** The tabs the main part offers: all shown but the pinned one. */
  main: RightTab[];
  /** The tab the main part draws. */
  open: RightTab | null;
}

/** `panels`: what Settings → Panels leaves on (the Log panel gives History and Problems); `wanted` and `pin`: what the user last chose. */
export function rightTabs(panels: { variables: boolean; log: boolean }, wanted: RightTab, pin: PinnableTab | null): RightTabs {
  const shown: RightTab[] = [...(panels.variables ? ['variables' as const] : []), ...(panels.log ? ['history' as const, 'problems' as const] : [])];
  const pinned = pin && panels.variables && panels.log ? pin : null;
  const main = shown.filter((tab) => tab !== pinned);
  return { shown, pinned, main, open: main.includes(wanted) ? wanted : main[0] ?? null };
}
