<script setup lang="ts">
/**
 * A row's comment, typed in the Selection panel: one undo step when the box is left (or the panel
 * turns to another row), not one per key.
 */
import { onBeforeUnmount, ref, watch } from 'vue';

const props = defineProps<{ row: number; text: string; isLocked: boolean }>();
const emit = defineEmits<{ change: [row: number, text: string] }>();

const draft = ref(props.text);
// The row the draft belongs to, which may no longer be the shown one
let draftRow = props.row;
let typed = false;

function commit(): void {
  if (!typed) return;
  typed = false;
  emit('change', draftRow, draft.value);
}

watch(() => [props.row, props.text] as const, ([row, text]) => {
  if (row !== draftRow) commit();
  // What is being typed is not overwritten from outside (a redo from the Log)
  else if (typed) return;
  draftRow = row;
  typed = false;
  draft.value = text;
});
onBeforeUnmount(commit);

function input(event: Event): void {
  draft.value = (event.target as HTMLTextAreaElement).value;
  typed = true;
}
/** Esc leaves the box; the table does not see the key. */
function leave(event: KeyboardEvent): void {
  event.preventDefault();
  (event.target as HTMLTextAreaElement).blur();
}
</script>

<template>
  <textarea
    class="rc-box" rows="3" aria-label="Row comment" :value="draft" :disabled="isLocked"
    placeholder="Comment for this row"
    data-help="Comment: a note on this row, saved in JSON and Markdown, not in the .MAP · Esc leaves"
    @input="input" @blur="commit" @keydown.esc="leave"
  ></textarea>
</template>

<style scoped>
.rc-box { display: block; width: 100%; resize: none; padding: 4px 8px; background: var(--sunken); border: 1px solid var(--line); color: var(--fg); font: inherit; }
.rc-box:focus { outline: 1px solid var(--accent); }
.rc-box:disabled { opacity: 0.5; }
</style>
