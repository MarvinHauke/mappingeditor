<script setup lang="ts">
/**
 * The Import panel (plan 0014): in the left column in place of Selection. File | Presets at the top,
 * then what was chosen, a fold "Add rows instead" and one primary button ("Replace slot N", open: "Add n rows at row X"). The table previews the incoming rows dimmed.
 */
import SymbolIcon from './SymbolIcon.vue';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import type { ImportSource, ImportTab } from '../composables/useImportPanel';
import type { PresetManifestEntry } from '../composables/usePresetImport';
import ImportRangeForm from './ImportRangeForm.vue';
import { rowNumber } from '../services/rowWords';

const props = defineProps<{
  tab: ImportTab;
  source: ImportSource | null;
  loading: boolean;
  presets: PresetManifestEntry[];
  presetsError: string;
  /** The Add rows form (useImportPanel's `add`). */
  add: {
    open: boolean; startLine: number; endLine: number; targetRow: number; count: number; lastTargetRow: number;
    lastRow: number; rowCount: number; rowComments: boolean; rowColors: boolean;
    setStart: (row: number) => void; setEnd: (row: number) => void; setTarget: (row: number) => void; firstFree: () => void;
    toggle: () => void; run: () => void;
  };
  isLocked: boolean;
  /** "1" or "2". */
  slotNumber: string;
  /** Something else is open over the table (a field popup, the key help): it takes the Esc first. */
  defer?: () => boolean;
  /** Why a refusing slot refuses (slotLock's text). */
  lockText: string;
}>();

const emit = defineEmits<{
  tab: [tab: ImportTab];
  file: [file: File];
  preset: [entry: PresetManifestEntry];
  replace: [];
  close: [];
}>();

const input = ref<HTMLInputElement | null>(null);
const filter = ref('');
const shown = computed(() => {
  const text = filter.value.toLowerCase();
  return props.presets.filter((p) => !text || p.label.toLowerCase().includes(text) || (p.description ?? '').toLowerCase().includes(text));
});

function picked(event: Event): void {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (file) emit('file', file);
  (event.target as HTMLInputElement).value = '';
}

// Esc closes the panel (capture phase, so it comes before a drawer's Esc), unless a menu took it,
// a text box has it (the filter's own Esc leaves the box first: keep this test for its .stop), or a popup is open
function escape(event: KeyboardEvent): void {
  if (event.key === 'Escape' && !event.defaultPrevented && !props.defer?.() && !(event.target as Element).matches('input, textarea, select')) {
    event.preventDefault();
    emit('close');
  }
}
onMounted(() => document.addEventListener('keydown', escape, true));
onBeforeUnmount(() => document.removeEventListener('keydown', escape, true));
</script>

