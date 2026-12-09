<script setup lang="ts">
/**
 * The frame of a dialog (plan 0008 step 2): a title, one close ×, the body. Esc is the dialog's own
 * business. The backdrop lets the table's ghost rows show; it does not take presses.
 */
defineProps<{
  title: string;
  /** The title's help line (a long file name shows in full there). */
  titleHelp?: string;
  /** The dialog's width, e.g. "340px". */
  width?: string;
  closeHelp: string;
}>();
defineEmits<{ close: [] }>();
</script>

<template>
  <div class="df-backdrop">
    <div class="df-dialog" role="dialog" aria-modal="true" :aria-label="title" :style="{ width: width ?? '380px' }">
      <div class="df-header">
        <span class="df-title" :data-help="titleHelp">{{ title }}</span>
        <button type="button" class="ui-close" aria-label="Close" :data-help="closeHelp" @click="$emit('close')">×</button>
      </div>
      <div class="df-body"><slot /></div>
    </div>
  </div>
</template>

<style scoped>
.df-backdrop { position: fixed; inset: 0; background: color-mix(in srgb, var(--shadow) 45%, transparent); pointer-events: none; z-index: 9000; display: flex; align-items: center; justify-content: center; }
.df-dialog { position: relative; pointer-events: auto; max-width: 92vw; max-height: 90vh; overflow-y: auto; background: var(--surface); border: 1px solid var(--line); box-shadow: 0 8px 24px var(--shadow); }
.df-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 10px; border-bottom: 1px solid var(--line); }
.df-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fg); font-weight: bold; }
.df-body { display: flex; flex-direction: column; gap: 8px; padding: 10px; }
</style>
