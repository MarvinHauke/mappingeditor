<script setup lang="ts">
/** A panel that fills what its side column has left: a title line, then its content (plan 0005). */
defineProps<{
  title: string;
  /** The help line text of the title line (plan 0003). */
  help?: string;
}>();
</script>

<template>
  <section class="pf-panel">
    <div class="pf-title" :data-help="help">
      <span class="pf-text">{{ title }}</span>
      <slot name="header-extra" />
    </div>
    <div class="pf-body"><slot /></div>
  </section>
</template>

<style scoped>
/* Flat (plan 0008 Decision 8): no frame, no title bar, a heading in small dim capitals */
.pf-panel { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; }
.pf-title { flex: none; display: flex; align-items: center; gap: 8px; padding: 6px 8px 2px; color: var(--dim); font-size: var(--text-tiny); letter-spacing: 0.08em; text-transform: uppercase; white-space: nowrap; }
.pf-text { flex: 1; }
.pf-body { flex: 1; min-height: 0; display: flex; flex-direction: column; }
</style>
