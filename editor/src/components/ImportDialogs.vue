<script setup lang="ts">
/** The two import dialogs (open a local file, the preset library) and the file they work on (plan 0010). */
import { ref, shallowRef, watch } from 'vue';
import type { Annotations, MappingDocument } from '@/core';
import PresetLibraryModal from './PresetLibraryModal.vue';
import LocalImportModal from './LocalImportModal.vue';
import { loadLocalFile, type ImportPreview } from '../composables/usePresetImport';

type Shared = InstanceType<typeof LocalImportModal>['$props'];
const props = defineProps<{
  mappingDocument: Shared['mappingDocument'];
  slotIsEmpty: boolean;
  isLocked: boolean;
  importIntoSlot: Shared['importIntoSlot'];
  reportWarnings: InstanceType<typeof PresetLibraryModal>['$props']['reportWarnings'];
  showToast: InstanceType<typeof PresetLibraryModal>['$props']['showToast'];
}>();

/** What the open dialog would do to the table: its ghost rows. */
const preview = defineModel<ImportPreview | null>('preview', { required: true });

const showPresetLibrary = ref(false);
const showLocalImport = ref(false);
const localDoc = shallowRef<MappingDocument | null>(null);
const localFileName = ref('');
const localAnnotations = shallowRef<Annotations>({ rowComments: {}, rowColors: {}, globalComment: '' });

async function openLocalFile(file: File): Promise<void> {
  try {
    const result = await loadLocalFile(file);
    localDoc.value = result.doc;
    localAnnotations.value = { rowComments: result.rowComments, rowColors: result.rowColors, globalComment: result.globalComment };
    localFileName.value = file.name;
    props.reportWarnings(`Opened ${file.name}`, result.warnings, result.notes);
    showPresetLibrary.value = false;
    showLocalImport.value = true;
  } catch (e) {
    props.showToast(`Failed to load "${file.name}": ${e instanceof Error ? e.message : String(e)}`, 'error');
  }
}

function openPresetLibrary(): void {
  showLocalImport.value = false;
  showPresetLibrary.value = true;
}

// The preview goes with its dialog
watch([showPresetLibrary, showLocalImport], ([preset, local]) => { if (!preset && !local) preview.value = null; });

defineExpose({ openLocalFile, openPresetLibrary, isOpen: (): boolean => showPresetLibrary.value || showLocalImport.value });
</script>

<template>
  <PresetLibraryModal
    v-if="showPresetLibrary"
    :mapping-document="mappingDocument"
    :slot-is-empty="slotIsEmpty"
    :is-locked="isLocked"
    :import-into-slot="importIntoSlot"
    :report-warnings="reportWarnings"
    :show-toast="showToast"
    @close="showPresetLibrary = false"
    @preview-change="preview = $event"
  />
  <LocalImportModal
    v-if="showLocalImport && localDoc"
    :loaded-doc="localDoc"
    :loaded-annotations="localAnnotations"
    :file-name="localFileName"
    :mapping-document="mappingDocument"
    :slot-is-empty="slotIsEmpty"
    :is-locked="isLocked"
    :import-into-slot="importIntoSlot"
    @close="showLocalImport = false"
    @preview-change="preview = $event"
  />
</template>
