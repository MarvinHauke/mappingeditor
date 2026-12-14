import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { lockedText } from './slotLock';

/**
 * A notice on the line: an error (a refused edit, a failed save; Decision 6) or a result (an undoable
 * action's description; Decision 11). It shows in place of the element's help and stays until the
 * pointer or the focus enters an element other than one of the elements it came from (`anchors`).
 */
const noticeState = shallowRef<{ message: string; anchors: (Element | null)[]; kind: 'error' | 'locked' | 'result' } | null>(null);
// One help line per page: the mounted useHelpLine() sets this
let currentElement: () => Element | null = () => null;

/** Puts an error on the help line; the toast, if any, stays as it is. */
export function showHelpError(message: string): void {
  noticeState.value = { message, anchors: [currentElement()], kind: 'error' };
}

/**
 * The slot's refusal (slotLock: "Slot is locked", or why it cannot be read): orange, not red (plan 0008
 * Decision 24). It stays while the pointer or focus is on the element that has the keys or the one under the pointer.
 */
export function showHelpLocked(): void {
  const focused = document.activeElement?.closest('[data-help]') ?? null;
  // Both: the keys' element (a comment box) and the hovered one (a click that focuses nothing, as in Safari)
  noticeState.value = { message: lockedText.value, anchors: [focused, currentElement()], kind: 'locked' };
}

/** Puts an action's result on the line: "Done: Clear row 0C · Ctrl/⌘+Z undoes". */
export function showHelpResult(message: string): void {
  noticeState.value = { message, anchors: [currentElement()], kind: 'result' };
}

/** XOR's manual in a new tab. Call it straight from the click or key: the manual's page only scrolls to the line then. */
export function openManual(url: string): void {
  window.open(url, '_blank', 'noopener');
}

/** Takes the notice off the line: the element it came from has something new to say (a picker's next entry). */
export function clearHelpNotice(): void {
  noticeState.value = null;
}

/** The element the pointer or the focus left or entered: a different one than the notice's clears it. */
function elementEntered(next: Element | null): void {
  const notice = noticeState.value;
  if (notice && next && !notice.anchors.includes(next)) noticeState.value = null;
}

/**
 * The help line's source (plan 0003, Decision 2): the `data-help` text of the element under the mouse,
 * else of the focused one. One delegated listener on the document; the Vue version of the UC4 Editor's help.
 * A place without help (a gap, the space beside the rows, outside the window) keeps the last text: only
 * entering an element with help, a focus change or a key that changes the focused element's text does,
 * and the help line itself never does. So the mouse leaves an item sideways, then goes down to the line.
 * An empty data-help counts as none (an ancestor's help shows).
 * `data-manual` beside `data-help` ends the line in a link to XOR's manual.
 * A `data-help-cell` element inside `data-help-quiet` counts as none (the table under an open editor).
 */
export function useHelpLine() {
  const hover = shallowRef<Element | null>(null);
  const focus = shallowRef<Element | null>(null);
  /** The text of the current element, re-read when its data-help changes. */
  const elementText = ref<string | null>(null);
  const elementUrl = ref<string | null>(null);
  /** The manual page the line links to; a notice has none. */
  const url = computed(() => (noticeState.value || !elementText.value ? null : elementUrl.value));
  /** The notice (error or result) first, else the element's text. */
  const text = computed(() => noticeState.value?.message ?? elementText.value);
  const isError = computed(() => noticeState.value?.kind === 'error');
  const isLocked = computed(() => noticeState.value?.kind === 'locked');
  /** Counts every change of the current element: the scroll restarts when the pointer leaves and comes back (Decision 9). */
  const serial = ref(0);
  let observer: MutationObserver | null = null;
  let observed: Element | null = null;

  const find = (target: EventTarget | null): Element | null => {
    const el = target instanceof Element ? target.closest('[data-help]:not([data-help=""])') : null;
    // Under an open picker or editor the table's cells are empty space (plan 0004 Decision 60)
    return el?.matches('[data-help-cell]') && el.closest('[data-help-quiet]') ? null : el;
  };

  function current(): Element | null {
    return hover.value?.isConnected ? hover.value : focus.value?.isConnected ? focus.value : null;
  }

  function refresh(): void {
    const el = current();
    elementText.value = el?.getAttribute('data-help') || null; // no element, or one whose text went empty: the idle line
    elementUrl.value = el?.getAttribute('data-manual') ?? null;
    if (el !== observed) {
      serial.value++;
      observer?.disconnect();
      observed = el;
      if (el) observer?.observe(el, { attributes: true, attributeFilter: ['data-help', 'data-manual'] });
    }
  }

  // A key can change what the focused element says while its focus stays (a picker's next entry, a step):
  // that is newer than the item the mouse was on
  let byKey = false;
  let keyObserver: MutationObserver | null = null;
  const keyed = (e: KeyboardEvent): void => { if (!['Shift', 'Control', 'Alt', 'Meta', 'AltGraph'].includes(e.key)) byKey = true; };
  const pressed = (): void => { byKey = false; };
  function setFocus(el: Element | null): void {
    focus.value = el;
    keyObserver?.disconnect();
    if (el) keyObserver?.observe(el, { attributes: true, attributeFilter: ['data-help'] });
  }

  // The pointer left the element for a gap and came back to it: the long text scrolls again (Decision 9)
  let leftElement = false;
  // Scrolling (the table's cursor) puts other elements under a resting pointer: the browser reports
  // them as entered at the same position, and the cursor's text must stay
  let pointerAt = '';
  const moved = (e: PointerEvent): void => {
    const at = e.clientX + ',' + e.clientY;
    if (at !== pointerAt) byKey = false;
    pointerAt = at;
  };
  const over = (e: PointerEvent): void => {
    if (pointerAt === e.clientX + ',' + e.clientY) return;
    // On the line itself the text stays: the mouse comes there to click it
    if (e.target instanceof Element && e.target.closest('[data-help-line]')) return;
    const next = find(e.target);
    if (!next) { leftElement = true; return; }
    elementEntered(next);
    if (leftElement && next === current()) serial.value++;
    leftElement = false;
    hover.value = next;
    refresh();
  };
  // Moving focus is newer than the mouse resting: the keyboard's element wins until the mouse enters another
  const focusIn = (e: Event): void => { elementEntered(find(e.target)); setFocus(find(e.target)); hover.value = null; refresh(); };
  // A microtask reads where focus really is: a focus() call from script fires focusout, then focusin
  const focusOut = (): void => { queueMicrotask(() => { setFocus(find(document.activeElement)); refresh(); }); };

  onMounted(() => {
    currentElement = current;
    observer = new MutationObserver(refresh);
    keyObserver = new MutationObserver(() => { if (byKey) { hover.value = null; refresh(); } });
    document.addEventListener('keydown', keyed, true);
    document.addEventListener('pointerdown', pressed, true);
    document.addEventListener('pointerover', over);
    document.addEventListener('pointermove', moved);
    document.addEventListener('focusin', focusIn);
    document.addEventListener('focusout', focusOut);
  });
  onBeforeUnmount(() => {
    currentElement = () => null;
    observer?.disconnect();
    keyObserver?.disconnect();
    document.removeEventListener('keydown', keyed, true);
    document.removeEventListener('pointerdown', pressed, true);
    document.removeEventListener('pointerover', over);
    document.removeEventListener('pointermove', moved);
    document.removeEventListener('focusin', focusIn);
    document.removeEventListener('focusout', focusOut);
  });

  return { text, url, serial, isError, isLocked };
}
