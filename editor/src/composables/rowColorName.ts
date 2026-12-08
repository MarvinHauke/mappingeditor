import { ROW_COLORS } from '../constants/colors';

/**
 * The colour a row is drawn in: a mapping stores one of the toolbar's values, which the theme draws
 * as its own `--row-n`; any other stored value is drawn as it is.
 */
export function rowColorName(stored: string | undefined): string | undefined {
  const n = ROW_COLORS.findIndex((c) => c.value === stored);
  return n < 0 ? stored : `var(--row-${n + 1})`;
}
