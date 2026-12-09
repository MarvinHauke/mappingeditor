<script setup lang="ts">
/** The two slots and the active one's lock, in the header (plan 0005 Decision 5). */
import { computed } from 'vue';

const props = defineProps<{
  activeSlot: 'A' | 'B';
  isLockedA: boolean;
  isLockedB: boolean;
  hasDataA: boolean;
  hasDataB: boolean;
}>();

/** The active slot again toggles its lock, as its key does. */
const emit = defineEmits<{ switchSlot: [slot: 'A' | 'B'] }>();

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
      :data-help="(active.locked ? 'Locked: unlocks slot ' : 'Lock: protects slot ') + active.num + (active.locked ? ' for editing' : ' against changes') + ' · ' + active.num"
      @click="emit('switchSlot', activeSlot)"
    >{{ active.locked ? 'Locked' : 'Lock' }}</button>
  </div>
</template>

<style scoped>
.ss-slots { flex: none; display: flex; gap: 2px; }
.ss-button { min-width: 32px; height: 28px; padding: 0 8px; background: transparent; border: 1px solid var(--line); color: var(--fg); font: inherit; cursor: pointer; }
.ss-button:hover:not(.ss-active) { background: var(--line); }
.ss-active { background: var(--accent); border-color: var(--accent); color: var(--bg); }
.ss-empty:not(.ss-active) { border-style: dashed; opacity: 0.7; }
.ss-locked { border-color: var(--danger); }
.ss-locked:not(.ss-active) { color: var(--danger); }
/* As wide as "Locked", so nothing beside it moves */
.ss-lock { width: 9ch; margin-left: 6px; }
</style>
