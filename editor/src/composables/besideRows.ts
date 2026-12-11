/**
 * Plain TypeScript (no DOM types): is a press in the table area's empty space (plan 0012 Decision 25)?
 * Empty is the scroll area, the table or a row's own box, never a cell, a row number or a popup (those
 * sit inside the line), and not the scroll area's scroll bars or another mouse button.
 */
export interface PressAt { target: unknown; clientX: number; clientY: number; button: number }
export interface ScrollBox { clientWidth: number; clientHeight: number; getBoundingClientRect(): { left: number; top: number } }

export function isBesideRows(event: PressAt, scroll: ScrollBox, isEmptyBox: (target: unknown) => boolean): boolean {
  if (event.button !== 0 || !isEmptyBox(event.target)) return false;
  const box = scroll.getBoundingClientRect();
  return event.clientX - box.left < scroll.clientWidth && event.clientY - box.top < scroll.clientHeight;
}
