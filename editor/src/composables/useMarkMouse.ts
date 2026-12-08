/**
 * Marking with the mouse (plan 0012 Decision 4): a drag across cells or row numbers marks what lies
 * between, Shift+click marks up to the click. The table hands in its mousedown and mouseover; cells are found by their `data-stop`.
 */
import type { CursorPos } from './tableCursor';

function stopAt(event: MouseEvent): CursorPos | null {
  const stop = (event.target as HTMLElement).closest<HTMLElement>('[data-stop]')?.dataset.stop;
  if (!stop) return null;
  const [row, col] = stop.split(':').map(Number);
  return { row, col };
}

export function useMarkMouse(drag: (from: CursorPos, to: CursorPos) => void, shiftClick: (to: CursorPos) => void) {
  let from: CursorPos | null = null;
  let dragged = false;

  function down(event: MouseEvent): void {
    dragged = false;
    // Shift+click is the click's own business
    from = event.button === 0 && !event.shiftKey ? stopAt(event) : null;
  }

  function over(event: MouseEvent): void {
    if (!from) return;
    if (!(event.buttons & 1)) {
      from = null;
      return;
    }
    const to = stopAt(event);
    if (!to || (!dragged && to.row === from.row && to.col === from.col)) return;
    dragged = true;
    drag(from, to);
  }

  /**
   * True when a click was marking's: a Shift+click, or the one that ends a drag back on its first
   * cell. The table does nothing else with it.
   */
  function takes(event: MouseEvent, at: CursorPos): boolean {
    if (dragged) {
      dragged = false;
      return true;
    }
    if (event.shiftKey) shiftClick(at);
    return event.shiftKey;
  }

  return { down, over, takes };
}
