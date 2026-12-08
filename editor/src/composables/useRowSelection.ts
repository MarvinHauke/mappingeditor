import { ref, computed, type Ref } from 'vue';

export function useRowSelection(
  rowComments: Ref<Record<number, string>>
) {
  // The selected row: at most one (more rows are a mark's, plan 0012)
  const selectedRowIndices = ref<Set<number>>(new Set());

  // Comment section expansion state
  const expandedCommentRowIndex = ref<number | null>(null);

  // Computed for backwards compatibility with single selection UI
  const selectedRowIndex = computed(() =>
    selectedRowIndices.value.size === 1
      ? [...selectedRowIndices.value][0]
      : null
  );

  /** An open detail follows the selection; a comment is made for it to type into. */
  function openDetail(rowIndex: number): void {
    if (rowComments.value[rowIndex] === undefined) rowComments.value[rowIndex] = '';
    expandedCommentRowIndex.value = rowIndex;
  }

  /** A click on a row number: selects the row, then opens its detail, then lets it go. */
  function handleRowClick(rowIndex: number): void {
    if (!selectedRowIndices.value.has(rowIndex)) {
      selectedRowIndices.value = new Set([rowIndex]);
      if (expandedCommentRowIndex.value !== null) openDetail(rowIndex);
    } else if (expandedCommentRowIndex.value !== rowIndex) {
      openDetail(rowIndex);
    } else {
      selectedRowIndices.value = new Set();
      expandedCommentRowIndex.value = null;
    }
  }

  // Handle scroll to row from LogMonitor
  function handleScrollToRow(rowIndex: number): void {
    // Select the row (no comment opens)
    selectedRowIndices.value.clear();
    selectedRowIndices.value.add(rowIndex);
    expandedCommentRowIndex.value = null;
    selectedRowIndices.value = new Set(selectedRowIndices.value);

    // Scroll the row into view
    const rowElement = document.querySelector(`[data-row-index="${rowIndex}"]`);
    if (rowElement) {
      rowElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function clearRowSelection(): void {
    selectedRowIndices.value.clear();
    selectedRowIndices.value = new Set();
  }

  function isRowSelected(rowIndex: number): boolean {
    return selectedRowIndices.value.has(rowIndex);
  }

  return {
    selectedRowIndices,
    expandedCommentRowIndex,
    selectedRowIndex,
    handleRowClick,
    handleScrollToRow,
    clearRowSelection,
    isRowSelected
  };
}
