<script setup lang="ts">
/**
 * The mapping table (plan 0004 step 1): the 70 rows as the device draws them, the cursor over their
 * fields, and what edits one: the field picker for base and function, a popup for the extra (step 2).
 * A set entry walks on to the next field. Keys arrive from useKeyboardShortcuts through move / open / clear.
 * No column headers (Decision 13): the help line names the field.
 */
import { computed, nextTick, ref } from 'vue';
import {
  EMPTY_KEY,
  cellText, type FieldName, type Row, type Variable, type Version,
} from '@/core';
import MappingRowLine from './MappingRowLine.vue';
import FieldPopup from './FieldPopup.vue';
import FieldControl from './FieldControl.vue';
import FieldPicker from './FieldPicker.vue';
import { fieldAt, moveCursor, type CursorPos } from '../composables/tableCursor';
import type { MoveAction } from '../composables/keyTable';
import type { PickerField } from '../composables/pickerList';
import { extraOptions, extraControlOf, functionOptions } from '../composables/fieldChoices';
import { showHelpError, showHelpResult } from '../composables/useHelpLine';
import type { useRowEditing } from '../composables/useRowEditing';
import { tripletOf } from '../services/rowWords';

const props = defineProps<{
  rows: Row[];
  variables: Variable[];
  version: Version;
  isLocked: boolean;
  displayRowIndexAsHex: boolean;
  editing: ReturnType<typeof useRowEditing>;
  selected: Set<number>;
  colors: Map<number, string>;
  hasWarning: (index: number) => boolean;
  isSkipped: (row: Row) => boolean;
  numberHelp: (index: number) => string;
  rowClass: (index: number) => string | null;
}>();

const emit = defineEmits<{
  rowClick: [index: number, event: MouseEvent | KeyboardEvent];
  clearRow: [index: number];
}>();

const root = ref<HTMLElement | null>(null);
const cursor = ref<CursorPos>({ row: 0, col: 1 });
const open = ref<CursorPos | null>(null);

const cellElement = (pos: CursorPos): HTMLElement | null =>
  root.value?.querySelector(`[data-stop="${pos.row}:${pos.col}"]`) ?? null;

/** Focus makes the help line speak the cell; the row scrolls fully into view. */
async function focusCursor(): Promise<void> {
  await nextTick();
  const el = cellElement(cursor.value);
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ block: 'nearest' });
}

function move(action: MoveAction): boolean {
  const next = moveCursor(cursor.value, action);
  if (!next) return false;
  cursor.value = next;
  void focusCursor();
  return true;
}

const LEARN_HINT = 'LRN: press Start Learning beside the row';

/** The Learn button of a LRN field takes the focus, so the keyboard reaches it too. */
function focusLearn({ row, col }: CursorPos): void {
  const buttons = root.value?.querySelectorAll<HTMLElement>(`[data-row-index="${row}"] .mt-beside button:not(:disabled)`);
  if (!buttons?.length) return;
  buttons[fieldAt(col)!.side === 'source' ? 0 : buttons.length - 1].focus({ preventScroll: true });
}

/** Why a field has nothing to edit, or null when its picker or control opens. */
function nothingToEdit({ row, col }: CursorPos): string | null {
  const { side, field } = fieldAt(col)!;
  const triplet = tripletOf(props.rows[row][side]);
  if (field === 'base') return null;
  if (triplet.base === EMPTY_KEY) return `---- has no ${field} · pick a base first`;
  if (field === 'function') {
    return functionOptions(side, triplet, props.version).length > 1 ? null
      : `${cellText(side, 'base', triplet, props.version).text} has no function`;
  }
  const control = extraControlOf(side, triplet);
  if (control === 'learn') return LEARN_HINT;
  // The extra components other than DUAL's list have something to edit without options
  if ((control !== 'list' && control !== 'dual') || extraOptions(side, triplet, props.version).length > 1) return null;
  const name = cellText(side, triplet.function === EMPTY_KEY ? 'base' : 'function', triplet, props.version).text;
  return `${name} has no extra`;
}

/** Ends editing with a reason on the help line; the focus settles first, or it would take the line back. */
async function endWalk(pos: CursorPos, reason: string): Promise<void> {
  open.value = null;
  await focusCursor();
  if (reason === LEARN_HINT) focusLearn(pos);
  showHelpResult(reason);
}

function openField(pos: CursorPos): void {
  const reason = nothingToEdit(pos);
  if (reason) void endWalk(pos, reason);
  else open.value = { ...pos };
}

const SLOT_LOCKED = 'Slot is locked';

/** Sets or clears a field of the row under the cursor; false in a locked slot. */
function write({ row, col }: CursorPos, value: number): boolean {
  if (props.isLocked) {
    showHelpError(SLOT_LOCKED);
    return false;
  }
  const { side, field } = fieldAt(col)!;
  props.editing.setFieldValue(row, side, field, value);
  return true;
}

