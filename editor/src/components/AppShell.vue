<script setup lang="ts">
/**
 * The frame of the editor (plan 0005): header line, left side column, the mapping table in its own
 * scroll area, right side column; the help line lies below it. Sizes come from the layout rule.
 */
import { computed, onBeforeUnmount, onMounted, reactive } from 'vue';
import { COLUMN_MIN, HEADER_HEIGHT, TABLE_WIDTH, layoutFor, type ColumnSide, type PinnedTab } from '../composables/layoutRule';

const props = defineProps<{
  /** No panel is switched on for the left column: it takes no room. */
  leftEmpty: boolean;
  rightEmpty: boolean;
  /** The left column's pinned tab and the height it was dragged to. */
  pinned: PinnedTab | null;
  splitHeight: number | null;
}>();

const size = reactive({ width: window.innerWidth, height: window.innerHeight });
const resized = (): void => { size.width = window.innerWidth; size.height = window.innerHeight; };
onMounted(() => window.addEventListener('resize', resized));
onBeforeUnmount(() => window.removeEventListener('resize', resized));

const layout = computed(() => layoutFor({
  ...size, pinned: props.pinned, splitHeight: props.splitHeight, empty: { left: props.leftEmpty, right: props.rightEmpty },
}));
// Strips and drawers come with step 8: until then a column that should fold keeps its least width
// and the frame scrolls sideways, so nothing covers the table
const widthOf = (side: ColumnSide): string => {
  const { state, width } = layout.value[side];
  return (state === 'strip' ? COLUMN_MIN[side] : width) + 'px';
};
</script>

<template>
  <div class="as-shell">
    <header class="as-header" :style="{ height: HEADER_HEIGHT + 'px' }">
      <slot name="header" />
    </header>
    <div class="as-main">
      <aside v-if="layout.left.state !== 'hidden'" class="as-column as-left" aria-label="Left panels" :style="{ width: widthOf('left') }">
        <slot name="left" :split="layout.split" :folds="layout.folds" />
      </aside>
      <main class="as-table" data-scroll-area :style="{ minWidth: TABLE_WIDTH + 'px' }">
        <slot />
      </main>
      <aside v-if="layout.right.state !== 'hidden'" class="as-column as-right" aria-label="Right panels" :style="{ width: widthOf('right') }">
        <slot name="right" :variables-form="layout.variables" />
      </aside>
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
  padding: 8px;
  overflow: hidden auto;
}
/* Its tabs lay themselves out (LeftColumn) */
.as-left { border-right: 1px solid var(--line); padding: 0; overflow: hidden; }
/* Variables never scrolls and the Log scrolls itself (plan 0005 Decisions 11, 12) */
.as-right { border-left: 1px solid var(--line); overflow: hidden; }

.as-table {
  flex: 1;
  overflow: auto;
  padding: 8px 0;
}
</style>
