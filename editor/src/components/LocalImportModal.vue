<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { getUsedRowCount, type ImportPreview, type SlotRowLike } from '../composables/usePresetImport';
import { useImportRange } from '../composables/useImportRange';
import DialogFrame from './DialogFrame.vue';
import ImportRangeForm from './ImportRangeForm.vue';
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
  <DialogFrame :title="fileName" :title-help="fileName" width="340px" close-help="Close: leaves without importing · Esc" @close="$emit('close')">
    <div class="lim-meta">{{ usedRowCount }} used / {{ rowCount }} total</div>

    <div v-if="wholeFile" class="lim-note">
      The slot is empty: the whole file comes in, all {{ rowCount }} rows at row 0, with its name,
      version and variables.
    </div>
    <ImportRangeForm
      v-else
      :row-count="rowCount" :last-row="LAST_ROW" :start-line="startLine" :end-line="endLine" :target-row="targetRow"
      :selected-count="selectedRangeCount" :last-target-row="lastTargetRow"
      @start="clampStart" @end="clampEnd" @target="clampTargetRow" @first-free="clampTargetRow(firstFreeRow())"
    />

    <div class="lim-options">
      <label class="ui-check" data-help="Row comments: brings the file's row comments along"><input type="checkbox" v-model="importRowComments" /> Row comments</label>
      <label class="ui-check" data-help="Row colours: brings the file's row colours along"><input type="checkbox" v-model="importRowColors" /> Row colours</label>
      <label v-if="wholeFile" class="ui-check" data-help="Global comment: brings the file's description along"><input type="checkbox" v-model="importGlobalComment" /> Global comment</label>
    </div>

    <div class="lim-actions">
      <button type="button" class="ui-btn ui-btn-primary" :data-help="wholeFile ? 'Import file: puts the whole file into the empty slot' : 'Import block: puts the chosen rows in at the insert row'" :disabled="!canImport" @click="handleImport">{{ wholeFile ? 'Import File' : 'Import Block' }}</button>
      <button type="button" class="ui-btn" data-help="Cancel: leaves without importing · Esc" @click="$emit('close')">Cancel</button>
    </div>
  </DialogFrame>
</template>

<style scoped>
.lim-meta { color: var(--dim); font-size: var(--text-tiny); }
.lim-note { color: var(--dim); font-size: var(--text-small); line-height: 1.4; }
.lim-options { display: flex; flex-direction: column; gap: 4px; }
.lim-actions { display: flex; gap: 6px; }
</style>
