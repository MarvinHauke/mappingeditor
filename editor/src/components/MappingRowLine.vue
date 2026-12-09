<script setup lang="ts">
/**
 * One mapping row drawn as the NerdSEQ draws it (plan 0004 step 1): row number, source base,
 * function, extra, the run mark, destination base, function, extra. The cell texts are the core's
 * cellText. The popup of the open cell comes in through the `popup` slot.
 */
import { computed } from 'vue';
import { calcResult, cellText, fieldHelp, type MappingDocument, type Row, type Version } from '@/core';
import { fieldAt, STOPS } from '../composables/tableCursor';
import { litRows } from '../composables/useRowLight';
import { rowColorName } from '../composables/rowColorName';
import { tripletOf, rowNumber } from '../services/rowWords';

const props = defineProps<{
  row: Row;
  version: Version;
  /** The row's index format (a change redraws the row number). */
  displayRowIndexAsHex: boolean;
  /** The column under the cursor, when the cursor is in this row. */
  cursorCol: number | null;
  /** The column whose popup is open. */
  openCol: number | null;
  selected: boolean;
  warning: boolean;
  /** The row whose SKIP jumps over this one (the run mark X). */
  skippedBy: number | null;
  /** The mapping, for a CALC's result from the start values. */
  document: MappingDocument;
  /** The help text of the row number. */
  numberHelp: string;
  color?: string;
  /** The number to show, when the line is a preview of another row's content. */
  shownIndex?: number;
  /** An import preview line: inert, no stops, no help, not lit. */
  preview?: boolean;
  /** The first and last marked stop of this row (plan 0012). */
  marked?: [number, number] | null;
}>();

const isMarked = (col: number): boolean => !!props.marked && col >= props.marked[0] && col <= props.marked[1];

const emit = defineEmits<{
  number: [event: MouseEvent];
  field: [col: number, event: MouseEvent];
}>();

const cells = computed(() => Array.from({ length: STOPS - 1 }, (_, i) => {
  const col = i + 1;
  const { side, field } = fieldAt(col)!;
  const triplet = tripletOf(props.row[side]);
  return {
    col, field,
    cell: cellText(side, field, triplet, props.version),
    help: [fieldHelp(side, field, triplet, props.version, props.row.index), calcResult(side, triplet, props.document)].filter(Boolean).join(' · '),
  };
}));

// Decision 46: X names its SKIP
const runHelp = computed(() => (props.skippedBy === null
  ? 'Row status >: this row runs'
  : `X: a SKIP in row ${(void props.displayRowIndexAsHex, rowNumber(props.skippedBy))} can skip this row`));

// displayRowIndexAsHex is read so the number follows the setting
// A variable pointed at in the Variables panel lights the numbers of the rows it uses
const lit = computed(() => !props.preview && litRows.value.has(props.row.index));
const number = computed(() => (void props.displayRowIndexAsHex, rowNumber(props.shownIndex ?? props.row.index)));
</script>

<template>
  <div class="mrl-line" :style="{ backgroundColor: rowColorName(color) }">
    <span
      class="mrl-stop mrl-num"
      :class="{ 'mrl-cursor': cursorCol === 0, 'mrl-selected': selected, 'mrl-warning': warning, 'mrl-marked': isMarked(0), 'mrl-lit': lit }"
      :data-stop="preview ? undefined : row.index + ':0'"
      :data-help="preview ? undefined : numberHelp"
      :tabindex="preview ? undefined : cursorCol === 0 ? 0 : -1"
      @click="emit('number', $event)"
    >{{ number }}<span v-if="warning" class="mrl-mark">!</span></span>

    <template v-for="c in cells" :key="c.col">
      <span
        v-if="c.col === 4"
        class="mrl-run"
        :class="{ 'mrl-skipped': skippedBy !== null }"
        :data-help="preview ? undefined : runHelp"
      >{{ skippedBy !== null ? 'X' : '>' }}</span>
      <span class="mrl-slot">
        <span
          class="mrl-stop"
          :class="['mrl-' + c.field, { 'mrl-cursor': cursorCol === c.col, 'mrl-empty': c.cell.empty, 'mrl-unknown': !c.cell.known, 'mrl-marked': isMarked(c.col) }]"
          :data-stop="preview ? undefined : row.index + ':' + c.col"
          :data-help="preview ? undefined : c.help"
          :tabindex="preview ? undefined : cursorCol === c.col ? 0 : -1"
          @click="emit('field', c.col, $event)"
        ><template v-for="(v, i) in c.cell.values" :key="i"><span v-if="i > 0 && c.cell.divider" class="mrl-divider">|</span><span :class="{ 'mrl-inverted': v.inverted }">{{ v.text }}</span></template></span>
        <slot v-if="openCol === c.col" name="popup" :col="c.col" />
      </span>
    </template>
    <slot />
  </div>
</template>

<style scoped>
.mrl-line {
  position: relative;
  display: flex;
  align-items: center;
  column-gap: 1ch;
  height: var(--row-height);
  padding: 0 1ch;
  white-space: pre;
}

.mrl-slot { position: relative; display: inline-block; }

/* A little room to the edge of the table's area when the cursor scrolls into view */
.mrl-stop {
  display: inline-block;
  height: var(--row-height);
  line-height: var(--row-height);
  cursor: pointer;
  outline: none;
  scroll-margin: var(--scroll-room);
}

/* Fixed widths, as on the device */
.mrl-num { width: 3ch; color: var(--dim); }
/* One class, before the warning, selected and marked rules, so those keep their colours */
.mrl-lit { background: color-mix(in srgb, var(--accent) 30%, transparent); }
.mrl-base { width: 5ch; }
.mrl-function { width: 5ch; }
.mrl-extra { width: 7ch; }
.mrl-run { width: 1ch; color: var(--dim); }
.mrl-skipped { color: var(--danger); }

.mrl-stop:hover { background: var(--line); }
.mrl-empty { color: var(--dim); }
.mrl-unknown { color: var(--unknown); }
.mrl-divider { color: var(--dim); }
.mrl-inverted { background: var(--fg); color: var(--bg); }

.mrl-warning { color: var(--warn); }
.mrl-mark { font-weight: bold; }
.mrl-selected { background: var(--accent); color: var(--bg); }

.mrl-marked { background: var(--selection); }

/* The cursor block, as on the device: inverted */
.mrl-stop.mrl-cursor { background: var(--fg); color: var(--bg); }
.mrl-num.mrl-cursor.mrl-selected { background: var(--fg); color: var(--bg); box-shadow: 0 0 0 2px var(--accent); }
.mrl-cursor .mrl-inverted { background: var(--bg); color: var(--fg); }
.mrl-cursor .mrl-divider { color: var(--bg); }
</style>
