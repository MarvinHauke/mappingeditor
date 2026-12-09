<script setup lang="ts">
import { ref, shallowRef, computed, onMounted, onUnmounted, watch } from 'vue';
import {
  usePresetImport,
  type PresetManifestEntry, type ImportPreview, type SlotRowLike
} from '../composables/usePresetImport';
import { useImportRange } from '../composables/useImportRange';
import DialogFrame from './DialogFrame.vue';
import ImportRangeForm from './ImportRangeForm.vue';
import type { MappingDocument, MappingWithAnnotations, ImportChoice, ImportResult } from '@/core';

const props = defineProps<{
  mappingDocument: { rows: SlotRowLike[] };
  slotIsEmpty: boolean;
  isLocked: boolean;
  importIntoSlot: (from: MappingWithAnnotations, choice: ImportChoice, label: string) => ImportResult | null;
  reportWarnings: (title: string, warnings: string[], notes?: string[]) => void;
  showToast: (message: string, type?: 'success' | 'info' | 'warning' | 'error', duration?: number) => void;
}>();

const emit = defineEmits<{
  'close': [];
  'preview-change': [preview: ImportPreview | null];
}>();

const { fetchPresetManifest, loadPreset, getUsedRowCount } = usePresetImport();

// ─── Filter state ─────────────────────────────────────────────────────────────
const filterText = ref('');
const filterCategory = ref('');

// ─── Preset state ────────────────────────────────────────────────────────────
const isLoading = ref(false);
const presets = ref<PresetManifestEntry[]>([]);
const selectedPresetId = ref<string | null>(null);
const loadedPresetDoc = shallowRef<MappingDocument | null>(null);

const {
  LAST_ROW, startLine, endLine, targetRow, wholeFile, selectedRangeCount, lastTargetRow,
  resetFor, firstFreeRow, clampStart, clampEnd, clampTargetRow, choice, preview,
} = useImportRange(() => loadedPresetDoc.value?.rows ?? null, () => props.mappingDocument.rows, () => props.slotIsEmpty);

onMounted(async () => {
  try {
    presets.value = await fetchPresetManifest();
  } catch (e) {
    // Manifest not available
  }
  document.addEventListener('keydown', onKeyDown);
});

onUnmounted(() => {
  document.removeEventListener('keydown', onKeyDown);
});

function onKeyDown(e: KeyboardEvent): void {
  if (e.key === 'Escape') emit('close');
}

// ─── Filter computed ──────────────────────────────────────────────────────────
const availableCategories = computed(() =>
  [...new Set(presets.value.map(p => p.category).filter((c): c is string => !!c))]
);

const filteredPresets = computed(() => {
  return presets.value.filter(p => {
    const matchText = !filterText.value ||
      p.label.toLowerCase().includes(filterText.value.toLowerCase()) ||
      (p.description ?? '').toLowerCase().includes(filterText.value.toLowerCase());
    const matchCat = !filterCategory.value || p.category === filterCategory.value;
    return matchText && matchCat;
  });
});

// Reset selected preset if it's filtered out
watch(filteredPresets, (list) => {
  if (selectedPresetId.value && !list.find(p => p.id === selectedPresetId.value)) {
    selectedPresetId.value = null;
    loadedPresetDoc.value = null;
    startLine.value = 0;
    endLine.value = 0;
  }
});

// ─── Preset computed ─────────────────────────────────────────────────────────
const presetRowCount = computed(() =>
  loadedPresetDoc.value ? loadedPresetDoc.value.rows.length : 0
);

const usedRowCount = computed(() =>
  loadedPresetDoc.value ? getUsedRowCount(loadedPresetDoc.value) : 0
);

const selectedPreset = computed(() =>
  presets.value.find(p => p.id === selectedPresetId.value) ?? null
);

// ─── Preset methods ───────────────────────────────────────────────────────────
async function onPresetChange(id: string | null): Promise<void> {
  selectedPresetId.value = id;
  loadedPresetDoc.value = null;
  startLine.value = 0;
  endLine.value = 0;

  if (!id) return;
  const preset = presets.value.find(p => p.id === id);
  if (!preset) return;

  isLoading.value = true;
  try {
    const { doc, warnings, notes } = await loadPreset(preset.filename);
    props.reportWarnings(`Opened ${preset.label}`, warnings, notes);
    loadedPresetDoc.value = doc;
    resetFor(doc.rows);
  } catch (e) {
    props.showToast(`Failed to load preset "${preset.label}".`, 'error');
  } finally {
    isLoading.value = false;
  }
}

