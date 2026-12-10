/** The right column's choices, kept across reloads: tab, pin and the height of the main part (plan 0005 Decision 36, plan 0015 Decision 9). */
import { computed, ref, watch, type Ref } from 'vue';
import { rightTabs, type PinnableTab, type RightTab } from './rightTabs';

const TAB_KEY = 'nerdseq-right-tab';
const PIN_KEY = 'nerdseq-right-pin';
// A new key: the old one held the Variables panel's height, this one the main part's, tab bar included
const SPLIT_KEY = 'nerdseq-right-main';
localStorage.removeItem('nerdseq-right-split');

const asTab = (stored: string | null): RightTab | null => (stored === 'variables' || stored === 'history' || stored === 'problems' ? stored : null);

export function useRightColumn(showVariables: Ref<boolean>, showLog: Ref<boolean>) {
  const wanted = ref<RightTab>(asTab(localStorage.getItem(TAB_KEY)) ?? 'variables');
  const stored = asTab(localStorage.getItem(PIN_KEY));
  /** Nothing is pinned by default. */
  const pin = ref<PinnableTab | null>(stored === 'history' || stored === 'problems' ? stored : null);
  /** The main part's dragged height while a tab is pinned; null: what Variables needs. */
  const variablesHeight = ref<number | null>(Number(localStorage.getItem(SPLIT_KEY)) || null);

  const keep = (key: string, value: string | number | null): void => {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, String(value));
  };
  watch(wanted, (value) => keep(TAB_KEY, value));
  watch(pin, (value) => keep(PIN_KEY, value));
  watch(variablesHeight, (value) => keep(SPLIT_KEY, value));

  const tabs = computed(() => rightTabs({ variables: showVariables.value, log: showLog.value }, wanted.value, pin.value));
  return { tabs, wanted, pin, variablesHeight };
}
