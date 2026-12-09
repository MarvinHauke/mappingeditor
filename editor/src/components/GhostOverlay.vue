<script setup lang="ts">
/** The incoming row over a table row during an import preview. */
import type { GhostRow } from '../composables/usePresetImport';

defineProps<{ ghost: GhostRow; cutCount: number | null }>();
</script>

<template>
  <div class="go-overlay" aria-hidden="true">
    <span class="go-src">← {{ ghost.srcIndex }}</span>
    <span class="go-content">{{ ghost.sourceType }}/{{ ghost.sourceFunc }} → {{ ghost.destType }}/{{ ghost.destFunc }}</span>
    <span v-if="cutCount" class="go-cut">↕ {{ cutCount }} cut</span>
  </div>
</template>

<style scoped>
.go-overlay {
  position: absolute;
  /* Starts after the row number */
  left: 5ch;
  top: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 10px;
  pointer-events: none;
  font-size: var(--text-tiny);
  font-weight: bold;
  color: var(--fg);
  background: color-mix(in srgb, var(--bg) 80%, transparent);
  overflow: hidden;
  white-space: nowrap;
  z-index: 2;
  letter-spacing: 0.02em;
}
.go-src { color: var(--dim); flex-shrink: 0; font-size: var(--text-tiny); font-weight: normal; }
.go-content { overflow: hidden; text-overflow: ellipsis; flex: 1; }
.go-cut { margin-left: auto; padding: 1px 5px; border: 1px solid var(--danger); color: var(--danger); font-size: var(--text-tiny); font-weight: bold; flex-shrink: 0; letter-spacing: 0; }
</style>
