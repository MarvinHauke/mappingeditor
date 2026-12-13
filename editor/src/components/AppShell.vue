<script setup lang="ts">
/**
 * The frame of the editor (plan 0005): header line, left side column, the mapping table in its own
 * scroll area, right side column; the help line lies below it. Sizes come from the layout rule. A
 * column that no longer fits is a strip of its panel names; a click opens it as a drawer over the
 * table, which Esc or a press outside closes (Decisions 19, 23).
 */
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import SymbolIcon from './SymbolIcon.vue';
import { HEADER_HEIGHT, STRIP_WIDTH, TABLE_WIDTH, layoutFor, type ColumnSide, type PinnedTab } from '../composables/layoutRule';

const props = defineProps<{
  /** No panel is switched on for the left column: it takes no room. */
  leftEmpty: boolean;
  rightEmpty: boolean;
  /** The left column's pinned tab and the height it was dragged to. */
  pinned: PinnedTab | null;
  splitHeight: number | null;
  /** A History or Problems tab is pinned below Variables in the right column. */
  rightPinned: boolean;
  /** The right column's main part, as dragged. */
  variablesHeight: number | null;
  /** The number (1 or 2) of the active slot while it is locked: the table gets a dashed frame; else null. */
  lockedSlot?: number | null;
  /** What a folded column's strip names. */
  strips: Record<ColumnSide, { id: string; label: string }[]>;
}>();

const emit = defineEmits<{ strip: [side: ColumnSide, id: string]; table: [] }>();

const size = reactive({ width: window.innerWidth, height: window.innerHeight });
const resized = (): void => { size.width = window.innerWidth; size.height = window.innerHeight; };

const drawer = ref<ColumnSide | null>(null);
const layout = computed(() => layoutFor({
  ...size, pinned: props.pinned, splitHeight: props.splitHeight, rightPinned: props.rightPinned, variablesHeight: props.variablesHeight, drawer: drawer.value,
  empty: { left: props.leftEmpty, right: props.rightEmpty },
}));
// A window grown wide enough has the column back: no drawer
watch(layout, (now) => { if (drawer.value && now[drawer.value].state !== 'drawer') drawer.value = null; });

const root = ref<HTMLElement | null>(null);
const drawerElement = (): HTMLElement | null => root.value?.querySelector<HTMLElement>('.as-drawer') ?? null;
// The strip button the drawer was opened from, to give the focus back to
let opener: HTMLElement | null = null;
// Opened by an area key (F6, Ctrl/⌘+←/→): Esc then returns to the table, not to a strip button
let byAreaKey = false;

async function toggle(side: ColumnSide, id: string, event: MouseEvent): Promise<void> {
  if (drawer.value === side && opener === event.currentTarget) {
    drawer.value = null;
    return;
  }
  opener = event.currentTarget as HTMLElement;
  byAreaKey = false;
  drawer.value = side;
  emit('strip', side, id);
  // Opened by key: the focus goes into the drawer
  if (event.detail === 0) {
    await nextTick();
    drawerElement()?.querySelector<HTMLElement>('button, select, textarea, input')?.focus();
  }
}

