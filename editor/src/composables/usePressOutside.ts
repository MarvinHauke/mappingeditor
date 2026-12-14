import { onBeforeUnmount, onMounted, type Ref } from 'vue';

/**
 * Calls `pressed` for a pointer press outside the box; the focused control inside blurs first. A press
 * on the help line is not outside: the popup its text and manual link are about stays open.
 */
export function usePressOutside(box: Ref<HTMLElement | null>, pressed: () => void): void {
  const listener = (event: PointerEvent): void => {
    if (!box.value || box.value.contains(event.target as Node)) return;
    const target = event.target as Element;
    if (target.closest?.('[data-help-line]') && !target.closest('button')) return;
    (document.activeElement as HTMLElement | null)?.blur();
    pressed();
  };
  onMounted(() => document.addEventListener('pointerdown', listener, true));
  onBeforeUnmount(() => document.removeEventListener('pointerdown', listener, true));
}
