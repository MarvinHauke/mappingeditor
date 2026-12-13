<script setup lang="ts">
/**
 * The comments of a mark of two rows or more (plan 0008 Decision 22): one field per marked row, empty
 * ones included, each a line until focused. Leaving a field is one undo step (as RowCommentBox); at most
 * MAX_SHOWN rows, then "n more".
 */
import RowCommentBox from './RowCommentBox.vue';
import { rowNumber } from '../services/rowWords';

const MAX_SHOWN = 8;

const props = defineProps<{
  rows: number[];
  comments: Record<number, string>;
  isLocked: boolean;
  /** Row numbers follow the setting. */
  displayRowIndexAsHex: boolean;
}>();
const emit = defineEmits<{ change: [row: number, text: string] }>();

const name = (row: number): string => {
  void props.displayRowIndexAsHex; // read so the numbers redraw when the format changes
  return rowNumber(row);
};
</script>

<template>
  <div class="mc-list">
    <div v-for="row in rows.slice(0, MAX_SHOWN)" :key="row" class="mc-line" :data-group="'comment-' + row">
      <span class="mc-num">{{ name(row) }}</span>
      <RowCommentBox
        inline :row="row" :text="comments[row] ?? ''" :is-locked="isLocked"
        :aria-label="'Comment of row ' + name(row)" :data-help="'Comment of row ' + name(row) + ': a note on this row, saved in JSON and Markdown, not in the .MAP · Esc leaves'"
        @change="(at, text) => emit('change', at, text)"
      />
    </div>
    <div v-if="rows.length > MAX_SHOWN" class="mc-more">{{ rows.length - MAX_SHOWN }} more rows · mark fewer to edit their comments</div>
  </div>
</template>

<style scoped>
.mc-list { display: flex; flex-direction: column; gap: 3px; }
.mc-line { display: flex; align-items: flex-start; gap: 6px; }
.mc-num { flex: none; width: 3ch; padding-top: 4px; color: var(--dim); text-align: right; }
.mc-line > :last-child { flex: 1; min-width: 0; }
.mc-more { color: var(--dim); font-size: var(--text-tiny); }
</style>