const canImport = computed(() =>
  !!loadedPresetDoc.value && !props.isLocked && startLine.value <= endLine.value
);

function handleImport(): void {
  const doc = loadedPresetDoc.value;
  if (!doc || !canImport.value) return;
  // A .MAP has no Annotations: the slot keeps its own
  const result = props.importIntoSlot(
    { document: doc, annotations: { rowComments: {}, rowColors: {}, globalComment: '' } },
    choice({ rowComments: false, rowColors: false, globalComment: false }),
    selectedPreset.value?.label ?? 'preset',
  );
  if (result) emit('close');
}

watch(preview, (p) => emit('preview-change', p), { immediate: true });
</script>

<template>
  <DialogFrame title="Preset Library" width="420px" close-help="Close: leaves the library without importing · Esc" @close="$emit('close')">
    <div class="plm-filter">
      <input type="text" class="ui-input plm-search" v-model="filterText" aria-label="Search presets" data-help="Search: narrows the preset list · type part of a name" placeholder="Search…" />
      <select class="ui-input plm-category" v-model="filterCategory" aria-label="Category" data-help="Category: narrows the preset list to one kind of mapping">
        <option value="">All categories</option>
        <option v-for="cat in availableCategories" :key="cat" :value="cat">{{ cat }}</option>
      </select>
    </div>

    <div class="plm-pick">
      <span class="plm-label">Preset</span>
      <select
        class="ui-input plm-select" aria-label="Preset" data-help="Preset: the NerdSEQ mapping to import from · pick one"
        :value="selectedPresetId" :disabled="isLoading" @change="onPresetChange(($event.target as HTMLSelectElement).value || null)"
      >
        <option value="">— select preset —</option>
        <option v-for="p in filteredPresets" :key="p.id" :value="p.id">{{ p.label }}</option>
      </select>
      <span v-if="isLoading" class="plm-note">loading…</span>
    </div>

    <div v-if="selectedPreset && (selectedPreset.category || selectedPreset.description)" class="plm-info">
      <span v-if="selectedPreset.category" class="plm-category-tag">{{ selectedPreset.category }}</span>
      <span v-if="selectedPreset.description" class="plm-note">{{ selectedPreset.description }}</span>
    </div>

    <div v-if="loadedPresetDoc" class="plm-note">{{ usedRowCount }} used / {{ presetRowCount }} total</div>

    <div v-if="loadedPresetDoc && wholeFile" class="plm-whole">
      The slot is empty: the whole preset comes in, all {{ presetRowCount }} rows at row 0, with its
      name, version and variables.
    </div>
    <ImportRangeForm
      v-if="loadedPresetDoc && !wholeFile"
      :row-count="presetRowCount" :last-row="LAST_ROW" :start-line="startLine" :end-line="endLine" :target-row="targetRow"
      :selected-count="selectedRangeCount" :last-target-row="lastTargetRow"
      @start="clampStart" @end="clampEnd" @target="clampTargetRow" @first-free="clampTargetRow(firstFreeRow())"
    />

    <div v-if="loadedPresetDoc" class="plm-actions">
      <button type="button" class="ui-btn ui-btn-primary" :disabled="!canImport" :data-help="wholeFile ? 'Import file: puts the whole preset into the empty slot' : 'Import block: puts the chosen rows in at the insert row'" @click="handleImport">
        {{ wholeFile ? 'Import File' : 'Import Block' }}
      </button>
    </div>
    <div v-else-if="!isLoading && presets.length === 0" class="plm-note">No presets available.</div>
  </DialogFrame>
</template>

<style scoped>
.plm-filter { display: flex; gap: 6px; }
.plm-search { flex: 1; min-width: 0; }
.plm-pick { display: flex; align-items: center; gap: 6px; }
.plm-label { color: var(--dim); font-size: var(--text-tiny); text-transform: uppercase; letter-spacing: 0.08em; }
.plm-select { flex: 1; min-width: 0; }
.plm-info { display: flex; flex-direction: column; gap: 2px; }
.plm-category-tag { color: var(--accent); font-size: var(--text-tiny); }
.plm-note { color: var(--dim); font-size: var(--text-tiny); line-height: 1.4; }
.plm-whole { color: var(--dim); font-size: var(--text-small); line-height: 1.4; }
.plm-actions { display: flex; gap: 6px; }
</style>
