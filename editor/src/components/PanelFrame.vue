<script setup lang="ts">
/** A panel that fills what its side column has left: a title line, then its content (plan 0005). */
defineProps<{
  title: string;
  /** A thin rule above the title, the column's full width: the panel below another (plan 0008 Decision 9). */
  ruled?: boolean;
  /** The help line text of the title line (plan 0003). */
  help?: string;
}>();
</script>

<template>
  <section class="pf-panel">
    <div class="pf-title" :class="{ 'pf-ruled': ruled }" :data-help="help">
      <span class="pf-text"><slot name="title">{{ title }}</slot></span>
      <slot name="header-extra" />
    </div>
    <div class="pf-body"><slot /></div>
  </section>
</template>

<style scoped>
/* Flat (plan 0008 Decision 8): no frame, no title bar, a heading in small dim capitals */
.pf-panel { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; }
.pf-title { flex: none; display: flex; align-items: center; gap: 8px; padding: 6px 8px 2px; color: var(--dim); font-size: var(--text-tiny); letter-spacing: 0.08em; text-transform: uppercase; white-space: nowrap; }
.pf-ruled { margin: 8px -12px 0; padding: 8px 20px 2px; border-top: 1px solid var(--line); }
.pf-text { flex: 1; }
.pf-body { flex: 1; min-height: 0; display: flex; flex-direction: column; }
</style>
