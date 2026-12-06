<script setup lang="ts">
/**
 * The help line (plan 0003, Decision 5): one fixed line along the bottom of the window. Shows the help
 * text of the element under the mouse or focus, else the idle line. Long text is cut with "…" (step 3 scrolls it).
 */
defineProps<{ text: string }>();
</script>

<template>
  <div class="hl-line" role="status" aria-live="off">
    <span class="hl-text">{{ text }}</span>
  </div>
</template>

<style>
.hl-line {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  height: var(--help-line-height);
  z-index: 1500;
  display: flex;
  align-items: center;
  padding: 0 12px;
  background: #111;
  border-top: 1px solid #34cc99;
  color: #d8d8d8;
  font-family: 'Share Tech Mono', ui-monospace, monospace;
  font-size: 14px;
  white-space: nowrap;
  overflow: hidden;
}
.hl-text { overflow: hidden; text-overflow: ellipsis; min-width: 0; }
</style>
