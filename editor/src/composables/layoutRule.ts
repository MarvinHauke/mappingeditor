/**
 * The layout rule (plan 0005): from the window's size and the user's choices to what each side
 * column does, how Variables is drawn and where a pinned split lies. The components only draw its
 * answer; what the Selection panel folds is measured (useFitSteps). Plain TypeScript, sizes in pixels.
 */

export type ColumnSide = 'left' | 'right';
export type ColumnState = 'open' | 'strip' | 'drawer' | 'hidden';
export type PinnedTab = 'selection' | 'connections';
/** One column always (plan 0005 Decision 36): it scrolls; folded to one line only where very little height is left. */
export type VariablesForm = 'full' | 'line';

export interface LayoutInput {
  width: number;
  height: number;
  pinned?: PinnedTab | null;
  /** The height the user dragged the pinned part to; null or absent: what the tab needs. */
  splitHeight?: number | null;
  /** A History or Problems tab is pinned below Variables (plan 0005 Decision 36). */
  rightPinned?: boolean;
  /** The height the user dragged the right column's main part to (with the tab bar); null or absent: what Variables needs (plan 0015 Decision 9). */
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
  /** The main part's height with a pinned tab below it (kept between its range); null without a pin. */
  variablesHeight: number | null;
  /** What the bar between the main part and the pinned tab can drag it to; null: no pin or no room for a bar. */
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
  // As wide as the left, so a problem fits one line (Decision 38)
  right: { min: COLUMN_MIN.right, max: 560, share: 0.3 },
};

const TAB_BAR = 32;
/** What a pinned tab takes when not dragged, without its tab bar. */
const NEED: Record<PinnedTab, number> = { selection: 630, connections: 260 };
/** The least a part of a split left column can be dragged to. */
const PART_MIN = 120;

/** What the Variables list needs below its tab bar: the Values | Uses line, the head line and 16 variables (VariablesPanel's styles), with the body's padding. */
const VARIABLES_NEED = 24 + 4 + 17 * 20 + 22;
/** The least a pinned tab keeps below the bar (its tab bar and a few lines), the least of the main part's body, and below which Variables folds to its line. */
const LOG_MIN = 180;
const MAIN_BODY_MIN = 60;
const LINE_BELOW = 100;
/** The resize bar. */
const BAR = 7;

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

  // A pinned tab sits below the main part, with the bar between; the bar sizes the main part, tab bar included
  let variablesHeight: number | null = null;
  let variablesRange: { min: number; max: number } | null = null;
  if (input.rightPinned) {
    const min = TAB_BAR + MAIN_BODY_MIN;
    const max = columnHeight - BAR - TAB_BAR - LOG_MIN;
    variablesRange = max >= min ? { min, max } : null;
    variablesHeight = variablesRange ? clamp(input.variablesHeight ?? TAB_BAR + VARIABLES_NEED, min, max) : null;
  }
  const body = (variablesHeight ?? columnHeight) - TAB_BAR;
  const variables: VariablesForm = body < LINE_BELOW ? 'line' : 'full';
  return {
    ...columns(input),
    variables,
    split,
    variablesHeight,
    variablesRange,
  };
}
