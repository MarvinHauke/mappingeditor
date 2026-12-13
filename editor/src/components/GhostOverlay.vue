<script setup lang="ts">
/**
 * The incoming row in place of a table row during an import preview (plan 0014): the same line the
 * table draws, from the file's row, dimmed. Pointer and focus pass it by (inert).
 */
import SymbolIcon from './SymbolIcon.vue';
import type { MappingDocument } from '@/core';
import MappingRowLine from './MappingRowLine.vue';
import type { GhostRow } from '../composables/usePresetImport';

defineProps<{
  ghost: GhostRow;
  /** The table row it covers. */
  index: number;
  document: MappingDocument;
  displayRowIndexAsHex: boolean;
  cutCount: number | null;
}>();
</script>

<template>
  <div class="go-overlay" inert aria-hidden="true">
    <MappingRowLine
      class="go-line" :row="ghost.row" :shown-index="index" :version="document.header" :document="document"
      :display-row-index-as-hex="displayRowIndexAsHex" :cursor-col="null" :open-col="null" :warning="false" :skipped-by="null" number-help="" preview
    />
    <span v-if="cutCount" class="go-cut"><SymbolIcon name="cut" /> {{ cutCount }} cut</span>
  </div>
</template>

<style scoped>
/* Opaque, so the current row beneath does not show; the incoming row in it is dimmed */
.go-overlay { position: absolute; inset: 0; z-index: 2; background: var(--bg); }
.go-line { opacity: 0.55; }
.go-cut { position: absolute; right: 1ch; top: 0; line-height: var(--row-height); padding: 0 5px; border: 1px solid var(--danger); color: var(--danger); font-size: var(--text-tiny); font-weight: bold; }
</style>
