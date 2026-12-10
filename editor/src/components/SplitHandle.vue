<script setup lang="ts">
/**
 * The bar that sizes the panel above it (plan 0015 Decision 9), for both side columns: drag, Up and
 * Down, double-click for what the panel needs. It tells the height the panel should have; the layout
 * rule keeps it between its limits.
 */
const props = withDefaults(defineProps<{
  label: string;
  help: string;
  /** How far the bar's middle lies below the panel above it. */
  inset?: number;
  /** The column's gap above and below is pulled in, so the bar sits between the panels. */
  pulled?: boolean;
}>(), { inset: 8, pulled: true });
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
  emit('resize', Math.round(event.clientY - panel.getBoundingClientRect().top - props.inset));
}
function nudge(event: KeyboardEvent, by: number): void {
  event.preventDefault();
  const panel = above(event.currentTarget as HTMLElement);
  if (panel) emit('resize', Math.round(panel.getBoundingClientRect().height) + by);
}
</script>

<template>
  <div
    class="sh-handle" :class="{ 'sh-pulled': pulled }" role="separator" aria-orientation="horizontal" :aria-label="label" tabindex="0" :data-help="help"
    @pointerdown="grab" @pointermove="drag" @dblclick="emit('resize', null)"
    @keydown.up="nudge($event, -24)" @keydown.down="nudge($event, 24)"
  ></div>
</template>

<style scoped>
.sh-handle { flex: none; height: 7px; cursor: row-resize; touch-action: none; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); background: var(--surface); }
.sh-pulled { margin: -4px -12px; }
.sh-handle:hover, .sh-handle:focus-visible { background: var(--accent); }
</style>