<template>
  <section class="ip-panel" aria-label="Import">
    <div class="ip-title"><b>Import</b></div>

    <div class="ip-tabs" role="tablist" data-group="tabs">
      <button type="button" role="tab" class="ip-tab" :class="{ 'ip-on': tab === 'file' }" :aria-selected="tab === 'file'" data-help="File: a .MAP or .JSON from your computer" @click="emit('tab', 'file')">File</button>
      <button type="button" role="tab" class="ip-tab" :class="{ 'ip-on': tab === 'presets' }" :aria-selected="tab === 'presets'" data-help="Presets: the mappings that come with the editor" @click="emit('tab', 'presets')">Presets</button>
    </div>

    <div v-if="tab === 'file'" class="ip-pick" data-group="source">
      <input ref="input" type="file" accept=".map,.json" hidden @change="picked" />
      <button type="button" class="ui-btn" data-help="Choose file: picks a .MAP or .JSON from your computer" @click="input?.click()">Choose file…</button>
    </div>
    <div v-else class="ip-pick" data-group="source">
      <input v-model="filter" class="ui-input" type="text" placeholder="Filter presets" @keydown.esc.stop="($event.target as HTMLInputElement).blur()" aria-label="Filter presets" data-help="Filter: narrows the presets by name or description" />
      <div v-if="presetsError" class="ip-note ip-error">{{ presetsError }}</div>
      <div class="ip-list">
        <button
          v-for="p in shown" :key="p.id" type="button" class="ip-preset" :class="{ 'ip-chosen': source?.kind === 'preset' && source.label === p.label }"
          :data-help="(p.description ?? p.label) + ' · click chooses it'" @click="emit('preset', p)"
        >{{ p.label }}<span v-if="p.category" class="ip-cat"> · {{ p.category }}</span></button>
      </div>
    </div>

    <div v-if="loading" class="ip-note">Loading…</div>
    <div v-else-if="source" class="ip-source" data-group="what">
      <div class="ip-label" :data-help="source.label">{{ source.label }}</div>
      <div class="ip-name" data-help="The name inside the mapping">Name: {{ source.name || '—' }}</div>
      <div class="ip-desc" data-help="Its description">{{ source.description || 'No description' }}</div>
    </div>
    <div v-else class="ip-note">{{ tab === 'file' ? 'Choose a .MAP or .JSON file to replace the slot with.' : 'Choose a preset to replace the slot with.' }}</div>

    <div v-if="source" class="ip-fold" data-group="add">
      <button type="button" class="ip-foldline" :aria-expanded="add.open" data-help="Add rows instead: puts some of its rows into the mapping and keeps the rest · the table shows where they land" @click="add.toggle()"><SymbolIcon :name="add.open ? 'chevron-down' : 'chevron-right'" /> Add rows instead</button>
    </div>
    <div v-if="source && add.open" class="ip-add" data-group="add">
      <ImportRangeForm
        :row-count="add.rowCount" :last-row="add.lastRow" :start-line="add.startLine" :end-line="add.endLine" :target-row="add.targetRow"
        :selected-count="add.count" :last-target-row="add.lastTargetRow"
        @start="add.setStart" @end="add.setEnd" @target="add.setTarget" @first-free="add.firstFree"
      />
      <label class="ui-check" data-help="Row comments: brings the file's row comments along"><input v-model="add.rowComments" type="checkbox" /> Row comments</label>
      <label class="ui-check" data-help="Row colours: brings the file's row colours along"><input v-model="add.rowColors" type="checkbox" /> Row colours</label>
    </div>

    <div class="ip-actions" data-group="actions">
      <button
        v-if="source && add.open" type="button" class="ui-btn ui-btn-primary" :disabled="isLocked || add.count < 1"
        :data-help="isLocked ? lockText + ' · Add rows is refused' : 'Add rows: puts the chosen rows in at the insert row, the other rows stay · Undo brings it back'"
        @click="add.run()"
      >Add {{ add.count }} row{{ add.count === 1 ? '' : 's' }} at row {{ rowNumber(add.targetRow) }}</button>
      <button
        v-else type="button" class="ui-btn ui-btn-primary" :disabled="!source || isLocked"
        :data-help="isLocked ? lockText + ' · Replace is refused' : 'Replace: swaps the whole mapping of slot ' + slotNumber + ' for this one · Undo brings the old one back'"
        @click="emit('replace')"
      >Replace slot {{ slotNumber }}</button>
      <button type="button" class="ui-btn" data-help="Cancel: closes the panel without importing · Esc" @click="emit('close')">Cancel</button>
    </div>
  </section>
</template>

<style scoped>
.ip-panel { flex: none; padding: 10px 14px 12px; overflow-y: auto; height: 100%; display: flex; flex-direction: column; gap: 6px; font-family: var(--font-mono); font-size: var(--text-small); }
.ip-title { font-size: var(--text-size); }
.ip-tabs { display: flex; gap: 2px; }
.ip-tab { padding: 2px 8px; background: transparent; border: 0; color: var(--dim); font: inherit; cursor: pointer; }
.ip-tab:hover, .ip-tab:focus-visible { background: var(--line); color: var(--fg); }
.ip-tab.ip-on { color: var(--accent); }
.ip-pick { display: flex; flex-direction: column; gap: 4px; }
.ip-list { display: flex; flex-direction: column; max-height: 220px; overflow-y: auto; }
.ip-preset { text-align: left; padding: 3px 6px; background: transparent; border: 0; border-bottom: 1px solid var(--line); color: var(--fg); font: inherit; cursor: pointer; }
.ip-preset:hover, .ip-preset:focus-visible { background: var(--line); }
.ip-preset.ip-chosen { color: var(--accent); }
.ip-cat { color: var(--dim); font-size: var(--text-tiny); }
.ip-note { color: var(--dim); line-height: 1.4; }
.ip-error { color: var(--danger); }
.ip-source { display: flex; flex-direction: column; gap: 2px; padding: 4px 0; border-top: 1px solid var(--line); }
.ip-label { color: var(--accent); word-break: break-all; }
.ip-name, .ip-desc { color: var(--dim); }
.ip-desc { white-space: pre-wrap; word-break: break-word; max-height: 8em; overflow-y: auto; }
.ip-add { display: flex; flex-direction: column; gap: 6px; padding: 2px 0 6px; }
.ip-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.ip-fold { border-top: 1px solid var(--line); padding-top: 4px; }
.ip-foldline { background: transparent; border: 0; padding: 0 2px; color: var(--dim); font: inherit; cursor: pointer; }
.ip-foldline:hover, .ip-foldline:focus-visible { color: var(--fg); }
</style>
