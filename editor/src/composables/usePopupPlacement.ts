/**
 * Where an editor opens at its cell: below it, or above when the table's scroll area has no room
 * below but has above, and moved sideways into that area (popupFit). The side is chosen once, for the editor at its full height, so it does not jump while
 * lists fold and filter. Scrolls are instant: the page's smooth scrolling lets a second one cancel
 * the first.
 */
import { onMounted, ref, type Ref } from 'vue';
import { ROOM, opensAbove, sidewaysShift } from './popupFit';

function innerBox(el: HTMLElement): { top: number; left: number; right: number; bottom: number } {
  const r = el.getBoundingClientRect();
  const left = r.left + el.clientLeft;
  const top = r.top + el.clientTop;
  return { top, left, right: left + el.clientWidth, bottom: top + el.clientHeight };
}

export function usePopupPlacement(box: Ref<HTMLElement | null>, fullHeight: number) {
  const above = ref(false);

  onMounted(() => {
    const el = box.value;
    // Never wider than the area (less its edge room): the boxes' CSS caps itself with --popup-max, so the
    // area does not scroll sideways and the box can be shifted fully inside it
    const scroller = el?.closest<HTMLElement>('[data-scroll-area]');
    if (el && scroller) el.style.setProperty('--popup-max', Math.max(0, scroller.clientWidth - 2 * ROOM) + 'px');
    const anchor = el?.parentElement?.getBoundingClientRect();
    if (!el || !anchor) return;
    // The area's inner box: its scroll bars are not room for an editor
    const area = scroller ? innerBox(scroller) : { top: 0, left: 0, bottom: window.innerHeight, right: window.innerWidth };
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
