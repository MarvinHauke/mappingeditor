<script setup lang="ts">
/**
 * A header button with what drops down from it (plan 0005 step 2): the File and Settings menus and
 * the mapping's description. A press outside, Esc or the button closes it; opened by key, the focus
 * goes in and the arrows walk the entries.
 */
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';

const props = defineProps<{
  /** The button's help line. */
  help: string;
  /** Which edge of the button the drop-down starts at. */
  align?: 'left' | 'right';
  /** Take the focus on every opening, not only by key (a text box). */
  takesFocus?: boolean;
}>();

const root = ref<HTMLElement | null>(null);
const button = ref<HTMLButtonElement | null>(null);
const open = ref(false);

const entries = (): HTMLElement[] =>
  Array.from(root.value?.querySelectorAll<HTMLElement>('.hm-panel :is(button, input, textarea):not(:disabled)') ?? []);

function close(refocus = true): void {
  open.value = false;
  if (refocus) button.value?.focus();
}

async function toggle(event: MouseEvent): Promise<void> {
  if (open.value) return close();
  open.value = true;
  // A click from the keyboard has no click count
  if (!props.takesFocus && event.detail !== 0) return;
  await nextTick();
  entries()[0]?.focus();
}

/** Esc closes it wherever the focus is; the table's keys see it as taken. */
function escape(event: KeyboardEvent): void {
  if (!open.value || event.key !== 'Escape') return;
  event.preventDefault();
  close();
}

/** The arrows walk the entries, not the table. */
function onKey(event: KeyboardEvent): void {
  if (!open.value) return;
  if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !(event.target instanceof HTMLTextAreaElement)) {
    event.preventDefault();
    const list = entries();
    const at = list.indexOf(event.target as HTMLElement);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    list[at < 0 ? 0 : (at + step + list.length) % list.length]?.focus();
  }
}

function pressed(event: PointerEvent): void {
  if (open.value && !root.value?.contains(event.target as Node)) close(false);
}
/** Tab out of the menu closes it. */
function focusLeft(event: FocusEvent): void {
  if (event.relatedTarget && !root.value?.contains(event.relatedTarget as Node)) close(false);
}

onMounted(() => {
  document.addEventListener('pointerdown', pressed, true);
  document.addEventListener('keydown', escape, true);
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', pressed, true);
  document.removeEventListener('keydown', escape, true);
});
</script>

<template>
  <div ref="root" class="hm-menu" @keydown="onKey" @focusout="focusLeft">
    <button ref="button" type="button" class="hm-button" :class="{ 'hm-open': open }" aria-haspopup="true" :aria-expanded="open" :data-help="help" @click="toggle">
      <slot name="button" />
    </button>
    <div v-if="open" class="hm-panel" :class="align === 'right' ? 'hm-right' : 'hm-left'">
      <slot :close="close" />
    </div>
  </div>
</template>

<style scoped>
.hm-menu { position: relative; display: flex; }

.hm-button {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  height: 28px;
  padding: 0 12px;
  background: transparent;
  border: 1px solid var(--line);
  color: var(--fg);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.hm-button:hover, .hm-open { background: var(--line); }

.hm-panel {
  position: absolute;
  top: calc(100% + 4px);
  z-index: 1200;
  max-height: calc(100vh - 100px);
  overflow: auto;
  padding: 8px;
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: 0 6px 20px var(--shadow);
  white-space: normal;
}
.hm-left { left: 0; }
.hm-right { right: 0; }
</style>
