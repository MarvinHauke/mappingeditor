<script setup lang="ts">
import { rowNumber } from '../services/rowWords'

defineProps<{
  rowIndex: number
}>()

const emit = defineEmits<{
  click: [rowIndex: number]
}>()
</script>

<template>
  <span
    class="row-ref-badge"
    @click.stop="emit('click', rowIndex)"
    :data-help="`Row ${rowNumber(rowIndex)}: scrolls to it`"
  >{{ rowNumber(rowIndex) }}</span>
</template>

<style scoped>
.row-ref-badge {
  font-size: var(--text-tiny);
  color: var(--accent);
  background: color-mix(in srgb, var(--accent) 18%, transparent);
  padding: 0 2px;
  border-radius: 2px;
  cursor: pointer;
  display: inline-block;
  margin: 0 1px;
}

.row-ref-badge:hover {
  background: color-mix(in srgb, var(--accent) 36%, transparent);
}
</style>
