<script setup lang="ts">
/**
 * The header line (plan 0005 Decisions 5, 6): logo, mapping name, the description's first line (opens
 * the full text), the slots; the File and Settings menus come in through the default slot.
 */
import { computed } from 'vue';
import { Header } from '@/core';
import HeaderMenu from './HeaderMenu.vue';

const props = defineProps<{ isLocked: boolean }>();
const name = defineModel<string>('name', { required: true });
const description = defineModel<string>('description', { required: true });

const preview = computed(() => description.value.replace(/\s+/g, ' ').trim());
const enter = (event: KeyboardEvent): void => (event.target as HTMLInputElement).blur();
</script>

<template>
  <div class="ah-logo" role="img" aria-label="NerdSEQ Mapping File Editor"></div>
  <input
    v-model="name" type="text" class="ah-name" aria-label="Mapping name"
    :maxlength="Header.MAX_FILENAME_LENGTH" :disabled="props.isLocked"
    data-help="Mapping name: the file name for every save · type in it"
    @keydown.enter="enter" @keydown.esc="enter"
  />
  <HeaderMenu class="ah-description" help="Description: a note on the whole mapping · opens the full text" takes-focus>
    <template #button><span :class="{ 'ah-none': !preview }">{{ preview || (isLocked ? 'No description' : 'Add a description…') }}</span></template>
    <textarea
      v-model="description" class="ah-text" rows="10" aria-label="Description" :readonly="isLocked"
      placeholder="Add a description for this mapping…"
      data-help="Description: saved in JSON and Markdown, not in the .MAP · Esc closes"
    ></textarea>
  </HeaderMenu>
  <slot />
</template>

<style scoped>
/* The logo's shape in the theme's colour */
.ah-logo {
  flex: none;
  width: 160px;
  aspect-ratio: 3225 / 600;
  background-color: var(--fg);
  mask: url('../assets/images/nerdseq-logo.png') center / contain no-repeat;
}

.ah-name {
  flex: none;
  width: 14ch;
  height: 28px;
  padding: 0 8px;
  background: var(--sunken);
  border: 1px solid var(--line);
  color: var(--fg);
  font-family: var(--font-mono);
  font-size: var(--text-size);
}
.ah-name:focus { outline: 1px dashed var(--accent); }
.ah-name:disabled { opacity: 0.5; }

/* Takes the room that is left and gives it up first */
.ah-description { flex: 1; min-width: 0; }
.ah-description :deep(.hm-button) { border-color: transparent; color: var(--dim); }
.ah-none { opacity: 0.7; }

.ah-text {
  display: block;
  width: min(640px, 70vw);
  padding: 8px;
  resize: vertical;
  background: var(--sunken);
  border: 1px solid var(--line);
  color: var(--fg);
  font-family: var(--font-mono);
  font-size: var(--text-small);
}
</style>
