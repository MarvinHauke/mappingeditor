<script lang="ts">
let nextId = 0;
</script>

<script setup lang="ts" generic="V extends string | number">
/**
 * The app's own drop-down list (plan 0008 Decision 21), for what a native <select> did: a button with
 * the current entry and a chevron, a list below it (above when there is no room) in the menus' look:
 * dark, a check on the current entry. Keys: Enter, Space, ↑ ↓ open it; ↑ ↓ Home End move; Enter or Space
 * picks; Esc closes and the focus stays on the button; a letter jumps to an entry. A press outside or
 * Tab out closes it. Help and other attributes go to the button; class and style to the box.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useAttrs, type StyleValue } from 'vue';
import SymbolIcon from './SymbolIcon.vue';
import { opensAbove } from '../composables/popupFit';
import { usePressOutside } from '../composables/usePressOutside';

defineOptions({ inheritAttrs: false });

export interface DropDownOption<T> { value: T; label: string }

const props = defineProps<{ modelValue: V; options: DropDownOption<V>[]; label: string; disabled?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: V] }>();

const attrs = useAttrs();
const buttonAttrs = computed(() => {
  const { class: _c, style: _s, ...rest } = attrs;
  return rest;
});

const uid = `dd${(nextId += 1)}`;

const root = ref<HTMLElement | null>(null);
const button = ref<HTMLButtonElement | null>(null);
const list = ref<HTMLElement | null>(null);
const open = ref(false);
const above = ref(false);
const highlighted = ref(0);
/** The list is fixed to the screen, so a panel's own overflow never cuts it off. */
const place = ref<Record<string, string>>({});

const currentIndex = computed(() => props.options.findIndex((o) => o.value === props.modelValue));
const currentLabel = computed(() => props.options[currentIndex.value]?.label ?? '');

const LIST_MAX = 240;
const ROW = 22;

async function show(): Promise<void> {
  if (props.disabled || open.value) return;
  const at = button.value!.getBoundingClientRect();
  const area = button.value!.closest('[data-scroll-area]')?.getBoundingClientRect() ?? { top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth };
  above.value = opensAbove(at, { top: Math.max(0, area.top), bottom: Math.min(window.innerHeight, area.bottom), left: 0, right: 0 }, Math.min(LIST_MAX, props.options.length * ROW + 8));
  place.value = above.value
    ? { left: at.left + 'px', bottom: window.innerHeight - at.top + 4 + 'px', minWidth: at.width + 'px' }
    : { left: at.left + 'px', top: at.bottom + 4 + 'px', minWidth: at.width + 'px' };
  highlighted.value = Math.max(0, currentIndex.value);
  open.value = true;
  await nextTick();
  reveal();
}

function close(refocus = true): void {
  open.value = false;
  if (refocus) button.value?.focus({ preventScroll: true });
}

function pick(index: number): void {
  const option = props.options[index];
  if (option && option.value !== props.modelValue) emit('update:modelValue', option.value);
  close();
}

