<script setup lang="ts">
/** The header's File menu (plan 0005 Decision 5): open, the preset library, save, reset. */
import SymbolIcon from './SymbolIcon.vue';
import { ref } from 'vue';
import HeaderMenu from './HeaderMenu.vue';
import ConfirmEntry from './ConfirmEntry.vue';

defineProps<{ isLocked: boolean }>();

const emit = defineEmits<{
  localFile: [file: File];
  presetLibrary: [];
  save: [format: 'map' | 'json' | 'html' | 'markdown' | 'markdown-ns'];
  reset: [];
}>();

const SAVES = [
  { format: 'map', label: 'Save as MAP', help: 'MAP: saves the file the NerdSEQ reads, no comments or colours' },
  { format: 'json', label: 'Save as JSON', help: 'JSON: saves the mapping with comments and colours, to open here again' },
  { format: 'html', label: 'Save as HTML', help: 'HTML: saves the mapping as a web page' },
  { format: 'markdown', label: 'Save as Markdown', help: 'MD: saves the mapping as a Markdown table' },
  { format: 'markdown-ns', label: 'Save as Markdown, device labels', help: "NS MD: saves the Markdown table in the NerdSEQ's short labels" },
] as const;

// Outside the drop-down: it must outlive the menu until the file is picked
const fileInput = ref<HTMLInputElement | null>(null);

function picked(): void {
  const input = fileInput.value;
  const file = input?.files?.[0];
  if (!input || !file) return;
  emit('localFile', file);
  input.value = '';
}
</script>

<template>
  <input ref="fileInput" type="file" accept=".map,.json" hidden @change="picked" />
  <HeaderMenu help="File: open a mapping, the preset library, save, reset" align="right">
    <template #button>File <SymbolIcon name="chevron-down" /></template>
    <template #default="{ close }">
      <div class="fm-list">
        <button type="button" data-help="Open file: reads a .MAP or .JSON file from your computer into this slot" @click="close(); fileInput?.click()">Open file…</button>
        <button type="button" data-help="Preset library: the NerdSEQ's own mappings, to import" @click="close(); emit('presetLibrary')">Preset library…</button>
        <hr />
        <button v-for="s in SAVES" :key="s.format" type="button" :data-help="s.help" @click="close(); emit('save', s.format)">{{ s.label }}</button>
        <hr />
        <ConfirmEntry
          class="fm-danger" label="Reset slot" question="Reset slot: press again to empty it" :disabled="isLocked"
          data-help="Reset: empties all 70 rows, the variables, comments and colours of this slot · can't be undone · press twice"
          @confirmed="close(); emit('reset')"
        />
      </div>
    </template>
  </HeaderMenu>
</template>

<style scoped>
.fm-list { display: flex; flex-direction: column; gap: 2px; width: max-content; min-width: 200px; }
.fm-list button { padding: 4px 8px; background: transparent; border: 0; color: var(--fg); font: inherit; text-align: left; cursor: pointer; }
.fm-list button:hover:not(:disabled), .fm-list button:focus-visible { background: var(--line); }
.fm-list button:disabled { opacity: 0.4; cursor: not-allowed; }
.fm-list .fm-danger { color: var(--danger); }
.fm-list hr { margin: 4px 0; border: 0; border-top: 1px solid var(--line); opacity: 1; }
</style>
