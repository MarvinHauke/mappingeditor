<script setup lang="ts">
/**
 * The bar that sizes the panel above it (plan 0015 Decision 9), as the left column's split: drag, Up
 * and Down, double-click for what the panel needs. It tells the height the panel should have; the
 * layout rule keeps it between its limits.
 */
defineProps<{ label: string; help: string }>();
const emit = defineEmits<{ resize: [height: number | null] }>();

const above = (handle: HTMLElement): HTMLElement | null => handle.previousElementSibling as HTMLElement | null;
function grab(event: PointerEvent): void {
  event.preventDefault();
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}
function drag(event: PointerEvent): void {
  const handle = event.currentTarget as HTMLElement;
  const panel = above(handle);
  if (!handle.hasPointerCapture(event.pointerId) || !panel) return;
  // The pointer is the bar's middle: the panel ends the column gap and half a bar before it
  emit('resize', Math.round(event.clientY - panel.getBoundingClientRect().top - 8));
}
function nudge(event: KeyboardEvent, by: number): void {
  event.preventDefault();
  const panel = above(event.currentTarget as HTMLElement);
  if (panel) emit('resize', Math.round(panel.getBoundingClientRect().height) + by);
}
</script>

<template>
  <div
    class="sh-handle" role="separator" aria-orientation="horizontal" :aria-label="label" tabindex="0" :data-help="help"
    @pointerdown="grab" @pointermove="drag" @dblclick="emit('resize', null)"
    @keydown.up="nudge($event, -24)" @keydown.down="nudge($event, 24)"
  ></div>
</template>

<style scoped>
/* As the left column's bar; the column's gap above and below is pulled in so the bar sits between the panels */
.sh-handle { flex: none; height: 7px; margin: -4px -12px; cursor: row-resize; touch-action: none; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); background: var(--surface); }
.sh-handle:hover, .sh-handle:focus-visible { background: var(--accent); }
</style>