/** Brings the highlighted entry into the list's own view, never scrolling the page. */
function reveal(): void {
  const box = list.value;
  const line = box?.children[highlighted.value] as HTMLElement | undefined;
  if (!box || !line) return;
  if (line.offsetTop < box.scrollTop) box.scrollTop = line.offsetTop;
  else if (line.offsetTop + line.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = line.offsetTop + line.offsetHeight - box.clientHeight;
}

function move(to: number): void {
  const last = props.options.length - 1;
  highlighted.value = Math.min(last, Math.max(0, to));
  reveal();
}

let typed = '';
let typedAt = 0;
/** A letter jumps to the next entry starting with what was typed (a pause starts over). */
function jump(letter: string): void {
  const now = Date.now();
  typed = now - typedAt > 700 ? letter : typed + letter;
  typedAt = now;
  const from = typed.length === 1 ? highlighted.value + 1 : highlighted.value;
  const count = props.options.length;
  for (let i = 0; i < count; i += 1) {
    const at = (from + i) % count;
    if (props.options[at].label.toLowerCase().startsWith(typed.toLowerCase())) return move(at);
  }
}

function onKey(event: KeyboardEvent): void {
  if (props.disabled || event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key;
  if (!open.value) {
    if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ') {
      event.preventDefault();
      void show();
    }
    return;
  }
  if (key === 'Escape') { event.preventDefault(); close(); return; }
  if (key === 'Tab') { close(false); return; }
  if (key === 'ArrowDown') move(highlighted.value + 1);
  else if (key === 'ArrowUp') move(highlighted.value - 1);
  else if (key === 'Home') move(0);
  else if (key === 'End') move(props.options.length - 1);
  else if (key === 'Enter' || key === ' ') pick(highlighted.value);
  else if (key.length === 1) jump(key);
  else return;
  event.preventDefault();
}

function onFocusOut(event: FocusEvent): void {
  if (open.value && event.relatedTarget && !root.value?.contains(event.relatedTarget as Node)) close(false);
}

usePressOutside(root, () => close(false));
// A fixed list would stay behind when the page moves
// (only a scroll of what holds the drop-down: a line box scrolling beside it must not close it)
const away = (event: Event): void => {
  const t = event.target as Node;
  if (open.value && !list.value?.contains(t) && (t === (document as Node) || t.contains?.(root.value))) close(false);
};
const resized = (): void => { if (open.value) close(false); };
onMounted(() => { window.addEventListener('scroll', away, true); window.addEventListener('resize', resized); });
onBeforeUnmount(() => { window.removeEventListener('scroll', away, true); window.removeEventListener('resize', resized); });
</script>

<template>
  <div ref="root" class="dd-box" :class="attrs.class" :style="attrs.style as StyleValue" @focusout="onFocusOut">
    <button
      ref="button" type="button" class="dd-button" :class="{ 'dd-open': open }" :disabled="disabled"
      role="combobox" aria-haspopup="listbox" :aria-expanded="open" :aria-controls="uid + '-list'" :aria-label="label"
      :aria-activedescendant="open ? uid + '-' + highlighted : undefined"
      v-bind="buttonAttrs" @click="open ? close() : show()" @keydown="onKey"
    >
      <span class="dd-text">{{ currentLabel }}</span><SymbolIcon name="chevron-down" />
    </button>
    <div v-if="open" :id="uid + '-list'" ref="list" class="dd-list" :class="{ 'dd-above': above }" role="listbox" :aria-label="label" :style="place">
      <div
        v-for="(o, i) in options" :id="uid + '-' + i" :key="String(o.value)" class="dd-entry" :class="{ 'dd-on': i === highlighted }"
        role="option" :aria-selected="o.value === modelValue" @mousemove="highlighted = i" @mousedown.prevent @click="pick(i)"
      ><span class="dd-mark"><SymbolIcon v-if="o.value === modelValue" name="check" /></span><span class="dd-label">{{ o.label }}</span></div>
    </div>
  </div>
</template>

<style scoped>
.dd-box { position: relative; display: inline-flex; min-width: 0; }
.dd-button { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; height: 22px; padding: 0 6px; background: var(--sunken); border: 1px solid var(--line); color: var(--fg); font: inherit; font-size: var(--text-small); text-align: left; cursor: pointer; }
.dd-button:hover:not(:disabled), .dd-open { background: var(--line); }
.dd-button:focus-visible { outline: 1px dashed var(--accent); outline-offset: 0; }
.dd-button:disabled { opacity: 0.5; cursor: not-allowed; }
.dd-text { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.dd-list { position: fixed; z-index: 1200; max-height: 240px; overflow: auto; padding: 4px 0; background: var(--surface); border: 1px solid var(--line); box-shadow: 0 6px 20px var(--shadow); font-size: var(--text-small); white-space: nowrap; }
.dd-entry { display: flex; align-items: center; gap: 6px; height: 22px; padding: 0 10px 0 6px; color: var(--fg); cursor: pointer; }
.dd-on { background: var(--line); }
.dd-mark { flex: none; width: 12px; display: inline-flex; color: var(--accent); }
.dd-label { overflow: hidden; text-overflow: ellipsis; }
</style>
