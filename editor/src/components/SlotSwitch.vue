<script setup lang="ts">
/** The two slots, the active one's lock, and Undo / Redo, in the header (plan 0005 Decisions 5, 37). */
import SymbolIcon from './SymbolIcon.vue';
import { computed } from 'vue';
import { stepHelp } from '../composables/historyView';

const props = defineProps<{
  activeSlot: 'A' | 'B';
  isLockedA: boolean;
  isLockedB: boolean;
  hasDataA: boolean;
  hasDataB: boolean;
  canUndo: boolean;
  canRedo: boolean;
  /** The step Undo takes back / Redo does again, as the history names it. */
  undoDescription: string | null;
  redoDescription: string | null;
}>();

/** The active slot again toggles its lock, as its key does. */
const emit = defineEmits<{ switchSlot: [slot: 'A' | 'B']; undo: []; redo: [] }>();

const slots = computed(() => (['A', 'B'] as const).map((slot) => {
  const num = slot === 'A' ? '1' : '2';
  const active = props.activeSlot === slot;
  const locked = slot === 'A' ? props.isLockedA : props.isLockedB;
  const help = active
    ? `Slot ${num}: ${locked ? 'unlocks it for editing' : 'locks it against changes'} · ${num} again`
    : `Slot ${num}${locked ? ' (locked)' : ''}: switches to it · ${num}`;
  return { slot, num, active, locked, help, hasData: slot === 'A' ? props.hasDataA : props.hasDataB };
}));
const active = computed(() => slots.value.find((s) => s.active)!);

/**
 * The table's cursor keeps the focus. A text box is left first, so what was typed in it goes into the
 * slot it was typed in.
 */
function keepCursor(event: MouseEvent): void {
  if (document.activeElement?.hasAttribute('data-stop')) event.preventDefault();
}
</script>

<template>
  <div class="ss-slots" @mousedown="keepCursor">
    <button
      v-for="s in slots" :key="s.slot" type="button"
      class="ss-button" :class="{ 'ss-active': s.active, 'ss-locked': s.locked, 'ss-empty': !s.hasData }"
      :aria-label="'Slot ' + s.num" :aria-pressed="s.active" :data-help="s.help"
      @click="emit('switchSlot', s.slot)"
    >{{ s.num }}</button>
    <button
      type="button" class="ss-button ss-lock" :class="{ 'ss-locked': active.locked }" :aria-pressed="active.locked"
      :aria-label="'Lock slot ' + active.num"
      :data-help="(active.locked ? 'Locked: unlocks slot ' : 'Lock: protects slot ') + active.num + (active.locked ? ' for editing' : ' against changes') + ' · ' + active.num"
      @click="emit('switchSlot', activeSlot)"
    ><SymbolIcon :name="active.locked ? 'lock' : 'lock-open'" :size="14" :filled="active.locked" /></button>
    <button type="button" class="ss-button ss-step ss-undo" :aria-disabled="!canUndo" :data-help="stepHelp('Undo', undoDescription)" @click="canUndo && emit('undo')">Undo</button>
    <button type="button" class="ss-button ss-step" :aria-disabled="!canRedo" :data-help="stepHelp('Redo', redoDescription)" @click="canRedo && emit('redo')">Redo</button>
  </div>
</template>

<style scoped>
.ss-slots { flex: none; display: flex; gap: 2px; }
.ss-button { min-width: 32px; height: 28px; padding: 0 8px; background: transparent; border: 1px solid var(--line); color: var(--fg); font: inherit; cursor: pointer; }
.ss-button:hover:not(.ss-active) { background: var(--line); }
.ss-active { background: var(--accent); border-color: var(--accent); color: var(--bg); }
.ss-empty:not(.ss-active) { border-style: dashed; opacity: 0.7; }
/* Orange means locked everywhere (red is delete) */
.ss-locked { border-color: var(--locked); }
.ss-locked:not(.ss-active) { color: var(--locked); }
/* The padlock: filled when the slot is locked, with the orange frame */
.ss-lock { display: inline-flex; align-items: center; justify-content: center; margin-left: 6px; }
/* Undo and Redo: greyed when there is nothing to do */
.ss-undo { margin-left: 6px; }
/* Framed as Lock is; greyed through aria-disabled, so the help line still says why */
.ss-step[aria-disabled='true'] { color: var(--dim); opacity: 0.5; cursor: default; }
.ss-step[aria-disabled='true']:hover { background: transparent; }
</style>
