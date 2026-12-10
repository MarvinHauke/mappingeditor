/** The Problems list with its seen marks: per slot, kept across reloads (plan 0015 Decision 8). */
import { computed, ref, watch, type Ref } from 'vue';
import type { AnalyzerWarning } from './useStaticAnalyzer';
import { loadSeen, problemCounts, problemLines, pruneSeen, saveSeen, toggleSeen, type ProblemSlot } from './problemSeen';

/**
 * `editMark`: changes whenever the slot's mapping is edited (its undo and redo stacks move). Marks are
 * dropped only for a problem that went away after such an edit; a list that comes from loading or
 * switching the slot (the default mapping first, then the stored one) never drops one.
 */
export function useProblemsSeen(problems: Ref<AnalyzerWarning[]>, activeSlot: Ref<ProblemSlot>, editMark: () => string) {
  const seen = ref<Set<string>>(loadSeen(localStorage, activeSlot.value));
  // The marks are the slot's: switching brings the other slot's
  // The first list after loading or a switch may not be this slot's analysis yet: an empty one drops nothing
  let baseline: string | null = null;
  watch(activeSlot, (slot) => { seen.value = loadSeen(localStorage, slot); baseline = null; });
  // A problem that went away loses its mark
  watch(problems, (list) => {
    const mark = editMark();
    // The first list after loading or a switch only sets the baseline; a later one with the same edits is still loading
    if (baseline === null || mark === baseline) { baseline = mark; return; }
    baseline = mark;
    const kept = pruneSeen(seen.value, list);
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
