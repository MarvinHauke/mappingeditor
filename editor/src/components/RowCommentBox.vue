<script setup lang="ts">
/**
 * A row's comment, typed in the Selection panel: one undo step when the box is left (or the panel
 * turns to another row), not one per key. `inline` (a mark's comment fields): one line until focused,
 * then the whole text. In a locked slot it is dimmed and read-only, not disabled, so its whole text can
 * be read and selected; a try to type says so on the help line (plan 0008 Decisions 22, 23).
 */
import { onBeforeUnmount, ref, watch } from 'vue';
import { showHelpLocked } from '../composables/useHelpLine';

const props = defineProps<{ row: number; text: string; isLocked: boolean; inline?: boolean }>();
const emit = defineEmits<{ change: [row: number, text: string] }>();

const draft = ref(props.text);
const box = ref<HTMLTextAreaElement | null>(null);
// The row the draft belongs to, which may no longer be the shown one
let draftRow = props.row;
let typed = false;

/** Nothing typed is kept in a locked slot: the box shows the stored text again. */
function drop(): void {
  typed = false;
  draft.value = props.text;
  if (box.value) box.value.value = props.text;
}

function commit(): void {
  if (!typed) return;
  if (props.isLocked) return drop();
  typed = false;
  emit('change', draftRow, draft.value);
}

// A lock that comes on while a draft is unsaved drops the draft (it would be written when unlocked)
watch(() => props.isLocked, (locked) => { if (locked) drop(); });

watch(() => [props.row, props.text] as const, ([row, text]) => {
  if (row !== draftRow) commit();
  // What is being typed is not overwritten from outside (a redo from the Log)
  else if (typed) return;
  draftRow = row;
  typed = false;
  draft.value = text;
});
onBeforeUnmount(commit);

/** An inline field shows all its text while it has the focus. */
function grow(): void {
  const el = box.value;
  if (!props.inline || !el) return;
  el.style.height = 'auto';
  el.style.height = el.scrollHeight + 'px';
}
function shrink(): void {
  if (box.value) box.value.style.height = '';
}

function input(event: Event): void {
  if (props.isLocked) return drop();
  draft.value = (event.target as HTMLTextAreaElement).value;
  typed = true;
  grow();
}
function leave(): void {
  commit();
  shrink();
}
function key(event: KeyboardEvent): void {
  // Esc leaves the box; the table does not see the key
  if (event.key === 'Escape') {
    event.preventDefault();
    (event.target as HTMLTextAreaElement).blur();
  } else if (props.isLocked && !event.ctrlKey && !event.metaKey && (event.key.length === 1 || ['Backspace', 'Delete', 'Enter'].includes(event.key))) {
    showHelpLocked();
  }
}
</script>

<template>
  <textarea
    ref="box" class="ui-input rc-box" :class="{ 'rc-locked': isLocked, 'rc-inline': inline }" :rows="inline ? 1 : 3" aria-label="Row comment" :value="draft" :readonly="isLocked"
    placeholder="Comment for this row"
    data-help="Comment: a note on this row, saved in JSON and Markdown, not in the .MAP · Esc leaves"
    @input="input" @focus="grow" @blur="leave" @keydown="key"
  ></textarea>
</template>

<style scoped>
/* The input look (controls.css .ui-input): the darkest background */
.rc-box { display: block; width: 100%; box-sizing: border-box; resize: none; }
.rc-locked { opacity: 0.6; border-color: var(--locked); }
.rc-inline { overflow: hidden; min-height: 0; }
.rc-inline:focus { max-height: 12em; overflow: auto; }
</style>
