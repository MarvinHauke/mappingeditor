/**
 * How many things a panel gives up so that it needs no scrolling: measured, not estimated. Starting
 * from none, a step is added while the panel's box still overflows; this runs again when the box's
 * column changes size or what is shown changes, all before the screen is drawn.
 */
import { nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue';

export function useFitSteps(panel: Ref<HTMLElement | null>, shown: () => string, steps: number) {
  const step = ref(0);
  let running = false;
  let again = false;

  const overflows = (): boolean => {
    const box = panel.value?.parentElement;
    return !!box && box.scrollHeight > box.clientHeight;
  };

  async function fit(): Promise<void> {
    // A text box being typed in stays as it is
    if (panel.value?.contains(document.activeElement) && document.activeElement?.tagName === 'TEXTAREA') return;
    if (running) {
      again = true;
      return;
    }
    running = true;
    do {
      again = false;
      step.value = 0;
      await nextTick();
      while (step.value < steps && overflows()) {
        step.value++;
        await nextTick();
      }
    } while (again);
    running = false;
  }

  // The column, not the box: a pinned box is as high as its content
  const observer = new ResizeObserver(() => { void fit(); });
  // What was skipped while typing is done when the text box is left
  const left = (event: FocusEvent): void => {
    if ((event.target as Element).tagName === 'TEXTAREA') setTimeout(() => { void fit(); });
  };
  onMounted(() => {
    const column = panel.value?.closest('[data-fit-column]');
    if (column) observer.observe(column);
    panel.value?.addEventListener('focusout', left);
    void fit();
  });
  onBeforeUnmount(() => {
    observer.disconnect();
    panel.value?.removeEventListener('focusout', left);
  });
  watch(shown, () => { void fit(); }, { flush: 'post' });

  return step;
}
