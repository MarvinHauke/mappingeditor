<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { getUsedRowCount, type ImportPreview, type SlotRowLike } from '../composables/usePresetImport';
import { useImportRange } from '../composables/useImportRange';
import type {
  Annotations, MappingDocument, MappingWithAnnotations, ImportChoice, ImportResult,
} from '@/core';

const props = defineProps<{
  loadedDoc: MappingDocument;
  loadedAnnotations: Annotations;
  fileName: string;
  mappingDocument: { rows: SlotRowLike[] };
  slotIsEmpty: boolean;
  isLocked: boolean;
  importIntoSlot: (from: MappingWithAnnotations, choice: ImportChoice, label: string) => ImportResult | null;
}>();

const emit = defineEmits<{
  'close': [];
  'preview-change': [preview: ImportPreview | null];
}>();

const usedRowCount = computed(() => getUsedRowCount(props.loadedDoc));
const rowCount = computed(() => props.loadedDoc.rows.length);

const {
  LAST_ROW, startLine, endLine, targetRow, wholeFile, selectedRangeCount, lastTargetRow,
  resetFor, firstFreeRow, clampStart, clampEnd, clampTargetRow, choice, preview,
} = useImportRange(() => props.loadedDoc.rows, () => props.mappingDocument.rows, () => props.slotIsEmpty);

// Annotations to take along; on by default when the file has them (a .MAP has none)
const importRowComments = ref(Object.keys(props.loadedAnnotations.rowComments).length > 0);
const importRowColors = ref(Object.keys(props.loadedAnnotations.rowColors).length > 0);
const importGlobalComment = ref(false);

onMounted(() => {
  resetFor(props.loadedDoc.rows);
  document.addEventListener('keydown', onKeyDown);
});

onUnmounted(() => {
  document.removeEventListener('keydown', onKeyDown);
});

function onKeyDown(e: KeyboardEvent): void {
  if (e.key === 'Escape') emit('close');
}

const canImport = computed(() =>
  !props.isLocked && startLine.value <= endLine.value
);

function handleImport(): void {
  if (!canImport.value) return;
  const result = props.importIntoSlot(
    { document: props.loadedDoc, annotations: props.loadedAnnotations },
    choice({
      rowComments: importRowComments.value,
      rowColors: importRowColors.value,
      globalComment: importGlobalComment.value,
    }),
    props.fileName,
  );
  if (result) emit('close');
}

watch(preview, (p) => emit('preview-change', p), { immediate: true });
</script>

<template>
  <div class="lim-backdrop">
  <div class="lim-dialog" role="dialog" aria-modal="true" :aria-label="`Import ${fileName}`">
    <div class="lim-header">
      <span class="lim-title" :data-help="fileName">{{ fileName }}</span>
      <button class="lim-close" @click="$emit('close')" data-help="Close: leaves without importing · Esc" aria-label="Close">✕</button>
    </div>

    <div class="lim-body">
      <div class="lim-meta">{{ usedRowCount }} used / {{ rowCount }} total</div>

      <div v-if="wholeFile" class="lim-whole-info">
        The slot is empty: the whole file comes in, all {{ rowCount }} rows at row 0, with its name,
        version and variables.
      </div>

      <template v-else>
      <!-- Source range -->
      <div class="lim-control-row">
        <span class="lim-label">From file</span>
        <div class="lim-range-inputs">
          <label class="lim-range-label">Start</label>
          <div class="lim-num-wrap">
            <input
              type="number"
              class="lim-range-input"
              :value="startLine"
              :min="0"
              :max="rowCount - 1"
              data-help="Start: the first row of the block to import · type a row number" @change="clampStart(+($event.target as HTMLInputElement).value)"
            />
            <div class="lim-num-btns">
              <button class="lim-num-btn" data-help="First row of the block: one lower" aria-label="Start row down" @click="clampStart(startLine - 1)">▴</button>
              <button class="lim-num-btn" data-help="First row of the block: one higher" aria-label="Start row up" @click="clampStart(startLine + 1)">▾</button>
            </div>
          </div>
          <label class="lim-range-label">to</label>
          <div class="lim-num-wrap">
            <input
              type="number"
              class="lim-range-input"
              :value="endLine"
              :min="startLine"
              :max="rowCount - 1"
              data-help="To: the last row of the block to import · type a row number" @change="clampEnd(+($event.target as HTMLInputElement).value)"
            />
            <div class="lim-num-btns">
              <button class="lim-num-btn" data-help="Last row of the block: one lower" aria-label="End row down" @click="clampEnd(endLine - 1)">▴</button>
              <button class="lim-num-btn" data-help="Last row of the block: one higher" aria-label="End row up" @click="clampEnd(endLine + 1)">▾</button>
            </div>
          </div>
          <span class="lim-row-count">{{ selectedRangeCount }} rows</span>
        </div>
      </div>

      <!-- Insert position -->
      <div class="lim-control-row">
        <span class="lim-label">Insert at</span>
        <div class="lim-range-inputs">
          <div class="lim-num-wrap">
            <input
              type="number"
              class="lim-range-input"
              :value="targetRow"
              :min="0"
              :max="LAST_ROW"
              data-help="Insert at: the row where the block goes in; it overwrites as many rows as it has · type a row number" @change="clampTargetRow(+($event.target as HTMLInputElement).value)"
            />
            <div class="lim-num-btns">
              <button class="lim-num-btn" data-help="Insert row: one lower" aria-label="Insert row down" @click="clampTargetRow(targetRow - 1)">▴</button>
              <button class="lim-num-btn" data-help="Insert row: one higher" aria-label="Insert row up" @click="clampTargetRow(targetRow + 1)">▾</button>
            </div>
          </div>
          <button
            class="lim-first-free-btn"
            @click="clampTargetRow(firstFreeRow())"
            data-help="First free row: sets Insert at to the first empty row"
          >↓ First free row</button>
        </div>
      </div>

      <div v-if="selectedRangeCount > 0" class="lim-overwrite-info">
        Rows {{ targetRow }}–{{ lastTargetRow }} will be overwritten
      </div>
      </template>

      <!-- Annotations to take along -->
      <div class="lim-options">
        <label class="lim-option" data-help="Row comments: brings the file's row comments along"><input type="checkbox" v-model="importRowComments" /> Row comments</label>
        <label class="lim-option" data-help="Row colours: brings the file's row colours along"><input type="checkbox" v-model="importRowColors" /> Row colours</label>
        <label v-if="wholeFile" class="lim-option" data-help="Global comment: brings the file's description along"><input type="checkbox" v-model="importGlobalComment" /> Global comment</label>
      </div>

      <div class="lim-action-row">
        <button class="lim-import-btn" :data-help="wholeFile ? 'Import file: puts the whole file into the empty slot' : 'Import block: puts the chosen rows in at the insert row'" :disabled="!canImport" @click="handleImport">{{ wholeFile ? 'Import File' : 'Import Block' }}</button>
        <button class="lim-load-btn" data-help="Cancel: leaves without importing · Esc" @click="$emit('close')">Cancel</button>
      </div>
    </div>
  </div>
  </div>
