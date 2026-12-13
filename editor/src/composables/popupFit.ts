/**
 * Where an editor goes beside its cell so the table's scroll area shows it: above or below, and how
 * far to move it sideways. Plain TypeScript, window pixels.
 */
export interface Box { top: number; bottom: number; left: number; right: number }

/** Room kept to the area's edge, as --scroll-room. */
export const ROOM = 4;

/** Above only when there is no room below but there is above. */
export function opensAbove(cell: Box, area: Box, height: number): boolean {
  return cell.bottom + height > area.bottom - ROOM && cell.top - height >= area.top + ROOM;
}

/**
 * The sideways move that brings the editor into the area. What sticks out on the left can't be
 * scrolled to, so an editor wider than the area starts at its left edge.
 */
export function sidewaysShift(popup: Box, area: Box): number {
  const toLeftEdge = area.left + ROOM - popup.left;
  if (toLeftEdge > 0) return toLeftEdge;
  const over = popup.right - (area.right - ROOM);
  return over > 0 ? Math.max(-over, toLeftEdge) : 0;
}
