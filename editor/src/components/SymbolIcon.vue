<script setup lang="ts">
/**
 * The app's symbols (plan 0008 Decision 20): small inline SVGs, drawn as a stroke in the text colour,
 * so they look the same in every font. One symbol per meaning: close/clear, fold (› folded, ⌄ open),
 * step (⌃ ⌄), download, check (seen, current entry), cut, lock (closed / open),
 * external (opens in a new tab).
 */
export type SymbolName = 'close' | 'chevron-right' | 'chevron-down' | 'chevron-up' | 'download' | 'check' | 'cut' | 'lock' | 'lock-open' | 'external';

const PATHS: Record<SymbolName, string[]> = {
  close: ['M2.5 2.5L9.5 9.5M9.5 2.5L2.5 9.5'],
  'chevron-right': ['M4.5 2.5L8 6L4.5 9.5'],
  'chevron-down': ['M2.5 4.5L6 8L9.5 4.5'],
  'chevron-up': ['M2.5 7.5L6 4L9.5 7.5'],
  download: ['M6 1.5V7.5M3.5 5.5L6 8L8.5 5.5M2.5 10.5H9.5'],
  check: ['M2.5 6.5L5 9L9.5 3.5'],
  // rows cut off: an arrow each way
  cut: ['M6 1.5V10.5M3.5 4L6 1.5L8.5 4M3.5 8L6 10.5L8.5 8'],
  // an arrow up and to the right
  external: ['M3.5 8.5L8.5 3.5M4.5 3.5H8.5V7.5'],
  // the body first: a locked padlock fills it
  lock: ['M2.5 5.5H9.5V10.5H2.5Z', 'M4 5.5V4A2 2 0 0 1 8 4V5.5'],
  // the shackle lifted on one side
  'lock-open': ['M2.5 5.5H9.5V10.5H2.5Z', 'M4 5.5V4A2 2 0 0 1 7.5 3'],
};

withDefaults(defineProps<{ name: SymbolName; size?: 12 | 14; filled?: boolean }>(), { size: 12, filled: false });
</script>

<template>
  <svg
    class="sym" :width="size" :height="size" viewBox="0 0 12 12" fill="none" stroke="currentColor"
    stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"
  >
    <path v-for="(d, i) in PATHS[name]" :key="i" :d="d" :fill="filled && name === 'lock' && i === 0 ? 'currentColor' : 'none'" />
  </svg>
</template>

<style scoped>
.sym { display: inline-block; flex: none; vertical-align: -2px; }
</style>
