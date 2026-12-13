<script setup lang="ts">
/**
 * The Selection panel (plan 0005 Decisions 7, 14, 15): the mark if there is one, else the cursor
 * row. A row's six fields with long names, values, readers, warnings, comment and
 * colour; below them the actions (SelectionActions).
 */
import { computed, reactive, ref } from 'vue';
import { calcResult, tripletOf, type FieldName, type MappingDocument, type Mark, type Row, type Side, type Version } from '@/core';
import RowHalf from './RowHalf.vue';
import RowCommentBox from './RowCommentBox.vue';
import MarkComments from './MarkComments.vue';
import ColorSwatches from './ColorSwatches.vue';
import SelectionActions from './SelectionActions.vue';
import LearnSection from './LearnSection.vue';
import FoldTitle from './FoldTitle.vue';
import ValueRow from './ValueRow.vue';
import { useFitSteps } from '../composables/useFitSteps';
import { extraControlOf } from '../composables/fieldChoices';
import type { MidiLearn } from '../composables/useMidiLearn';
import { FIT_STEPS, clearLabel, fieldLines, fitAt, markScope, valueLine, type SelectionFit, type Shown } from '../composables/selectionView';
import { isWholeRows, markText } from '../composables/tableMark';
import type { BlockCommand } from '../composables/useTableMark';
import type { AnalyzerWarning } from '../composables/useStaticAnalyzer';
import { sourceShownValue, destinationShownValue, skipShownValue } from '../services/rowValues';
import { rowNumber } from '../services/rowWords';

const props = defineProps<{
  shown: Shown;
  mark: Mark | null;
  /** The first row shown. */
  row: Row;
  version: Version;
  /** For the values: its variables' start values. */
  mapping: MappingDocument;
  /** Row numbers follow the setting. */
  displayRowIndexAsHex: boolean;
  /** Every row's comment: the cursor row's, or a mark's rows'. */
  comments: Record<number, string>;
  color?: string;
  warnings: AnalyzerWarning[];
  /** Who reads and writes this row's result. */
  uses: string;
  isLocked: boolean;
  learn: MidiLearn;
  /** The pinned split's height: with the column's size, what the panel has to fit in. */
  room: number | null;
  hasBlock: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
}>();

const emit = defineEmits<{
  field: [row: number, side: Side, field: FieldName];
  clearHalf: [row: number, side: Side];
  comment: [row: number, text: string];
  color: [name: string | null];
  block: [command: BlockCommand];
  move: [direction: -1 | 1];
}>();

const title = computed(() => {
  void props.displayRowIndexAsHex;
  return props.mark ? 'Mark' : 'Row ' + rowNumber(props.row.index);
});
const clearsFields = computed(() => props.mark !== null && !isWholeRows(props.mark));
const clearText = computed(() => {
  void props.displayRowIndexAsHex;
  return clearLabel(props.mark, clearsFields.value, props.shown.rows, rowNumber);
});
const scope = computed(() => {
  void props.displayRowIndexAsHex;
  if (props.mark) return markScope(props.mark, rowNumber, markText(props.mark));
  return 'cursor row';
});

const halves = computed(() => (['source', 'destination'] as const).map((side) => {
  const view = props.row[side];
  const triplet = tripletOf(view);
  const value = side === 'source'
    ? sourceShownValue(props.row.source, props.mapping.variables)
    : destinationShownValue(props.row.destination, props.mapping.variables, props.version);
  const fields = fieldLines(side, triplet, props.version, props.row.index);
  return {
    side,
    title: side === 'source' ? 'Source' as const : 'Destination' as const,
    fields,
    value: valueLine(value, skipShownValue(side, view), fields[0].long === '—', calcResult(side, triplet, props.mapping)),
  };
}));
/** The value lines that have a value: Source, Destination. */
const shownValues = computed(() => halves.value.flatMap((half) => (half.value ? [{ side: half.side, title: half.side === 'source' ? 'Source' : 'Dest.', value: half.value }] : [])));
const learnSides = computed(() => (props.mark ? [] : (['source', 'destination'] as const)
  .filter((side) => extraControlOf(side, tripletOf(props.row[side])) === 'learn')));
/** A mark of two rows or more has a comment field for each; one row has the normal box. */
const manyRows = computed(() => props.shown.rows.length > 1);
const commentTitle = computed(() => {
  if (manyRows.value) return 'Comments (' + props.shown.rows.length + ' rows)';
  const text = props.comments[props.shown.rows[0]] ?? '';
  return text ? 'Comment: ' + text : 'Comment';
});
const learnSection = ref<InstanceType<typeof LearnSection> | null>(null);

// It never scrolls (Decision 22): sections fold until it fits, and one the user opened stays open
const panel = ref<HTMLElement | null>(null);
const opened = reactive({ warnings: false, values: false, comment: false });
const step = useFitSteps(panel, () => [
  props.row.index, props.mark !== null, props.shown.rows.length, props.warnings.length, props.uses, learnSides.value.length,
  props.learn.listening?.row, props.learn.error, props.room, ...Object.values(opened),
].join(), FIT_STEPS);
const folds = computed<SelectionFit>(() => fitAt(step.value));
const folded = (section: keyof typeof opened): boolean => folds.value[section] && !opened[section];
defineExpose({ focusLearn: (side: Side): void => learnSection.value?.focus(side) });
</script>

