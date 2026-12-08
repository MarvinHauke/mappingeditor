<script setup lang="ts">
/**
 * The "Keys" overlay (plan 0004 Decision 31): sections by area, key chips left, the action right.
 * Esc, `?`, the × or a press beside it close it, and the focus goes back where it was.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { keyHelpOpen, keyHelpSections } from '../composables/keyHelp';

const props = defineProps<{ vimKeys: boolean }>();

const sections = computed(() => keyHelpSections(props.vimKeys));
const body = ref<HTMLElement | null>(null);
let before: HTMLElement | null = null;

const close = (): void => { keyHelpOpen.value = false; };

/** Keys stay in the overlay; the list scrolls with the arrows, PageUp and PageDown. */
function onKey(event: KeyboardEvent): void {
  if (event.key === 'Escape' || event.key === '?') close();
  else if (event.key !== 'Tab') return;
  event.preventDefault();
  event.stopPropagation();
}

onMounted(() => {
  before = document.activeElement as HTMLElement | null;
  body.value?.focus();
});
onBeforeUnmount(() => before?.focus({ preventScroll: true }));
</script>

<template>
  <div class="khelp-backdrop" @mousedown.self.prevent="close">
    <div class="khelp-box" role="dialog" aria-modal="true" aria-label="Keys" @keydown="onKey">
      <div class="khelp-head">
        <span>Keys</span>
        <button type="button" class="khelp-close" aria-label="Close" data-help="Close the key help (Esc)" @click="close">×</button>
      </div>
      <div ref="body" class="khelp-body" tabindex="0">
        <section v-for="section in sections" :key="section.title" class="khelp-section">
          <h2 class="khelp-title">{{ section.title }}</h2>
          <div v-for="line in section.lines" :key="line.what" class="khelp-line">
            <span class="khelp-chips"><kbd v-for="chip in line.chips" :key="chip" class="khelp-chip">{{ chip }}</kbd></span>
            <span>{{ line.what }}</span>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.khelp-backdrop {
  position: fixed;
  inset: 0 0 var(--help-line-space) 0;
  z-index: 9000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: var(--shadow);
}
.khelp-box {
  display: flex;
  flex-direction: column;
  width: min(1000px, 100%);
  max-height: 100%;
  background: var(--surface);
  border: 1px solid var(--dim);
  color: var(--fg);
  font-family: var(--font-mono);
  font-size: var(--text-small);
}
.khelp-head { display: flex; justify-content: space-between; align-items: center; padding: 4px 12px; border-bottom: 1px solid var(--line); color: var(--accent); }
.khelp-close { background: transparent; border: 0; color: var(--fg); font: inherit; font-size: 20px; cursor: pointer; }
.khelp-body { overflow-y: auto; padding: 8px 12px; columns: 2 420px; column-gap: 32px; outline: none; }
.khelp-section { break-inside: avoid; margin-bottom: 12px; }
.khelp-title { margin: 0 0 4px; font: inherit; color: var(--accent); }
.khelp-line { display: grid; grid-template-columns: 19ch 1fr; gap: 1ch; align-items: baseline; padding: 1px 0; }
.khelp-chips { display: flex; flex-wrap: wrap; gap: 4px; }
.khelp-chip { padding: 0 4px; background: var(--sunken); border: 1px solid var(--line); border-radius: 2px; color: var(--fg); font: inherit; font-size: 12px; }
</style>
