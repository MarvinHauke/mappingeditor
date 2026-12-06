import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';

/**
 * The help line's source (plan 0003, Decision 2): the `data-help` text of the element under the mouse,
 * else of the focused one. One delegated listener on the document; the Vue version of the UC4 Editor's help.
 * A gap between elements keeps the last text: only entering an element with help changes it.
 */
export function useHelpLine() {
  const hover = shallowRef<Element | null>(null);
  const focus = shallowRef<Element | null>(null);
  /** The text of the current element, re-read when its data-help changes. */
  const text = ref<string | null>(null);
  /** Counts every change of the current element: the scroll restarts when the pointer leaves and comes back (Decision 9). */
  const serial = ref(0);
  let observer: MutationObserver | null = null;
  let observed: Element | null = null;

  const find = (target: EventTarget | null): Element | null =>
    target instanceof Element ? target.closest('[data-help]') : null;

  function current(): Element | null {
    return hover.value?.isConnected ? hover.value : focus.value?.isConnected ? focus.value : null;
  }

  function refresh(): void {
    const el = current();
    text.value = el?.getAttribute('data-help') || null; // an empty text shows the idle line
    if (el !== observed) {
      serial.value++;
      observer?.disconnect();
      observed = el;
      if (el) observer?.observe(el, { attributes: true, attributeFilter: ['data-help'] });
    }
  }

  // The pointer left the element for a gap and came back to it: the long text scrolls again (Decision 9)
  let leftElement = false;
  const over = (e: Event): void => {
    const next = find(e.target);
    if (!next) { leftElement = true; return; }
    if (leftElement && next === current()) serial.value++;
    leftElement = false;
    hover.value = next;
    refresh();
  };
  const leave = (): void => { hover.value = null; refresh(); };
  // Moving focus is newer than the mouse resting: the keyboard's element wins until the mouse enters another
  const focusIn = (e: Event): void => { focus.value = find(e.target); hover.value = null; refresh(); };
  // A microtask reads where focus really is: a focus() call from script fires focusout, then focusin
  const focusOut = (): void => { queueMicrotask(() => { focus.value = find(document.activeElement); refresh(); }); };

  onMounted(() => {
    observer = new MutationObserver(refresh);
    document.addEventListener('pointerover', over);
    document.documentElement.addEventListener('pointerleave', leave);
    document.addEventListener('focusin', focusIn);
    document.addEventListener('focusout', focusOut);
  });
  onBeforeUnmount(() => {
    observer?.disconnect();
    document.removeEventListener('pointerover', over);
    document.documentElement.removeEventListener('pointerleave', leave);
    document.removeEventListener('focusin', focusIn);
    document.removeEventListener('focusout', focusOut);
  });

  return { text, serial };
}
