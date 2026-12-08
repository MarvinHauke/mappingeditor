<script setup lang="ts">
/**
 * The help line (plan 0003, Decisions 5 and 9): one fixed line along the bottom of the window. Shows the
 * help text of the element under the mouse or focus, else the idle line. Text too long for the line holds
 * for 1 s, scrolls slowly (about 40 px/s) to its end and stays there; it starts again from the beginning
 * when the element changes (`serial`). With "Reduce motion" on, it is cut with "…" instead.
 */
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps<{ text: string; serial: number; error?: boolean }>();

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

watch(() => [props.text, props.serial], () => { void restart(); });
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
</script>

<template>
  <div class="hl-line" :class="{ 'hl-error': error }" role="status" aria-live="off">
    <div ref="box" class="hl-text" :class="{ 'hl-cut': reduceMotion }">
      <span ref="inner" class="hl-inner">{{ text }}</span>
    </div>
  </div>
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
.hl-text { flex: 1; min-width: 0; overflow: hidden; }
.hl-inner { display: inline-block; will-change: transform; }
/* Reduce motion: no scrolling, cut with an ellipsis */
.hl-cut { text-overflow: ellipsis; }
.hl-cut .hl-inner { display: inline; }
</style>
