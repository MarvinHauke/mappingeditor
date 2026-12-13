<script setup lang="ts">
/** The title line of a Selection section folded for lack of height; a click opens it. */
import SymbolIcon from './SymbolIcon.vue';
defineProps<{ title: string; folded: boolean }>();
const emit = defineEmits<{ toggle: [] }>();
</script>

<template>
  <button
    type="button" class="ft-title" :aria-expanded="!folded"
    :data-help="folded ? title + ' · folded for lack of height: click to open' : title + ' · click to fold'"
    @click="emit('toggle')"
  ><span class="ft-text">{{ title }}</span><SymbolIcon :name="folded ? 'chevron-right' : 'chevron-down'" /></button>
</template>

<style scoped>
.ft-title { flex: none; display: flex; gap: 8px; margin: 8px -14px 0; padding: 8px 14px 0; background: transparent; border: 0; border-top: 1px solid var(--line); color: var(--dim); font: inherit; font-size: var(--text-tiny); text-transform: uppercase; letter-spacing: 0.08em; text-align: left; cursor: pointer; }
.ft-title:hover { color: var(--fg); }
.ft-text { flex: 1; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
</style>
