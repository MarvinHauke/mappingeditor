<script setup lang="ts">
/**
 * The Selection panel (plan 0005 Decisions 7, 14, 15): the mark if there is one, else the selected
 * row, else the cursor row. A row's six fields with long names, values, readers, warnings, comment and
 * colour; below them the actions (SelectionActions).
 */
import { computed, reactive, ref, watch } from 'vue';
import { calcResult, tripletOf, type FieldName, type MappingDocument, type Mark, type Row, type Side, type Version } from '@/core';
import RowHalf from './RowHalf.vue';
import RowCommentBox from './RowCommentBox.vue';
import ColorSwatches from './ColorSwatches.vue';
import SelectionActions from './SelectionActions.vue';
import LearnSection from './LearnSection.vue';
import FoldTitle from './FoldTitle.vue';
import type { SelectionFolds } from '../composables/layoutRule';
import { extraControlOf } from '../composables/fieldChoices';
import type { MidiLearn } from '../composables/useMidiLearn';
import { fieldLines, markScope, valueLine, type Shown } from '../composables/selectionView';
import { markText } from '../composables/tableMark';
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
  /** What the layout rule folds for lack of height (Decision 22). */
  folds: SelectionFolds;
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
// A folded section opens on a click, until the rule's answer changes
const opened = reactive<SelectionFolds>({ warnings: false, values: false, comment: false });
const folded = (section: keyof SelectionFolds): boolean => props.folds[section] && !opened[section];
watch(() => Object.values(props.folds).join(), () => Object.assign(opened, { warnings: false, values: false, comment: false }));

const learnSides = computed(() => (props.mark ? [] : (['source', 'destination'] as const)
  .filter((side) => extraControlOf(side, tripletOf(props.row[side])) === 'learn')));
const learnSection = ref<InstanceType<typeof LearnSection> | null>(null);
defineExpose({ focusLearn: (side: Side): void => learnSection.value?.focus(side) });
</script>

<template>
  <section class="sp-panel" aria-label="Selection">
    <div class="sp-title"><b>{{ title }}</b><span>{{ scope }}</span></div>

    <LearnSection
      ref="learnSection" :learn="learn" :row="mark ? null : row.index" :sides="learnSides" :is-locked="isLocked"
      :display-row-index-as-hex="displayRowIndexAsHex"
    />

    <template v-if="!mark">
      <RowHalf
        v-for="half in halves" :key="half.side"
        :title="half.title" :fields="half.fields" :value="folded('values') ? null : half.value" :is-locked="isLocked"
        @field="(field) => emit('field', row.index, half.side, field)"
        @clear="emit('clearHalf', row.index, half.side)"
      />
      <FoldTitle v-if="folds.values" title="Values" :folded="folded('values')" @toggle="opened.values = !opened.values" />
      <div v-if="!folded('values')" class="sp-uses">{{ uses || 'No row reads this row' }}</div>

      <template v-if="warnings.length">
        <FoldTitle v-if="folds.warnings" :title="'Warnings (' + warnings.length + ')'" :folded="folded('warnings')" @toggle="opened.warnings = !opened.warnings" />
        <div v-else class="sp-heading">Warnings ({{ warnings.length }})</div>
        <div v-for="warning in folded('warnings') ? [] : warnings.slice(0, 3)" :key="warning.id" class="sp-warning" :data-help="[warning.message, warning.details].filter(Boolean).join(' · ')">
          <span>! {{ warning.message }}</span>
          <button type="button" aria-label="Acknowledge this warning" data-help="Acknowledge: hides this warning here; the Log can show it again" @click="emit('notice', warning.id)">✓</button>
        </div>
        <div v-if="warnings.length > 3 && !folded('warnings')" class="sp-uses">{{ warnings.length - 3 }} more: acknowledge one to see the next</div>
      </template>

      <FoldTitle v-if="folds.comment" :title="comment ? 'Comment: ' + comment : 'Comment'" :folded="folded('comment')" @toggle="opened.comment = !opened.comment" />
      <div v-else class="sp-heading">Comment</div>
      <RowCommentBox v-if="!folded('comment')" :row="row.index" :text="comment" :is-locked="isLocked" @change="(at, text) => emit('comment', at, text)" />
    </template>

    <div class="sp-heading">Colour</div>
    <ColorSwatches :current="mark ? undefined : color" :is-locked="isLocked" @pick="(name) => emit('color', name)" />

    <div class="sp-heading">Actions</div>
    <SelectionActions
      :can-deselect="shown.kind !== 'cursor'"
      :has-block="hasBlock"
      :can-move-up="canMoveUp"
      :can-move-down="canMoveDown"
      :is-locked="isLocked"
      @block="(command) => emit('block', command)"
      @move-up="emit('move', -1)"
      @move-down="emit('move', 1)"
      @cancel="emit('deselect')"
    />
  </section>
</template>

<style scoped>
.sp-panel { flex: none; display: flex; flex-direction: column; gap: 2px; font-family: var(--font-mono); }
.sp-title { display: flex; align-items: baseline; gap: 12px; font-size: var(--text-size); }
.sp-title span, .sp-uses { color: var(--dim); font-size: 12px; }
.sp-heading { margin-top: 6px; color: var(--dim); border-bottom: 1px solid var(--line); }
.sp-warning { display: flex; align-items: center; gap: 8px; color: var(--warn); }
.sp-warning span { flex: 1; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.sp-warning button { padding: 0 6px; background: transparent; border: 1px solid var(--line); color: var(--fg); cursor: pointer; }
</style>
