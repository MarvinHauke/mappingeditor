<script setup lang="ts">
/**
 * A button that is one symbol (plan 0008 Decision 20): dim, bright under the pointer, at least 20×20
 * (`.sym-btn`, controls.css). `danger` (red under the pointer) only for a × that deletes something.
 * Label, help and click come through as attributes.
 */
import SymbolIcon, { type SymbolName } from './SymbolIcon.vue';

withDefaults(defineProps<{ symbol: SymbolName; size?: 12 | 14; danger?: boolean }>(), { size: 12, danger: false });
</script>

<template>
  <button type="button" class="sym-btn" :class="{ 'sym-btn-danger': danger }"><SymbolIcon :name="symbol" :size="size" /></button>
</template>
