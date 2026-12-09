<script setup lang="ts">
import { rowNumber } from '../services/rowWords'

const props = defineProps<{
  rowIndex: number
  /** The last row of a run: the badge reads "00–45" and a click still goes to `rowIndex`. */
  to?: number
}>()

const emit = defineEmits<{
  click: [rowIndex: number]
}>()

const text = (): string => (props.to !== undefined && props.to !== props.rowIndex ? `${rowNumber(props.rowIndex)}–${rowNumber(props.to)}` : rowNumber(props.rowIndex))
const help = (): string => (props.to !== undefined && props.to !== props.rowIndex ? `Rows ${text()}: scrolls to the first` : `Row ${rowNumber(props.rowIndex)}: scrolls to it`)
</script>

<template>
  <span
    class="row-ref-badge"
    @click.stop="emit('click', rowIndex)"
    :data-help="help()"
  >{{ text() }}</span>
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
