<script setup lang="ts">
/**
 * The help line (plan 0003, Decisions 5 and 9): one fixed line along the bottom of the window. Shows the
 * help text of the element under the mouse or focus, else the idle line. Text too long for the line holds
 * for 1 s, scrolls slowly (about 40 px/s) to its end and stays there; it starts again from the beginning
 * when the element changes (`serial`). With "Reduce motion" on, it is cut with "…" instead.
 * With a `url` the text ends in the link to XOR's manual; only that part is clickable (plan 0004 Decision 60).
 */
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import KeyHelp from './KeyHelp.vue';
import { keyHelpOpen } from '../composables/keyHelp';
import { openManual } from '../composables/useHelpLine';

const props = defineProps<{ text: string; serial: number; error?: boolean; locked?: boolean; vimKeys: boolean; url?: string | null }>();

const HOLD_MS = 1000;
const SPEED_PX_PER_S = 40;

const box = ref<HTMLElement | null>(null);
const inner = ref<HTMLElement | null>(null);
const reduceMotion = ref(false);
let media: MediaQueryList | null = null;
const onMedia = (): void => { reduceMotion.value = media?.matches ?? false; void restart(); };

/** Back to the start, then scrolls when the text is wider than the line. */
let run = 0;
async function restart(): Promise<void> {
  const my = ++run;
  const el = inner.value;
  const outer = box.value;
  if (!el || !outer) return;
  el.style.transition = 'none';
  el.style.transform = 'translateX(0)';
  await nextTick();
  if (my !== run) return; // a newer call took over
  if (reduceMotion.value) return;
  const overflow = el.scrollWidth - outer.clientWidth;
  if (overflow <= 0) return;
  void el.offsetWidth; // the reset takes effect before the transition is set
  el.style.transition = `transform ${overflow / SPEED_PX_PER_S}s linear ${HOLD_MS}ms`;
  el.style.transform = `translateX(-${overflow}px)`;
}

watch(() => [props.text, props.serial, props.url], () => { void restart(); });
// The window's width changes how much overflows
const onResize = (): void => { void restart(); };
onMounted(() => {
  media = window.matchMedia('(prefers-reduced-motion: reduce)');
  reduceMotion.value = media.matches;
  media.addEventListener('change', onMedia);
  window.addEventListener('resize', onResize);
  void restart();
});
onBeforeUnmount(() => {
  media?.removeEventListener('change', onMedia);
  window.removeEventListener('resize', onResize);
});

const openKeys = (): void => { keyHelpOpen.value = true; };
const follow = (): void => { if (props.url) openManual(props.url); };
</script>

<template>
  <!-- mousedown.prevent: a press on the line leaves the focus where it is -->
  <div class="hl-line" :class="{ 'hl-error': error, 'hl-locked': locked }" role="status" aria-live="off" data-help-line @mousedown.prevent>
    <!-- The link is for the mouse; the keyboard has F1 -->
    <div ref="box" class="hl-text" :class="{ 'hl-cut': reduceMotion }">
      <span ref="inner" class="hl-inner">
        <span class="hl-words">{{ text }}</span>
        <span v-if="url" class="hl-tail">{{ ' · ' }}<span class="hl-manual" @click="follow">XOR manual ↗</span> (use F1 for details)</span>
      </span>
    </div>
    <button type="button" class="hl-keys" aria-label="Key help" data-help="Key help: all keys (?)" @click="openKeys">?</button>
  </div>
  <KeyHelp v-if="keyHelpOpen" :vim-keys="vimKeys" />
</template>

<style>
.hl-line {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  height: var(--help-line-height);
  z-index: 1500;
  display: flex;
  align-items: center;
  padding: 0 12px;
  background: var(--sunken);
  border-top: 1px solid var(--line);
  color: var(--fg);
  font-family: var(--font-mono);
  font-size: var(--text-small);
  white-space: nowrap;
  overflow: hidden;
}
/* An error (Decision 6): shows first, stays until the pointer moves to another element */
.hl-error { color: var(--danger); border-top-color: var(--danger); }
/* A slot's refusal: orange, as everything locked (Decision 24) */
.hl-locked { color: var(--locked); border-top-color: var(--locked); }
.hl-manual { color: var(--accent); cursor: pointer; }
.hl-manual:hover { text-decoration: underline; }
.hl-tail { white-space: pre; }
.hl-text { flex: 1; min-width: 0; overflow: hidden; }
.hl-inner { display: inline-block; will-change: transform; }
.hl-keys { margin-left: 12px; padding: 0 8px; background: transparent; border: 1px solid var(--line); color: var(--dim); font: inherit; line-height: 1.4; cursor: pointer; }
.hl-keys:hover, .hl-keys:focus-visible { border-color: var(--accent); color: var(--fg); }
/* Reduce motion: no scrolling, cut with an ellipsis */
.hl-cut .hl-inner { display: flex; }
.hl-cut .hl-words { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.hl-cut .hl-tail { flex: none; }
</style>
