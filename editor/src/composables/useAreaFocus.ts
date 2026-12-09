/**
 * Moving between the screen's areas (plan 0004 Decision 58): Ctrl/⌘+←/→, F6. Each area returns to the
 * item that last had the focus in it. The areas are the elements marked `data-area` (AppShell).
 */
import { onBeforeUnmount, onMounted } from 'vue';
import { AREAS, neighbourArea, type Area } from './focusZones';

const FOCUSABLE = '[tabindex="0"], button:not(:disabled), input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled)';

export function useAreaFocus(focusTable: () => void) {
  const last = new Map<Area, HTMLElement>();

  const container = (area: Area): HTMLElement | null => document.querySelector<HTMLElement>(`[data-area="${area}"]`);
  const areaOf = (element: Element | null): Area | null =>
    (element?.closest<HTMLElement>('[data-area]')?.dataset.area as Area | undefined) ?? null;

  function remember(event: FocusEvent): void {
    const area = areaOf(event.target as Element);
    if (area) last.set(area, event.target as HTMLElement);
  }
  onMounted(() => document.addEventListener('focusin', remember));
  onBeforeUnmount(() => document.removeEventListener('focusin', remember));

  /** Focus goes to the area's last item, or its first one. */
  function enter(area: Area): boolean {
    if (area === 'table') {
      focusTable();
      return true;
    }
    const remembered = last.get(area);
    const target = remembered?.isConnected ? remembered : container(area)?.querySelector<HTMLElement>(FOCUSABLE);
    target?.focus();
    // A hidden item (a folded section) cannot take the focus: then nothing moved
    return !!target && document.activeElement === target;
  }

  /** One area to the right (+1) or left (-1); false when there is none. */
  function moveArea(direction: 1 | -1): boolean {
    const here = areaOf(document.activeElement) ?? 'table';
    const present = AREAS.filter((a) => container(a) !== null);
    const next = neighbourArea(present, here, direction);
    return next !== null && enter(next);
  }

  return { moveArea };
}