</template>

<style scoped>
.lim-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.3);
  pointer-events: none;
  z-index: 9000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.lim-dialog {
  position: relative;
  pointer-events: auto;
  width: 340px;
  background: #0a0a0a;
  border: 1px solid #34cc99;
  box-shadow: 0 0 20px rgba(52, 204, 153, 0.2);
}

.lim-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid rgba(52, 204, 153, 0.3);
  gap: 6px;
}

.lim-title {
  color: #34cc99;
  font-size: 11px;
  font-weight: bold;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.lim-close {
  background: none;
  border: none;
  color: #34cc99;
  font-size: 13px;
  cursor: pointer;
  padding: 2px 4px;
  line-height: 1;
  flex-shrink: 0;
  transition: color 0.15s;
}

.lim-close:hover {
  color: #F1F700;
}

.lim-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
}

.lim-meta {
  color: rgba(52, 204, 153, 0.6);
  font-size: 10px;
}

.lim-control-row {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.lim-label {
  color: #34cc99;
  font-size: 10px;
  font-weight: bold;
}

.lim-range-inputs {
  display: flex;
  align-items: center;
  gap: 3px;
  flex-wrap: wrap;
}

.lim-range-label {
  color: rgba(52, 204, 153, 0.7);
  font-size: 9px;
}

.lim-num-wrap {
  display: flex;
  align-items: stretch;
}

.lim-range-input {
  width: 32px;
  background-color: #000;
  border: 1px solid #34cc99;
  border-right: none;
  color: #34cc99;
  font-size: 10px;
  padding: 1px 3px;
  text-align: center;
  -moz-appearance: textfield;
  appearance: textfield;
}

.lim-range-input::-webkit-outer-spin-button,
.lim-range-input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.lim-num-btns {
  display: flex;
  flex-direction: column;
  border: 1px solid #34cc99;
}

.lim-num-btn {
  flex: 1;
  width: 14px;
  background: rgba(52, 204, 153, 0.1);
  border: none;
  border-bottom: 1px solid rgba(52, 204, 153, 0.4);
  color: #34cc99;
  font-size: 7px;
  cursor: pointer;
  padding: 0;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.1s;
}

.lim-num-btn:last-child {
  border-bottom: none;
}

.lim-num-btn:hover {
  background: rgba(52, 204, 153, 0.35);
  color: #F1F700;
}

.lim-num-btn:active {
  background: rgba(52, 204, 153, 0.55);
}

.lim-row-count {
  color: rgba(52, 204, 153, 0.6);
  font-size: 9px;
}

.lim-first-free-btn {
  font-size: 9px;
  padding: 2px 6px;
  background-color: rgba(52, 204, 153, 0.1);
  border: 1px solid rgba(52, 204, 153, 0.6);
  color: #34cc99;
  cursor: pointer;
  transition: background-color 0.1s;
  flex-shrink: 0;
}

.lim-first-free-btn:hover {
  background-color: rgba(52, 204, 153, 0.3);
}

.lim-whole-info {
  color: rgba(52, 204, 153, 0.8);
  font-size: 9px;
}

.lim-overwrite-info {
  color: rgba(241, 247, 0, 0.7);
  font-size: 9px;
  font-style: italic;
}

.lim-options {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.lim-option {
  display: flex;
  align-items: center;
  gap: 3px;
  color: rgba(52, 204, 153, 0.8);
  font-size: 9px;
  cursor: pointer;
  user-select: none;
}

.lim-option input[type="checkbox"] {
  accent-color: #34cc99;
  width: 10px;
  height: 10px;
  margin: 0;
  cursor: pointer;
}

.lim-action-row {
  display: flex;
  gap: 4px;
}

.lim-import-btn {
  flex: 1;
  padding: 4px 6px;
  background-color: #34cc99;
  border: 1px solid #34cc99;
  color: #000;
  font-size: 9px;
  font-weight: bold;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.lim-import-btn:hover:not(:disabled) {
  background-color: #F1F700;
  border-color: #F1F700;
}

.lim-import-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.lim-load-btn {
  flex: 1;
  padding: 4px 6px;
  background-color: rgba(52, 204, 153, 0.15);
  border: 1px solid #34cc99;
  color: #34cc99;
  font-size: 9px;
  font-weight: bold;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.lim-load-btn:hover:not(:disabled) {
  background-color: rgba(52, 204, 153, 0.35);
}

.lim-load-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
