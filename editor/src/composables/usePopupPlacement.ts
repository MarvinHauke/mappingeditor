/**
 * Where an editor opens at its cell: below it, or above when the table's scroll area has no room
 * below but has above, and moved sideways into that area (popupFit). The side is chosen once, for the editor at its full height, so it does not jump while
 * lists fold and filter. Scrolls are instant: the page's smooth scrolling lets a second one cancel
 * the first.
 */
import { onMounted, ref, type Ref } from 'vue';
import { opensAbove, sidewaysShift } from './popupFit';

export function usePopupPlacement(box: Ref<HTMLElement | null>, fullHeight: number) {
  const above = ref(false);

  onMounted(() => {
    const el = box.value;
    const anchor = el?.parentElement?.getBoundingClientRect();
    if (!el || !anchor) return;
    const area = el.closest('[data-scroll-area]')?.getBoundingClientRect()
      ?? { top: 0, left: 0, bottom: window.innerHeight, right: window.innerWidth };
    above.value = opensAbove(anchor, area, Math.max(el.offsetHeight, fullHeight));
    // After the class has moved it
    requestAnimationFrame(() => {
      const popup = box.value;
      if (!popup) return;
      popup.style.translate = sidewaysShift(popup.getBoundingClientRect(), area) + 'px 0';
      popup.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    });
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