<template>
  <section ref="panel" class="sp-panel" :class="{ 'sp-compact': folds.compact }" aria-label="Selection">
    <div class="sp-title"><b>{{ title }}</b><span>{{ scope }}</span></div>

    <LearnSection
      ref="learnSection" :learn="learn" :row="mark ? null : row.index" :sides="learnSides" :is-locked="isLocked"
      :display-row-index-as-hex="displayRowIndexAsHex"
    />

    <template v-if="!mark">
      <RowHalf
        v-for="half in halves" :key="half.side" :data-group="half.side"
        :title="half.title" :row="row.index" :fields="half.fields" :is-locked="isLocked"
        @field="(field) => emit('field', row.index, half.side, field)"
        @clear="emit('clearHalf', row.index, half.side)"
      />
      <FoldTitle v-if="folds.values" data-group="values" title="Values" :folded="folded('values')" @toggle="opened.values = !opened.values" />
      <div v-else class="sp-heading">Values</div>
      <template v-if="!folded('values')">
        <div v-if="shownValues.length" class="sp-value sp-valuehead"><span></span><ValueRow head /></div>
        <div v-for="line in shownValues" :key="line.side" class="sp-value" :data-help="line.value.help ?? line.title + ' value: what the row holds without running'">
          <span class="sp-name">{{ line.title }}</span>
          <ValueRow :flag="line.value.flag" :text="line.value.text" :hex="line.value.hex" :fill="line.value.fill" />
        </div>
        <div class="sp-uses">{{ uses || 'No row reads this row' }}</div>
      </template>

      <template v-if="warnings.length">
        <FoldTitle v-if="folds.warnings" data-group="warnings" :title="'Warnings (' + warnings.length + ')'" :folded="folded('warnings')" @toggle="opened.warnings = !opened.warnings" />
        <div v-else class="sp-heading">Warnings ({{ warnings.length }})</div>
        <div v-for="warning in folded('warnings') ? [] : warnings.slice(0, 3)" :key="warning.id" class="sp-warning" data-group="warnings" :data-help="[warning.message, warning.details].filter(Boolean).join(' · ')">
          <span>! {{ warning.message }}</span>
        </div>
        <div v-if="warnings.length > 3 && !folded('warnings')" class="sp-uses">{{ warnings.length - 3 }} more in Checks</div>
      </template>

    </template>

    <FoldTitle v-if="folds.comment" data-group="notes" :title="commentTitle" :folded="folded('comment')" @toggle="opened.comment = !opened.comment" />
    <div v-else class="sp-heading">{{ manyRows ? 'Comments' : 'Comment' }}</div>
    <template v-if="!folded('comment')">
      <MarkComments
        v-if="manyRows" :rows="shown.rows" :comments="comments" :is-locked="isLocked" :display-row-index-as-hex="displayRowIndexAsHex"
        @change="(at, text) => emit('comment', at, text)"
      />
      <RowCommentBox v-else data-group="notes" :row="shown.rows[0]" :text="comments[shown.rows[0]] ?? ''" :is-locked="isLocked" @change="(at, text) => emit('comment', at, text)" />
    </template>

    <div class="sp-colour">
      <div class="sp-heading">Colour</div>
      <ColorSwatches class="sp-swatches" data-group="notes" :current="mark ? undefined : color" :is-locked="isLocked" @pick="(name) => emit('color', name)" />
    </div>

    <div v-if="!folds.compact" class="sp-heading">Actions</div>
    <SelectionActions
      data-group="actions"
      :has-block="hasBlock"
      :can-move-up="canMoveUp"
      :can-move-down="canMoveDown"
      :is-locked="isLocked"
      :clear-label="clearText" :clears-fields="clearsFields"
      @block="(command) => emit('block', command)"
      @move-up="emit('move', -1)"
      @move-down="emit('move', 1)"
    />
  </section>
</template>

<style scoped>
.sp-panel { flex: none; display: flex; flex-direction: column; gap: 4px; font-family: var(--font-mono); }
.sp-title { display: flex; align-items: baseline; gap: 12px; font-size: var(--text-size); }
.sp-title span, .sp-uses { color: var(--dim); font-size: var(--text-small); }
/* Headings: small dim capitals; one thin rule above each section, the column's full width (plan 0008 Decision 9) */
.sp-heading { color: var(--dim); font-size: var(--text-tiny); text-transform: uppercase; letter-spacing: 0.08em; }
.sp-heading, .sp-colour { margin: 8px -14px 0; padding: 8px 14px 0; border-top: 1px solid var(--line); }
.sp-colour .sp-heading { margin: 0; padding: 0; border: 0; }
/* Value lines: label, then the value's columns with the Variables tab's gaps (Decision 17; they no longer sit on the fields' third column) */
.sp-value { display: grid; grid-template-columns: 9ch 1fr; gap: 8px; align-items: center; height: 24px; padding: 0 4px; }
.sp-valuehead { height: 18px; }
.sp-name { color: var(--dim); }
.sp-warning { display: flex; align-items: center; gap: 8px; color: var(--warn); }
.sp-warning span { flex: 1; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }

/* Tighter, for a short window */
.sp-compact { gap: 1px; }
.sp-compact .sp-heading, .sp-compact .sp-colour { margin-top: 2px; padding-top: 2px; }
.sp-compact .sp-colour { display: flex; align-items: center; gap: 8px; }
.sp-compact .sp-colour .sp-heading { margin: 0; padding: 0; }
.sp-compact .sp-swatches { flex: 1; }
.sp-compact :deep(.rh-title) { height: 18px; margin-top: 2px; }
.sp-compact :deep(.rh-field), .sp-compact .sp-value { height: 18px; }
.sp-compact :deep(.ft-title) { margin-top: 2px; padding-top: 2px; }
/* The action grid, tighter */
.sp-compact :deep(.selection-actions) { gap: 2px; }
.sp-compact :deep(.sa-btn) { padding: 1px 2px; }
</style>
