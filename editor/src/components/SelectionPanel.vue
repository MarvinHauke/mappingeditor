<script setup lang="ts">
/**
 * The Selection panel (plan 0005 Decisions 7, 14, 15): the mark if there is one, else the selected
 * row, else the cursor row. A row's six fields with long names, values, readers, warnings, comment and
 * colour; below them the actions (SelectionActions).
 */
import { computed, reactive, ref } from 'vue';
import { calcResult, tripletOf, type FieldName, type MappingDocument, type Mark, type Row, type Side, type Version } from '@/core';
import RowHalf from './RowHalf.vue';
import RowCommentBox from './RowCommentBox.vue';
import ColorSwatches from './ColorSwatches.vue';
import SelectionActions from './SelectionActions.vue';
import LearnSection from './LearnSection.vue';
import FoldTitle from './FoldTitle.vue';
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
  comment: string;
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
  notice: [warningId: string];
  block: [command: BlockCommand];
  move: [direction: -1 | 1];
  deselect: [];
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
  return props.shown.kind === 'selected' ? 'selected row' : 'cursor row';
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
const learnSides = computed(() => (props.mark ? [] : (['source', 'destination'] as const)
  .filter((side) => extraControlOf(side, tripletOf(props.row[side])) === 'learn')));
const learnSection = ref<InstanceType<typeof LearnSection> | null>(null);

// It never scrolls (Decision 22): sections fold until it fits, and one the user opened stays open
const panel = ref<HTMLElement | null>(null);
const opened = reactive({ warnings: false, values: false, comment: false });
const step = useFitSteps(panel, () => [
  props.row.index, props.mark !== null, props.warnings.length, props.uses, learnSides.value.length,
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
        :title="half.title" :row="row.index" :fields="half.fields" :value="folded('values') ? null : half.value" :is-locked="isLocked"
        @field="(field) => emit('field', row.index, half.side, field)"
        @clear="emit('clearHalf', row.index, half.side)"
      />
      <FoldTitle v-if="folds.values" data-group="values" title="Values" :folded="folded('values')" @toggle="opened.values = !opened.values" />
      <div v-if="!folded('values')" class="sp-uses" :class="{ 'sp-ruled': !folds.values }">{{ uses || 'No row reads this row' }}</div>

      <template v-if="warnings.length">
        <FoldTitle v-if="folds.warnings" data-group="warnings" :title="'Warnings (' + warnings.length + ')'" :folded="folded('warnings')" @toggle="opened.warnings = !opened.warnings" />
        <div v-else class="sp-heading">Warnings ({{ warnings.length }})</div>
        <div v-for="warning in folded('warnings') ? [] : warnings.slice(0, 3)" :key="warning.id" class="sp-warning" data-group="warnings" :data-help="[warning.message, warning.details].filter(Boolean).join(' · ')">
          <span>! {{ warning.message }}</span>
          <button type="button" aria-label="Acknowledge this warning" data-help="Acknowledge: hides this warning here; the Log can show it again" @click="emit('notice', warning.id)">✓</button>
        </div>
        <div v-if="warnings.length > 3 && !folded('warnings')" class="sp-uses">{{ warnings.length - 3 }} more: acknowledge one to see the next</div>
      </template>

      <FoldTitle v-if="folds.comment" data-group="notes" :title="comment ? 'Comment: ' + comment : 'Comment'" :folded="folded('comment')" @toggle="opened.comment = !opened.comment" />
      <div v-else class="sp-heading">Comment</div>
      <RowCommentBox v-if="!folded('comment')" data-group="notes" :row="row.index" :text="comment" :is-locked="isLocked" @change="(at, text) => emit('comment', at, text)" />
    </template>

    <div class="sp-colour">
      <div class="sp-heading">Colour</div>
      <ColorSwatches class="sp-swatches" data-group="notes" :current="mark ? undefined : color" :is-locked="isLocked" @pick="(name) => emit('color', name)" />
    </div>

    <div v-if="!folds.compact" class="sp-heading">Actions</div>
    <SelectionActions
      data-group="actions"
      :can-deselect="shown.kind !== 'cursor'"
      :has-block="hasBlock"
      :can-move-up="canMoveUp"
      :can-move-down="canMoveDown"
      :is-locked="isLocked"
      :clear-label="clearText" :clears-fields="clearsFields"
      @block="(command) => emit('block', command)"
      @move-up="emit('move', -1)"
      @move-down="emit('move', 1)"
      @cancel="emit('deselect')"
    />
  </section>
</template>

<style scoped>
.sp-panel { flex: none; display: flex; flex-direction: column; gap: 4px; font-family: var(--font-mono); }
.sp-title { display: flex; align-items: baseline; gap: 12px; font-size: var(--text-size); }
.sp-title span, .sp-uses { color: var(--dim); font-size: var(--text-small); }
/* Headings: small dim capitals; one thin rule above each section, the column's full width (plan 0008 Decision 9) */
.sp-heading { color: var(--dim); font-size: var(--text-tiny); text-transform: uppercase; letter-spacing: 0.08em; }
.sp-heading, .sp-colour, .sp-ruled { margin: 8px -14px 0; padding: 8px 14px 0; border-top: 1px solid var(--line); }
.sp-colour .sp-heading { margin: 0; padding: 0; border: 0; }
.sp-warning { display: flex; align-items: center; gap: 8px; color: var(--warn); }
.sp-warning span { flex: 1; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.sp-warning button { padding: 0 6px; background: transparent; border: 0; color: var(--dim); cursor: pointer; }
.sp-warning button:hover, .sp-warning button:focus-visible { background: var(--line); color: var(--fg); }

/* Tighter, for a short window */
.sp-compact { gap: 1px; }
.sp-compact .sp-heading, .sp-compact .sp-colour, .sp-compact .sp-ruled { margin-top: 2px; padding-top: 2px; }
.sp-compact .sp-colour { display: flex; align-items: center; gap: 8px; }
.sp-compact .sp-colour .sp-heading { margin: 0; padding: 0; }
.sp-compact .sp-swatches { flex: 1; }
.sp-compact :deep(.rh-title) { height: 18px; margin-top: 2px; }
.sp-compact :deep(.rh-field), .sp-compact :deep(.rh-value) { height: 18px; }
.sp-compact :deep(.ft-title) { margin-top: 2px; padding-top: 2px; }
/* Two groups of buttons on a line */
.sp-compact :deep(.selection-actions) { flex-direction: row; flex-wrap: wrap; gap: 2px; }
.sp-compact :deep(.button-row) { flex: 1 1 45%; }
.sp-compact :deep(.action-btn) { padding: 1px 2px; }
</style>