const NEXT_FIELD: Record<FieldName, FieldName | null> = { base: 'function', function: 'extra', extra: null };

/** The picker's entry was set: on to the next field of the half; `----` leaves nothing to pick there. */
function setAndWalk(value: number): void {
  const pos = open.value;
  if (!pos || !write(pos, value)) return;
  const next = NEXT_FIELD[fieldAt(pos.col)!.field]!;
  cursor.value = { row: pos.row, col: pos.col + 1 };
  if (value === EMPTY_KEY) void endWalk(cursor.value, `---- has no ${next}`);
  else openField(cursor.value);
}

/** Shift+Backspace in the picker: clears and closes. */
function clearAndClose(): void {
  if (open.value && write(open.value, EMPTY_KEY)) close(true);
}

/** Shift+Tab or Left: one field back within the half; a base has nothing before it. */
function stepBack(): void {
  const pos = open.value;
  if (!pos || fieldAt(pos.col)!.field === 'base') return;
  cursor.value = { row: pos.row, col: pos.col - 1 };
  openField(cursor.value);
}

/** Shift+Backspace in the table: the field and those after it, or the whole row on its number. */
function clearAtCursor(): void {
  const { row, col } = cursor.value;
  if (col > 0) write(cursor.value, EMPTY_KEY);
  else if (props.isLocked) showHelpError(SLOT_LOCKED);
  else emit('clearRow', row);
}

function close(refocus: boolean): void {
  open.value = null;
  if (refocus) void focusCursor();
}

function clickField(row: number, col: number): void {
  cursor.value = { row, col };
  openField(cursor.value);
}

function clickNumber(row: number, event: MouseEvent): void {
  cursor.value = { row, col: 0 };
  emit('rowClick', row, event);
}

/** Enter: edits the field under the cursor; on the row number it selects the row, as a click does. */
function openAtCursor(event: KeyboardEvent): void {
  if (cursor.value.col === 0) emit('rowClick', cursor.value.row, event);
  else openField(cursor.value);
}

const multi = computed(() => props.selected.size > 1);

defineExpose({ move, open: openAtCursor, clear: clearAtCursor, close, isEditing: () => open.value !== null });
</script>

<template>
  <div ref="root" class="mt-table">
    <div v-for="row in rows" :key="row.index" class="mt-row" :data-row-index="row.index" :class="rowClass(row.index)">
      <MappingRowLine
        :row="row"
        :version="version"
        :display-row-index-as-hex="displayRowIndexAsHex"
        :cursor-col="cursor.row === row.index ? cursor.col : null"
        :open-col="open?.row === row.index ? open.col : null"
        :selected="selected.has(row.index)"
        :multi-selected="multi && selected.has(row.index)"
        :warning="hasWarning(row.index)"
        :skipped="isSkipped(row)"
        :number-help="numberHelp(row.index)"
        :color="colors.get(row.index)"
        @number="(event) => clickNumber(row.index, event)"
        @field="(col) => clickField(row.index, col)"
      >
        <template #popup="{ col, help }">
          <FieldPicker
            v-if="fieldAt(col)!.field !== 'extra'"
            :side="fieldAt(col)!.side"
            :field="(fieldAt(col)!.field as PickerField)"
            :triplet="tripletOf(row[fieldAt(col)!.side])"
            :version="version"
            :is-locked="isLocked"
            :align-right="col > 3"
            @set="setAndWalk"
            @clear="clearAndClose"
            @back="stepBack"
            @close="close"
          />
          <FieldPopup v-else :help="help" wide :align-right="col > 3" @close="close" @back="stepBack">
            <FieldControl
              :row="row"
              :side="fieldAt(col)!.side"
              :version="version"
              :variables="variables"
              :is-locked="isLocked"
              :display-row-index-as-hex="displayRowIndexAsHex"
              :editing="editing"
            />
          </FieldPopup>
        </template>
        <div class="mt-beside"><slot name="beside" :row="row" /></div>
        <slot name="overlay" :row="row" />
      </MappingRowLine>
      <slot name="detail" :row="row" />
    </div>
  </div>
</template>

<style scoped>
.mt-table {
  font-family: 'SharedTechMono', ui-monospace, Menlo, Consolas, monospace;
  font-size: 15px;
  color: #d8d8d8;
  user-select: none;
}

.mt-row {
  display: flex;
  flex-direction: column;
  align-items: center;
}

/* The row's detail keeps the page's width and may be selected and typed into */
.mt-row > :deep(.row-comment-section) {
  align-self: stretch;
  user-select: text;
}

/* The Learn controls beside their row (until the Assign flow) */
.mt-beside {
  position: absolute;
  left: 100%;
  top: 0;
  display: flex;
  gap: 4px;
  margin-left: 4px;
  white-space: nowrap;
  font-size: 12px;
}
</style>
