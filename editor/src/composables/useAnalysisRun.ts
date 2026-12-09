/** Runs the analyzer after each change, debounced; its result replaces the Problems list (plan 0015). */
import { watch, onUnmounted, type Ref } from 'vue';
import type { CommandMetadata } from '../commands/Command';
import { useWarningLog } from './useWarningLog';

export interface UseAnalysisRunOptions {
  analyzeDocument: () => void;
  /** The slot's undo and redo stacks: every edit, undo, redo and import moves one of them. */
  undoHistory: Ref<CommandMetadata[]>;
  redoHistory: Ref<CommandMetadata[]>;
  problemCount: () => number;
  delayMs?: number;
}

export function useAnalysisRun({ analyzeDocument, undoHistory, redoHistory, problemCount, delayMs = 300 }: UseAnalysisRunOptions): { runNow: () => void } {
  const { addDebug } = useWarningLog();
  let timer: ReturnType<typeof setTimeout> | null = null;

  function runNow(): void {
    if (timer) clearTimeout(timer);
    timer = null;
    analyzeDocument();
    addDebug('analyzer', `Analysis: ${problemCount()} problem${problemCount() === 1 ? '' : 's'}`);
  }

  watch(
    () => [undoHistory.value.length, redoHistory.value.length, undoHistory.value[undoHistory.value.length - 1]?.timestamp].join(':'),
    () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(runNow, delayMs);
    },
  );
  onUnmounted(() => { if (timer) clearTimeout(timer); });
  return { runNow };
}
