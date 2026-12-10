/** The right column's choice, kept across reloads: the height the Variables panel was dragged to (plan 0015 Decision 9). */
import { ref, watch } from 'vue';

const SPLIT_KEY = 'nerdseq-right-split';

export function useRightColumn() {
  /** Null: the Variables panel is as high as its form needs. */
  const variablesHeight = ref<number | null>(Number(localStorage.getItem(SPLIT_KEY)) || null);
  watch(variablesHeight, (value) => {
    if (value === null) localStorage.removeItem(SPLIT_KEY);
    else localStorage.setItem(SPLIT_KEY, String(value));
  });
  return { variablesHeight };
}
