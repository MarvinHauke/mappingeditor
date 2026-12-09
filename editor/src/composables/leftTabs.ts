/**
 * The left column's tabs (plan 0005 Decisions 12, 13, 24): which show, which one is pinned on top and
 * which one the rest of the column draws. Plain TypeScript.
 */
import type { PinnedTab } from './layoutRule';

export type LeftTab = PinnedTab;

export const TAB_NAMES: Record<LeftTab, string> = { selection: 'Selection', connections: 'Connections' };

export interface LeftTabs {
  shown: LeftTab[];
  /** The tab held open on top; only when there is another one to put below. */
  pinned: LeftTab | null;
  /** The tab drawn below a pinned one, or in the whole column. */
  open: LeftTab | null;
}

/** `panels`: what Settings → Panels leaves on; `wanted` and `pin`: what the user last chose. */
export function leftTabs(panels: Record<LeftTab, boolean>, wanted: LeftTab, pin: LeftTab | null): LeftTabs {
  const shown = (['selection', 'connections'] as const).filter((tab) => panels[tab]);
  const pinned = pin && shown.length > 1 ? pin : null;
  const open = pinned ? shown.find((tab) => tab !== pinned)! : shown.includes(wanted) ? wanted : shown[0] ?? null;
  return { shown: [...shown], pinned, open };
}
