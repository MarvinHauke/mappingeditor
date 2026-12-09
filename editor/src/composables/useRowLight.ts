import { ref } from 'vue';

/**
 * The rows the table lights while the pointer is on a variable in the Uses tab (plan 0008 Decision 8):
 * the Variables panel sets them, the table's row numbers read them. One shared state, like the help line.
 */
export const litRows = ref<ReadonlySet<number>>(new Set());

export function lightRows(rows: number[]): void {
  litRows.value = new Set(rows);
}

export function dimRows(): void {
  if (litRows.value.size > 0) litRows.value = new Set();
}
