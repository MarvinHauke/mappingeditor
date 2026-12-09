/**
 * The layout rule (plan 0005): from the window's size and the user's choices to what each side
 * column does, how Variables is drawn and which Selection sections fold. The components only draw
 * its answer. Plain TypeScript, sizes in pixels.
 */

export type ColumnSide = 'left' | 'right';
export type ColumnState = 'open' | 'strip' | 'drawer' | 'hidden';
export type PinnedTab = 'selection' | 'connections';
export type VariablesForm = 'full' | 'two' | 'line';
/** Which Selection sections are folded to their title line (Decision 22). */
export interface SelectionFolds { warnings: boolean; values: boolean; comment: boolean }

export interface LayoutInput {
  width: number;
  height: number;
  pinned?: PinnedTab | null;
  /** The height the user dragged the pinned part to; null or absent: what the tab needs. */
  splitHeight?: number | null;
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
  folds: SelectionFolds;
}

export const HEADER_HEIGHT = 44;
export const HELP_LINE_HEIGHT = 28;
/** The mapping table's row at the device's widths (Decision 23). */
export const TABLE_WIDTH = 430;
export const STRIP_WIDTH = 32;
/** The least an open column is wide, and a drawer's width. */
export const COLUMN_MIN: Record<ColumnSide, number> = { left: 340, right: 280 };

const WIDTHS = {
  left: { min: COLUMN_MIN.left, max: 460, share: 0.25 },
  right: { min: COLUMN_MIN.right, max: 380, share: 0.2 },
};

const TAB_BAR = 32;
/** What the tabs need, without their tab bar. Selection: unfolded (Decision 22: about 690 px window). */
const NEED: Record<PinnedTab, number> = { selection: 586, connections: 260 };
/** The least a part of a split left column can be dragged to. */
const PART_MIN = 120;
/** What folding a Selection section to its title line gives back, in the order they fold. */
const FOLD_SAVES: [keyof SelectionFolds, number][] = [['warnings', 40], ['values', 55], ['comment', 60]];

/** The Variables panel's height with the column's padding (VariablesPanel's styles). */
const VARIABLES_HEIGHT = { full: 416, two: 256 };
const LOG_MIN = 180;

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

function foldsFor(available: number): SelectionFolds {
  const folds: SelectionFolds = { warnings: false, values: false, comment: false };
  let needed = NEED.selection;
  for (const [section, saves] of FOLD_SAVES) {
    if (needed <= available) break;
    folds[section] = true;
    needed -= saves;
  }
  return folds;
}

export function layoutFor(input: LayoutInput): Layout {
  const columnHeight = Math.max(0, input.height - HEADER_HEIGHT - HELP_LINE_HEIGHT);
  const { pinned, splitHeight } = input;
  // A pinned tab takes the height it needs, and leaves the part below its least (Decision 21)
  const split = pinned
    ? clamp(splitHeight ?? NEED[pinned] + TAB_BAR, PART_MIN, Math.max(PART_MIN, columnHeight - PART_MIN))
    : null;
  const selectionPart = split === null ? columnHeight : pinned === 'selection' ? split : columnHeight - split;

  const fits = (variables: number): boolean => columnHeight - variables >= LOG_MIN;
  return {
    ...columns(input),
    variables: fits(VARIABLES_HEIGHT.full) ? 'full' : fits(VARIABLES_HEIGHT.two) ? 'two' : 'line',
    split,
    folds: foldsFor(selectionPart - TAB_BAR),
  };
}
