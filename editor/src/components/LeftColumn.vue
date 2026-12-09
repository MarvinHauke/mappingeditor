<script setup lang="ts">
/**
 * The left side column (plan 0005 Decisions 12, 13, 21): the tabs Selection, Connections and, reserved
 * for plan 0007, Debug. A pinned tab stays on top, as high as it needs or as dragged; the others share
 * the rest, and there both parts may scroll.
 */
import { computed, ref } from 'vue';
import { TAB_NAMES, type LeftTab, type LeftTabs } from '../composables/leftTabs';

const props = defineProps<{
  tabs: LeftTabs;
  /** The pinned part's height by the layout rule; null without a pin. */
  split: number | null;
  /** The user dragged the split: the pinned part is that high, not what it needs. */
  dragged: boolean;
  /** Said on a tab that is not open: a learn listening in the Selection panel (Decision 30). */
  notes?: Partial<Record<LeftTab, string>>;
}>();

const emit = defineEmits<{
  open: [tab: LeftTab];
  pin: [tab: LeftTab | null];
  /** Null: back to what the pinned tab needs. */
  resize: [height: number | null];
}>();

// The Selection tab is as high as its content; a list like the MIDI messages takes the height it is given
const topStyle = computed(() => (props.split === null ? {}
  : props.tabs.pinned === 'selection' && !props.dragged ? { maxHeight: props.split + 'px' } : { height: props.split + 'px' }));
const rest = computed(() => props.tabs.shown.filter((tab) => tab !== props.tabs.pinned));

const top = ref<HTMLElement | null>(null);
function drag(event: PointerEvent): void {
  const handle = event.currentTarget as HTMLElement;
  if (!handle.hasPointerCapture(event.pointerId) || !top.value) return;
  emit('resize', Math.round(event.clientY - top.value.getBoundingClientRect().top));
}
function grab(event: PointerEvent): void {
  event.preventDefault();
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}
function nudge(event: KeyboardEvent, by: number): void {
  event.preventDefault();
  if (top.value) emit('resize', Math.round(top.value.getBoundingClientRect().height) + by);
}
</script>

<template>
  <div class="lc-column" data-fit-column>
    <template v-if="tabs.pinned">
      <section ref="top" class="lc-part lc-top" :style="topStyle">
        <div class="lc-tabs" data-group="tabs">
          <span class="lc-tab lc-on">{{ TAB_NAMES[tabs.pinned] }}</span>
          <button type="button" class="lc-pin lc-on" aria-pressed="true" data-help="Unpin: the tabs share the whole column again" @click="emit('pin', null)">Unpin</button>
        </div>
        <div class="lc-body"><slot :name="tabs.pinned" /></div>
      </section>
      <div
        class="lc-handle" role="separator" aria-orientation="horizontal" aria-label="Height of the pinned tab" tabindex="0"
        data-help="Split: drag, or Up and Down, to size the pinned tab · double-click: as high as it needs"
        @pointerdown="grab" @pointermove="drag" @dblclick="emit('resize', null)"
        @keydown.up="nudge($event, -24)" @keydown.down="nudge($event, 24)"
      ></div>
    </template>

    <section class="lc-part lc-rest">
      <div class="lc-tabs" role="tablist" data-group="tabs">
        <button
          v-for="tab in rest" :key="tab" type="button" role="tab" class="lc-tab" :class="{ 'lc-on': tabs.open === tab }"
          :aria-selected="tabs.open === tab" :data-help="TAB_NAMES[tab] + ' tab'" @click="emit('open', tab)"
        >{{ TAB_NAMES[tab] }}<span v-if="tabs.open !== tab && notes?.[tab]" class="lc-note"> · {{ notes[tab] }}</span></button>
        <button type="button" role="tab" class="lc-tab" aria-selected="false" aria-disabled="true" data-help="Debug: reserved for the simulator (plan 0007)">Debug</button>
        <button
          v-if="!tabs.pinned && tabs.shown.length > 1 && tabs.open" type="button" class="lc-pin" aria-pressed="false"
          data-help="Pin: keeps this tab open on top, the others below it" @click="emit('pin', tabs.open)"
        >Pin</button>
      </div>
      <div class="lc-body"><slot v-if="tabs.open" :name="tabs.open" /></div>
    </section>
  </div>
</template>

<style scoped>
.lc-column { display: flex; flex-direction: column; height: 100%; min-height: 0; font-family: var(--font-mono); }
.lc-part { display: flex; flex-direction: column; min-height: 0; }
.lc-top { flex: 0 0 auto; }
.lc-rest { flex: 1 1 0; }

/* 32px, as the layout rule counts the tab bar */
.lc-tabs { flex: none; display: flex; align-items: stretch; gap: 2px; height: 32px; padding: 4px 14px 0; border-bottom: 1px solid var(--line); }
.lc-tab, .lc-pin { padding: 0 10px; background: transparent; border: 0; border-bottom: 2px solid transparent; color: var(--dim); font: inherit; line-height: 24px; }
button.lc-tab, .lc-pin { cursor: pointer; }
.lc-tab.lc-on { color: var(--fg); border-bottom-color: var(--accent); }
.lc-tab[aria-disabled='true'] { opacity: 0.4; cursor: default; }
.lc-pin { margin-left: auto; }
.lc-note { color: var(--accent); white-space: pre; }
button.lc-tab { white-space: nowrap; }
button.lc-tab:hover:not([aria-disabled='true']), .lc-pin:hover { color: var(--fg); }

.lc-body { flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 10px 14px 12px; overflow: hidden auto; }

.lc-handle { flex: none; height: 7px; cursor: row-resize; touch-action: none; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); background: var(--surface); }
.lc-handle:hover, .lc-handle:focus-visible { background: var(--accent); }
</style>
