import { ref } from 'vue';

export function useRowSelection() {
  // The selected row: at most one (more rows are a mark's, plan 0012)
  const selectedRowIndex = ref<number | null>(null);

  /** A click on a row number: selects the row, or lets it go (plan 0005 Decision 15). */
  function handleRowClick(rowIndex: number): void {
    selectedRowIndex.value = selectedRowIndex.value === rowIndex ? null : rowIndex;
  }

  // Handle scroll to row from LogMonitor
  function handleScrollToRow(rowIndex: number): void {
    selectedRowIndex.value = rowIndex;

    // Scroll the row into view
    const rowElement = document.querySelector(`[data-row-index="${rowIndex}"]`);
    if (rowElement) {
      rowElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function clearRowSelection(): void {
    selectedRowIndex.value = null;
  }

  return {
    selectedRowIndex,
    handleRowClick,
    handleScrollToRow,
    clearRowSelection
  };
}
