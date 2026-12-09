/** The left column's choices (plan 0005 step 7), kept across reloads: tab, pin and split height. */
import { computed, ref, watch, type Ref } from 'vue';
import { leftTabs, type LeftTab } from './leftTabs';

const TAB_KEY = 'nerdseq-left-tab';
const PIN_KEY = 'nerdseq-left-pin';
const SPLIT_KEY = 'nerdseq-left-split';

const asTab = (stored: string | null): LeftTab | null => (stored === 'selection' || stored === 'connections' ? stored : null);

export function useLeftColumn(showSelection: Ref<boolean>, showConnections: Ref<boolean>) {
  const wanted = ref<LeftTab>(asTab(localStorage.getItem(TAB_KEY)) ?? 'selection');
  const pin = ref<LeftTab | null>(asTab(localStorage.getItem(PIN_KEY)));
  /** The pinned part's dragged height; null: what its tab needs. */
  const splitHeight = ref<number | null>(Number(localStorage.getItem(SPLIT_KEY)) || null);

  /** The Debug view over the rest part (plan 0015 step 3); not kept across reloads. Any programmatic tab request closes it. */
  const debug = ref(false);

  const keep = (key: string, value: string | number | null): void => {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, String(value));
  };
  watch(wanted, (value) => keep(TAB_KEY, value));
  watch(pin, (value) => keep(PIN_KEY, value));
  watch(splitHeight, (value) => keep(SPLIT_KEY, value));

  const tabs = computed(() => leftTabs({ selection: showSelection.value, connections: showConnections.value }, wanted.value, pin.value));

  return { tabs, wanted, pin, splitHeight, debug };
}
