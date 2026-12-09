import { ref, type Ref } from 'vue';

export function useRowSelection(
  rowComments: Ref<Record<number, string>>
) {
  // The selected row: at most one (more rows are a mark's, plan 0012)
  const selectedRowIndex = ref<number | null>(null);

  // Comment section expansion state
  const expandedCommentRowIndex = ref<number | null>(null);

  /** An open detail follows the selection; a comment is made for it to type into. */
  function openDetail(rowIndex: number): void {
    if (rowComments.value[rowIndex] === undefined) rowComments.value[rowIndex] = '';
    expandedCommentRowIndex.value = rowIndex;
  }

  /** A click on a row number: selects the row, then opens its detail, then lets it go. */
  function handleRowClick(rowIndex: number): void {
    if (selectedRowIndex.value !== rowIndex) {
      selectedRowIndex.value = rowIndex;
      if (expandedCommentRowIndex.value !== null) openDetail(rowIndex);
    } else if (expandedCommentRowIndex.value !== rowIndex) {
      openDetail(rowIndex);
    } else {
      selectedRowIndex.value = null;
      expandedCommentRowIndex.value = null;
    }
  }

  // Handle scroll to row from LogMonitor
  function handleScrollToRow(rowIndex: number): void {
    // Select the row (no comment opens)
    selectedRowIndex.value = rowIndex;
    expandedCommentRowIndex.value = null;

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
    expandedCommentRowIndex,
    handleRowClick,
    handleScrollToRow,
    clearRowSelection
  };
}
