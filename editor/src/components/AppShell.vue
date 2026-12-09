<script setup lang="ts">
/**
 * The frame of the editor (plan 0005): header line, left side column, the mapping table in its own
 * scroll area, right side column; the help line lies below it. Sizes come from the layout rule.
 */
import { computed, onBeforeUnmount, onMounted, reactive } from 'vue';
import { COLUMN_MIN, HEADER_HEIGHT, TABLE_WIDTH, layoutFor, type ColumnSide } from '../composables/layoutRule';

const props = defineProps<{
  /** The mapping's name, as the header shows it. */
  name: string;
  /** No panel is switched on for the left column: it takes no room. */
  leftEmpty: boolean;
}>();

const size = reactive({ width: window.innerWidth, height: window.innerHeight });
const resized = (): void => { size.width = window.innerWidth; size.height = window.innerHeight; };
onMounted(() => window.addEventListener('resize', resized));
onBeforeUnmount(() => window.removeEventListener('resize', resized));

const layout = computed(() => layoutFor({ ...size, empty: { left: props.leftEmpty } }));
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
      <div class="as-logo" role="img" aria-label="NerdSEQ Mapping File Editor"></div>
      <span class="as-name" data-help="Mapping name, as the NerdSEQ stores it">{{ name }}</span>
    </header>
    <div class="as-main">
      <aside v-if="layout.left.state !== 'hidden'" class="as-column as-left" aria-label="Left panels" :style="{ width: widthOf('left') }">
        <slot name="left" />
      </aside>
      <main class="as-table" data-scroll-area :style="{ minWidth: TABLE_WIDTH + 'px' }">
        <slot />
      </main>
      <aside class="as-column as-right" aria-label="Right panels" :style="{ width: widthOf('right') }">
        <slot name="right" />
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
  gap: 24px;
  padding: 0 16px;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
  white-space: nowrap;
}

/* The logo's shape in the theme's colour */
.as-logo {
  flex: none;
  width: 160px;
  aspect-ratio: 3225 / 600;
  background-color: var(--fg);
  mask: url('../assets/images/nerdseq-logo.png') center / contain no-repeat;
}

.as-name {
  font-family: var(--font-mono);
  font-size: var(--text-size);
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
.as-left { border-right: 1px solid var(--line); }
.as-right { border-left: 1px solid var(--line); }

.as-table {
  flex: 1;
  overflow: auto;
  padding: 8px 0;
}
</style>
