/**
 * Where an editor opens at its cell: below it, or above when the window has no room below but has
 * above. The side is chosen once, for the editor at its full height, so it does not jump while
 * lists fold and filter. Scrolls are instant: the page's smooth scrolling lets a second one cancel
 * the first.
 */
import { onMounted, ref, type Ref } from 'vue';

/**
 * The panel bar at the top and the help line at the bottom cover the window's edges; as the editors'
 * scroll-margin-top and --help-line-space (theme) have them.
 */
const TOP = 48;
const BOTTOM = 32;

export function usePopupPlacement(box: Ref<HTMLElement | null>, fullHeight: number) {
  const above = ref(false);

  onMounted(() => {
    const el = box.value;
    const anchor = el?.parentElement?.getBoundingClientRect();
    if (!el || !anchor) return;
    const height = Math.max(el.offsetHeight, fullHeight);
    above.value = anchor.bottom + height > window.innerHeight - BOTTOM && anchor.top - height >= TOP;
    // After the class has moved it
    requestAnimationFrame(() => box.value?.scrollIntoView({ block: 'nearest', behavior: 'instant' }));
  });

  return { above };
}

/**
 * Brings a list's line into view by scrolling the list alone, never the page. The list must not be
 * positioned: line and list measure their offsetTop from the same box.
 */
export function scrollWithin(list: HTMLElement | null, index: number): void {
  const line = list?.children[index] as HTMLElement | undefined;
  if (!list || !line) return;
  const top = line.offsetTop - list.offsetTop;
  if (top < list.scrollTop) list.scrollTop = top;
  else if (top + line.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top + line.offsetHeight - list.clientHeight;
}
