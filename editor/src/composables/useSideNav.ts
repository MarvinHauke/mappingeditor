/**
 * Moving inside the side columns (plan 0004 Decision 58): the elements marked `data-group="name"` are
 * the column's groups (several elements of one name make one group). Tab / Shift+Tab move one group,
 * the arrows one item inside it; each group is one tab stop (roving tabindex: the remembered item 0,
 * the rest -1) and returns to the item it was left on. Nothing wraps.
 */
import { onBeforeUnmount, onMounted } from 'vue';
import { nearestItem, type Direction } from './focusZones';
import type { MoveAction } from './keyTable';
import { showHelpResult } from './useHelpLine';

const SIDE = '[data-area="left"], [data-area="right"]';
const ITEM = 'button:not(:disabled), input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), [data-item]';
const DIRECTION: Partial<Record<MoveAction, Direction>> = { cursorUp: 'up', cursorDown: 'down', cursorLeft: 'left', cursorRight: 'right' };

const visible = (el: HTMLElement): boolean => el.getClientRects().length > 0;

export function useSideNav() {
  /** Keyed by area and group name (two areas may use one name). */
  const remembered = new Map<string, HTMLElement>();
  const keyOf = (el: Element, name: string): string => `${areaOf(el)?.dataset.area ?? ''}:${name}`;
  /** The area the focus was last in: Esc after a text box (the focus then on the page) knows where it came from. */
  let lastArea: string | null = null;
  let pending = false;

  const areaOf = (el: Element): HTMLElement | null => el.closest<HTMLElement>('[data-area]');
  const groupName = (el: Element): string | null => el.closest<HTMLElement>('[data-group]')?.dataset.group ?? null;

  /** The groups of an area in page order, with their visible items. */
  function groupsIn(area: Element): Map<string, HTMLElement[]> {
    const groups = new Map<string, HTMLElement[]>();
    area.querySelectorAll<HTMLElement>('[data-group]').forEach((el) => {
      const items = [...(el.matches(ITEM) ? [el] : []), ...el.querySelectorAll<HTMLElement>(ITEM)].filter(visible);
      if (!items.length) return;
      const name = el.dataset.group!;
      groups.set(name, [...(groups.get(name) ?? []), ...items.filter((i) => !groups.get(name)?.includes(i))]);
    });
    return groups;
  }

  /** The item a group is entered at: where it was left, else its first. */
  const entry = (name: string, items: HTMLElement[]): HTMLElement => {
    const kept = remembered.get(keyOf(items[0], name));
    return kept && items.includes(kept) ? kept : items[0];
  };

  /** Roving tabindex: one tab stop per group. */
  function refresh(): void {
    pending = false;
    const current = new Set<HTMLElement>();
    document.querySelectorAll<HTMLElement>(SIDE).forEach((area) => {
      groupsIn(area).forEach((items, name) => {
        const stop = entry(name, items);
        for (const item of items) {
          current.add(item);
          const want = item === stop ? '0' : '-1';
          if (item.getAttribute('tabindex') !== want) item.setAttribute('tabindex', want);
          item.dataset.roving = '';
        }
      });
    });
    // What was an item and no longer is (a line after the mode changed) leaves the tab order
    document.querySelectorAll<HTMLElement>('[data-roving]').forEach((el) => {
      if (current.has(el)) return;
      el.removeAttribute('tabindex');
      delete el.dataset.roving;
    });
  }
  function later(): void {
    if (pending) return;
    pending = true;
    queueMicrotask(refresh);
  }

  function noted(event: FocusEvent): void {
    const el = event.target as HTMLElement;
    lastArea = areaOf(el)?.dataset.area ?? lastArea;
    const name = groupName(el);
    if (name && areaOf(el)?.matches(SIDE)) {
      remembered.set(keyOf(el, name), el);
      later();
    }
  }

  let observer: MutationObserver | null = null;
  onMounted(() => {
    document.addEventListener('focusin', noted);
    observer = new MutationObserver(later);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
    later();
  });
  onBeforeUnmount(() => {
    document.removeEventListener('focusin', noted);
    observer?.disconnect();
  });

  /**
   * An item or group step from `target` in a side column. False when the target is in no group (the
   * key goes on its way); true when it was taken, also at an edge.
   */
  function move(action: MoveAction, target: HTMLElement): boolean {
    const area = areaOf(target);
    const name = groupName(target);
    if (!area?.matches(SIDE) || !name) return false;
    const groups = groupsIn(area);
    const items = groups.get(name) ?? [];
    if (action === 'nextGroup' || action === 'prevGroup') {
      const names = [...groups.keys()];
      const next = names[names.indexOf(name) + (action === 'nextGroup' ? 1 : -1)];
      if (next === undefined) {
        showHelpResult(action === 'nextGroup' ? 'Last group of this column · Ctrl/⌘+→ or F6 for the next area' : 'First group of this column · Ctrl/⌘+← or Shift+F6 for the previous area');
      } else {
        entry(next, groups.get(next)!).focus();
      }
      return true;
    }
    const direction = DIRECTION[action];
    if (!direction) return false;
    const from = items.indexOf(target);
    if (from < 0) return false;
    const to = nearestItem(items.map((i) => i.getBoundingClientRect()), from, direction);
    if (to !== null) items[to].focus();
    return true;
  }

  /** The focus was last in a side column and now rests on the page (a text box was left). */
  const restsAfterSide = (): boolean => (lastArea === 'left' || lastArea === 'right') && document.activeElement === document.body;

  return { move, restsAfterSide };
}
