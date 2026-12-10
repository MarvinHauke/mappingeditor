<script setup lang="ts">
/**
 * A value as the device draws it, the one look for every value (plan 0008 Decision 8): T/F, decimal,
 * hex, a thin bar for 0 to 4095. The Variables panel and the Selection panel both draw it; a text
 * without a number (a SKIP's TRUE) has no flag, hex or bar.
 */
defineProps<{
  flag?: string;
  text?: string;
  hex?: string;
  /** The bar's length, 0 to 1; null: no bar. */
  fill?: number | null;
  /** A value a row changes while running: dim (plan 0008 Decision 15). */
  dim?: boolean;
  /** The column headings instead of a value: T/F, DEC, HEX, 0–FFF. */
  head?: boolean;
}>();
</script>

<template>
  <span class="vr-row" :class="{ 'vr-dim': dim, 'vr-head': head }">
    <template v-if="head">
      <span class="vr-nums"><span class="vr-flag"><span class="vr-word">T/F</span></span><span class="vr-dec"><span class="vr-word">DEC</span></span><span class="vr-hex"><span class="vr-word">HEX</span></span></span>
      <span class="vr-word">0–FFF</span>
    </template>
    <template v-else>
    <span v-if="hex === undefined && text !== '?'" class="vr-text">{{ text }}</span>
    <span v-else class="vr-nums">
      <span class="vr-flag">{{ flag }}</span><span class="vr-dec">{{ text }}</span><span class="vr-hex">{{ hex }}</span>
    </span>
    <span v-if="fill != null" class="vr-bar"><span :style="{ width: fill * 100 + '%' }"></span></span>
    </template>
  </span>
</template>

<style scoped>
/* Fixed columns (plan 0008 Decisions 10, 17): T/F 1ch, decimal 4ch, hex 3ch, 2ch between the columns and before the bar, so a
   wide column breathes. The Selection panel sets the compact values (--vr-gap, --vr-pad, --vr-colgap) to keep its lines on the
   field grid (Decision 15). The widths are in ch; every line lines up on them. */
.vr-row { flex: 1; min-width: 0; display: grid; grid-template-columns: calc(8ch + 2 * var(--vr-gap, 2ch) + 2 * var(--vr-pad, 0px)) minmax(8px, 1fr); column-gap: var(--vr-colgap, 2ch); align-items: center; }
.vr-nums { display: flex; gap: var(--vr-gap, 2ch); white-space: pre; }
.vr-flag { width: 1ch; margin-right: var(--vr-pad, 0px); }
.vr-dec { width: 4ch; text-align: right; }
.vr-text { grid-column: 1 / -1; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.vr-hex { width: 3ch; margin-left: var(--vr-pad, 0px); color: var(--dim); }
.vr-bar { height: 6px; border: 1px solid var(--line); box-sizing: border-box; }
.vr-dim { color: var(--dim); }
.vr-dim .vr-bar span { background: var(--dim); }
/* The columns keep the row's font size (their widths are in ch); only the words are small */
.vr-head { color: var(--dim); }
.vr-word { font-size: var(--text-tiny); letter-spacing: 0.08em; white-space: nowrap; }
.vr-bar span { display: block; height: 100%; background: var(--accent); }
</style>