function pressed(event: PointerEvent): void {
  const box = drawerElement();
  const target = event.target as Element;
  if (!box || box.contains(target) || target.closest('.as-strip')) return;
  // A text box in the drawer is left first, so what was typed is kept
  if (box.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  drawer.value = null;
}

function escape(event: KeyboardEvent): void {
  // One Esc closes one thing: a menu, an unfolded line or a text box inside takes it first
  if (!drawer.value || event.defaultPrevented || event.key !== 'Escape' || (event.target as Element).matches('input, textarea, select')) return;
  event.preventDefault();
  drawer.value = null;
  if (byAreaKey) emit('table');
  else opener?.focus();
  byAreaKey = false;
}

onMounted(() => {
  window.addEventListener('resize', resized);
  document.addEventListener('pointerdown', pressed, true);
  // Not in the capture phase: the others' captures come first, whenever they were mounted
  document.addEventListener('keydown', escape);
});
onBeforeUnmount(() => {
  window.removeEventListener('resize', resized);
  document.removeEventListener('pointerdown', pressed, true);
  document.removeEventListener('keydown', escape);
});

const folded = (side: ColumnSide): boolean => layout.value[side].state === 'strip' || layout.value[side].state === 'drawer';
const drawn = (side: ColumnSide): boolean => layout.value[side].state === 'open' || layout.value[side].state === 'drawer';

defineExpose({
  /** Brings a folded column's panels into view; nothing to do for an open one. */
  openDrawer(side: ColumnSide): void {
    if (folded(side)) drawer.value = side;
  },
  /** An area key opens a folded column: true when there was one to open. Esc then returns to the table. */
  openDrawerByKey(side: ColumnSide): boolean {
    if (!folded(side)) return false;
    byAreaKey = true;
    drawer.value = side;
    return true;
  },
  closeDrawer(): void {
    drawer.value = null;
  },
});
</script>

<template>
  <div ref="root" class="as-shell">
    <header class="as-header" :style="{ height: HEADER_HEIGHT + 'px' }">
      <slot name="header" />
    </header>
    <div class="as-main">
      <nav v-if="folded('left')" class="as-strip as-left" aria-label="Left panels, folded" :style="{ width: STRIP_WIDTH + 'px' }">
        <button
          v-for="item in strips.left" :key="item.id" type="button" :aria-expanded="drawer === 'left'"
          :data-help="item.label + ': opens the left column over the table · Esc closes it'" @click="toggle('left', item.id, $event)"
        >{{ item.label }}</button>
      </nav>
      <aside
        v-if="drawn('left')" data-area="left" class="as-column as-left" :class="{ 'as-drawer': drawer === 'left' }" aria-label="Left panels"
        :style="{ width: layout.left.width + 'px', left: drawer === 'left' ? STRIP_WIDTH + 'px' : undefined }"
      >
        <slot name="left" :split="layout.split" />
      </aside>
      <div class="as-tablebox" :class="{ 'as-locked': lockedSlot }" :style="{ minWidth: TABLE_WIDTH + 'px' }">
        <main class="as-table" data-area="table" data-scroll-area>
          <slot />
        </main>
        <!-- The frame is the box's, not the scrolling rows': it stays put while the table scrolls -->
        <template v-if="lockedSlot">
          <div class="as-lockframe" aria-hidden="true"></div>
          <span class="as-locklabel" :data-help="'Slot ' + lockedSlot + ' is locked · changes are refused · Unlock in the header'">
            <SymbolIcon name="lock" :filled="true" /> Locked
          </span>
        </template>
      </div>
      <aside
        v-if="drawn('right')" data-area="right" class="as-column as-right" :class="{ 'as-drawer': drawer === 'right' }" aria-label="Right panels"
        :style="{ width: layout.right.width + 'px', right: drawer === 'right' ? STRIP_WIDTH + 'px' : undefined }"
      >
        <slot name="right" :variables-form="layout.variables" :variables-height="layout.variablesHeight" :variables-range="layout.variablesRange" />
      </aside>
      <nav v-if="folded('right')" class="as-strip as-right" aria-label="Right panels, folded" :style="{ width: STRIP_WIDTH + 'px' }">
        <button
          v-for="item in strips.right" :key="item.id" type="button" :aria-expanded="drawer === 'right'"
          :data-help="item.label + ': opens the right column over the table · Esc closes it'" @click="toggle('right', item.id, $event)"
        >{{ item.label }}</button>
      </nav>
    </div>
  </div>
</template>

<style scoped>
.as-shell {
  position: fixed;
  inset: 0 0 var(--help-line-height) 0;
  display: flex;
  flex-direction: column;
}

.as-header {
  flex: none;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 0 16px;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
  white-space: nowrap;
}

.as-main {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: auto hidden;
}

.as-column {
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 12px;
  overflow: hidden auto;
}

/* Two classes, so the columns' own padding does not take the strip's */
.as-main .as-strip {
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 2px;
  background: var(--surface);
}
.as-strip button {
  writing-mode: vertical-rl;
  padding: 12px 4px;
  background: transparent;
  border: 1px solid var(--line);
  color: var(--fg);
  font-family: var(--font-mono);
  white-space: nowrap;
  cursor: pointer;
}
.as-strip button:hover, .as-strip button:focus-visible { background: var(--line); }

/* A folded column opened over the table */
.as-column.as-drawer {
  position: absolute;
  top: 0;
  bottom: 0;
  z-index: 20;
  background: var(--bg);
  box-shadow: 0 0 24px var(--shadow);
}
/* Its tabs lay themselves out (LeftColumn) */
.as-left { border-right: 1px solid var(--line); padding: 0; overflow: hidden; }
/* Its tabs lay themselves out (RightColumn); Variables scrolls in its own body (plan 0005 Decision 36) */
.as-right { border-left: 1px solid var(--line); padding: 0; overflow: hidden; }

.as-tablebox { position: relative; display: flex; flex: 1; }
.as-table {
  flex: 1;
  min-width: 0;
  overflow: auto;
  padding: 8px 0;
}
/* The label sits above the first row, not over it */
.as-locked .as-table { padding-top: 22px; }
/* A locked slot (plan 0008 Decision 24): dashed orange round the table; the mark's solid yellow stays apart */
.as-lockframe { position: absolute; inset: 0; border: 2px dashed var(--locked); pointer-events: none; }
.as-locklabel {
  position: absolute; top: 0; right: 18px; display: flex; align-items: center; gap: 4px; padding: 1px 6px;
  background: var(--locked); color: var(--bg); font-size: var(--text-tiny); font-weight: bold; text-transform: uppercase; letter-spacing: 0.08em;
}
</style>
