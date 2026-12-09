/** What the table shows of an import before it is done: the incoming rows as ghosts (plan 0010). */
import { computed, ref } from 'vue';
import type { GhostRow, ImportPreview } from './usePresetImport';

export function useImportPreview() {
  const importPreview = ref<ImportPreview | null>(null);

  // O(1) lookup: target rowIndex → GhostRow
  const previewRowMap = computed(() => {
    const map = new Map<number, GhostRow>();
    if (!importPreview.value) return map;
    const { targetIndex, ghostRows } = importPreview.value;
    ghostRows.forEach((gr, i) => map.set(targetIndex + i, gr));
    return map;
  });

  /** The last ghost row, when rows are cut off the end: how many. */
  function cutAt(rowIndex: number): number | null {
    const preview = importPreview.value;
    if (!preview || preview.cutCount === 0) return null;
    return rowIndex === preview.targetIndex + preview.ghostRows.length - 1 ? preview.cutCount : null;
  }

  const rowClass = (rowIndex: number): string | null => (previewRowMap.value.has(rowIndex) ? 'row--preview-insert' : null);

  return { importPreview, previewRowMap, cutAt, rowClass };
}
