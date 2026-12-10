/**
 * The layout rule (plan 0005): from the window's size and the user's choices to what each side
 * column does, how Variables is drawn and where a pinned split lies. The components only draw its
 * answer; what the Selection panel folds is measured (useFitSteps). Plain TypeScript, sizes in pixels.
 */

export type ColumnSide = 'left' | 'right';
export type ColumnState = 'open' | 'strip' | 'drawer' | 'hidden';
export type PinnedTab = 'selection' | 'connections';
export type VariablesForm = 'full' | 'two' | 'line';

export interface LayoutInput {
  width: number;
  height: number;
  pinned?: PinnedTab | null;
  /** The height the user dragged the pinned part to; null or absent: what the tab needs. */
  splitHeight?: number | null;
  /** The height the user dragged the Variables panel to; null or absent: what its form needs (plan 0015 Decision 9). */
  variablesHeight?: number | null;
  /** The folded column the user opened from its strip. */
  drawer?: ColumnSide | null;
  /** Columns with no panel to show (Settings → Panels) take no room. */
  empty?: Partial<Record<ColumnSide, boolean>>;
}

export interface ColumnLayout {
  state: ColumnState;
  /** What the column takes beside the table, or, as a drawer, over it. */
  width: number;
}

export interface Layout {
  left: ColumnLayout;
  right: ColumnLayout;
  variables: VariablesForm;
  /** The pinned part's height in the left column; null without a pin. */
  split: number | null;
  /** The Variables panel's height when dragged (kept between its range); null: as high as its form is. */
  variablesHeight: number | null;
  /** What the bar between Variables and the History can drag it to; null: no room for a bar. */
  variablesRange: { min: number; max: number } | null;
}

export const HEADER_HEIGHT = 44;
export const HELP_LINE_HEIGHT = 28;
/** The mapping table's row at the device's widths (Decision 23). */
export const TABLE_WIDTH = 430;
export const STRIP_WIDTH = 32;
/** The least an open column is wide, and a drawer's width. */
export const COLUMN_MIN: Record<ColumnSide, number> = { left: 340, right: 280 };

const WIDTHS = {
  // The left column holds the long names: it takes more of the room left over (Decision 25)
  left: { min: COLUMN_MIN.left, max: 560, share: 0.3 },
  right: { min: COLUMN_MIN.right, max: 400, share: 0.2 },
};

const TAB_BAR = 32;
/** What a pinned tab takes when not dragged, without its tab bar. */
const NEED: Record<PinnedTab, number> = { selection: 630, connections: 260 };
/** The least a part of a split left column can be dragged to. */
const PART_MIN = 120;

/** The Variables panel's height with the column's padding (VariablesPanel's styles; the Uses table's head line counted for both tabs, so switching does not move the Log). */
const VARIABLES_HEIGHT = { full: 412, two: 252 };
const LOG_MIN = 180;
/** What VARIABLES_HEIGHT holds besides the panel itself: the column's padding and gap. */
const VARIABLES_OVERHEAD = 20;

const clamp = (n: number, low: number, high: number): number => Math.max(low, Math.min(high, n));

/** Left folds first, then right, when the table no longer fits between them. */
function columnStates({ width, drawer, empty }: LayoutInput): Record<ColumnSide, ColumnState> {
  const state: Record<ColumnSide, ColumnState> = {
    left: empty?.left ? 'hidden' : 'open',
    right: empty?.right ? 'hidden' : 'open',
  };
  const taken = (side: ColumnSide): number =>
    (state[side] === 'open' ? WIDTHS[side].min : state[side] === 'hidden' ? 0 : STRIP_WIDTH);
  for (const side of ['left', 'right'] as const) {
    if (state[side] === 'open' && taken('left') + TABLE_WIDTH + taken('right') > width) state[side] = 'strip';
  }
  if (drawer && state[drawer] === 'strip') state[drawer] = 'drawer';
  return state;
}

/** Open columns grow with the room left over, up to their limit (Decision 25). */
function columns(input: LayoutInput): Record<ColumnSide, ColumnLayout> {
  const state = columnStates(input);
  const needed = (side: ColumnSide): number =>
    (state[side] === 'open' ? WIDTHS[side].min : state[side] === 'hidden' ? 0 : STRIP_WIDTH);
  const spare = Math.max(0, input.width - TABLE_WIDTH - needed('left') - needed('right'));
  const column = (side: ColumnSide): ColumnLayout => {
    const { min, max, share } = WIDTHS[side];
    const width = state[side] === 'open' ? Math.min(max, Math.floor(min + spare * share))
      : state[side] === 'drawer' ? min
        : state[side] === 'strip' ? STRIP_WIDTH : 0;
    return { state: state[side], width };
  };
  return { left: column('left'), right: column('right') };
}

export function layoutFor(input: LayoutInput): Layout {
  const columnHeight = Math.max(0, input.height - HEADER_HEIGHT - HELP_LINE_HEIGHT);
  const { pinned, splitHeight } = input;
  // A pinned tab takes the height it needs, and leaves the part below its least (Decision 21)
  const split = pinned
    ? clamp(splitHeight ?? NEED[pinned] + TAB_BAR, PART_MIN, Math.max(PART_MIN, columnHeight - PART_MIN))
    : null;

  const fits = (variables: number): boolean => columnHeight - variables >= LOG_MIN;
  const automatic: VariablesForm = fits(VARIABLES_HEIGHT.full) ? 'full' : fits(VARIABLES_HEIGHT.two) ? 'two' : 'line';

  // The bar drags the Variables panel between its compact form (two columns) and what leaves the History its least
  const min = VARIABLES_HEIGHT.two - VARIABLES_OVERHEAD;
  const max = columnHeight - LOG_MIN - VARIABLES_OVERHEAD;
  const variablesRange = max >= min ? { min, max } : null;
  const dragged = variablesRange && input.variablesHeight != null ? clamp(input.variablesHeight, min, max) : null;
  const variables: VariablesForm = dragged === null ? automatic : dragged >= VARIABLES_HEIGHT.full - VARIABLES_OVERHEAD ? 'full' : 'two';
  return {
    ...columns(input),
    variables,
    split,
    variablesHeight: dragged,
    variablesRange,
  };
}
