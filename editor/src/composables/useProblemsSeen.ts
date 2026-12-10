/** The Problems list with its seen marks: per slot, kept across reloads (plan 0015 Decision 8). */
import { computed, ref, watch, type Ref } from 'vue';
import type { AnalyzerWarning } from './useStaticAnalyzer';
import { loadSeen, problemCounts, problemLines, pruneSeen, saveSeen, toggleSeen, type ProblemSlot } from './problemSeen';

export function useProblemsSeen(problems: Ref<AnalyzerWarning[]>, activeSlot: Ref<ProblemSlot>) {
  const seen = ref<Set<string>>(loadSeen(localStorage, activeSlot.value));
  // The marks are the slot's: switching brings the other slot's
  // The first list after loading or a switch may not be this slot's analysis yet: an empty one drops nothing
  let analysed = false;
  watch(activeSlot, (slot) => { seen.value = loadSeen(localStorage, slot); analysed = false; });
  // A problem that went away loses its mark
  watch(problems, (list) => {
    const kept = pruneSeen(seen.value, list, !analysed);
    analysed = true;
    if (kept.size === seen.value.size) return;
    seen.value = kept;
    saveSeen(localStorage, activeSlot.value, kept);
  });
  return {
    lines: computed(() => problemLines(problems.value, seen.value)),
    counts: computed(() => problemCounts(problems.value, seen.value)),
    toggle(problem: AnalyzerWarning): void {
      seen.value = toggleSeen(seen.value, problem);
      saveSeen(localStorage, activeSlot.value, seen.value);
    },
  };
}
