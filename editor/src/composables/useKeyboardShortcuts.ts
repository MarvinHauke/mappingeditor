import { onMounted, onUnmounted, type Ref } from 'vue';
import { keyHelpOpen } from './keyHelp';
import { openManual, showHelpResult } from './useHelpLine';
import { createKeyMatcher, isMarkAction, isPickAction, isStepAction, type KeyAction, type MoveAction, type StepAction } from './keyTable';

/** What the keys need of the mapping table. */
export interface TableKeys {
  /** Moves the cursor; false when it can't (Tab at the table's end). */
  move: (action: MoveAction) => boolean;
  /** Opens the field under the cursor (Enter). */
  open: (event: KeyboardEvent) => void;
  /** Clears the field under the cursor and those after it (Shift+Backspace). */
  clear: () => void;
  /** Switches a MIDI CC source under the cursor between level and event. */
  switchMode: () => void;
  /** Turns the value under the cursor. */
  step: (action: StepAction) => void;
  /** XOR's manual for the field under the cursor, or for an open picker's highlighted entry. */
  manualUrl: () => string | null;
  /** A mark is on the table. */
  isMarking: () => boolean;
  /** An editing popup is open: it owns the keys. */
  isEditing: () => boolean;
  /** What the key does with a mark (start, copy, paste, empty); false when it is not about one. */
  markKey: (action: KeyAction) => boolean;
  /** Closes the popup and returns to the cursor (Esc with the focus outside the popup). */
  close: (refocus: boolean) => void;
}

export interface UseKeyboardShortcutsOptions {
  // State refs
  vimKeys: Ref<boolean>;
  table: () => TableKeys | null;
  /** Moves to the next or previous area (left column, table, right column); false when there is none. */
  moveArea: (direction: 1 | -1) => boolean;
  /** Esc in a side column: back to the table's cursor. */
  focusTable: () => void;
  /** An item or group step in a side column; false when the key is not about one. */
  sideMove: (action: MoveAction, target: HTMLElement) => boolean;
  /** The focus last was in a side column and rests on the page (a text box was left with Esc). */
  restsAfterSide: () => boolean;
  /** A dialog is open over the table. */
  isModalOpen: () => boolean;
  /** The Import panel is open: the table only previews, its editing keys are held; the side and area moves stay. */
  previewing?: () => boolean;

  // Actions
  handleSlotSwitch: (slot: 'A' | 'B') => void;
  undo: () => void;
  redo: () => void;
}

const SIDE_MOVES: KeyAction[] = ['cursorUp', 'cursorDown', 'cursorLeft', 'cursorRight', 'nextGroup', 'prevGroup'];

/** The one keydown listener: keys are looked up in the key table and dispatched here. */
export function useKeyboardShortcuts(options: UseKeyboardShortcutsOptions) {
  const match = createKeyMatcher();

  /** Moves also work from inside the table, from the Learn buttons and after ticking a setting. */
  const movesFrom = (target: HTMLElement): boolean =>
    onTableOrPage(target) || target.closest('.mt-table') !== null || target.matches('input[type="checkbox"]');

  /** Enter and Tab belong to the focused control, unless the focus is on the table or nowhere. */
  const onTableOrPage = (target: HTMLElement): boolean =>
    target === document.body || target === document.documentElement || target.hasAttribute('data-stop');

  function textSelected(): boolean {
    const selection = window.getSelection();
    if (!selection?.toString()) return false;
    return !selection.anchorNode?.parentElement?.closest('.mt-table');
  }

  /** Runs an action; true when it took the key. */
  function dispatch(action: KeyAction, event: KeyboardEvent): boolean {
    const table = options.table();
    const target = event.target as HTMLElement;
    // The manual opens over anything and changes nothing; straight from the key (no await before it)
    if (action === 'manual') {
      if (event.repeat) return true;
      // A focused field's own link (the Selection panel's lines too), else the table cursor's
      const own = target.closest('.rh-field, [data-manual]');
      const url = own ? own.getAttribute('data-manual') : table?.manualUrl();
      if (url) openManual(url);
      else showHelpResult('No manual entry for this');
      return true;
    }
    // With a popup open only Esc, undo and redo are taken. Undo and redo close it first: it may
    // stand on a field the change takes away
    if (table?.isEditing()) {
      if (action === 'undo' || action === 'redo') table.close(true);
      else if (action !== 'endMark') return false;
      else {
        table.close(true);
        return true;
      }
    }

    // A dialog over the table keeps rows, slots and cursor as they are; undo and redo stay global
    if (options.isModalOpen() && action !== 'undo' && action !== 'redo') return false;

    // In a side column the arrows and Tab move items and groups (Decision 58)
    if (SIDE_MOVES.includes(action) && options.sideMove(action as MoveAction, target)) return true;

    // An open Import panel holds the table's own keys
    if (options.previewing?.() && !['undo', 'redo', 'keyHelp', 'nextArea', 'prevArea'].includes(action)) return false;

    // Mark mode first: it takes keys that otherwise edit, step or act on the row selection.
    // A held mark key does its work once
    if (event.repeat && isMarkAction(action)) return true;
    // A focused control keeps its Enter. The keys on a mark also work after a click in a panel
    const reaches = movesFrom(target) || ['copyRows', 'cutRows', 'pasteRows', 'clearRows', 'endMark', 'markCopy', 'markEmpty'].includes(action);
    // Text selected outside the table keeps its Ctrl/⌘+C and X (plan 0005 Decision 27)
    if ((action === 'copyRows' || action === 'cutRows') && textSelected()) return false;
    if (table && reaches && (action !== 'open' || onTableOrPage(target)) && table.markKey(action)) return true;

    switch (action) {
      case 'keyHelp': keyHelpOpen.value = true; return true;
      case 'slotA': options.handleSlotSwitch('A'); return true;
      case 'slotB': options.handleSlotSwitch('B'); return true;
      case 'undo': options.undo(); return true;
      case 'redo': options.redo(); return true;
      case 'nextArea': case 'prevArea': {
        if (!options.moveArea(action === 'nextArea' ? 1 : -1)) showHelpResult(action === 'nextArea' ? 'No area to the right' : 'No area to the left');
        return true;
      }
      // Not taken by the table (no table, or nothing to act on): the browser keeps these
      case 'copyRows': case 'cutRows': case 'pasteRows': case 'clearRows': return false;
      case 'endMark': {
        // From a side column, with nothing open (a popup or a box took the Esc before): back to the table
        if (target.closest('[data-area="left"], [data-area="right"], .as-strip') || (target === document.body && options.restsAfterSide())) {
          options.focusTable();
          return true;
        }
        return false;
      }
      default: break;
    }

    // The picker's keys are matched by the picker itself, a mark's keys above
    if (!table || isPickAction(action) || isMarkAction(action)) return false;
    if (action === 'open' || action === 'clearField') {
      if (!onTableOrPage(target) || event.repeat) return false;
      if (action === 'open') table.open(event);
      else table.clear();
      return true;
    }
    if (action === 'ccMode') {
      if (!movesFrom(target) || event.repeat) return false;
      table.switchMode();
      return true;
    }
    // A focused panel or toolbar keeps its keys (PageDown scrolls a monitor)
    if (isStepAction(action)) {
      if (!movesFrom(target)) return false;
      table.step(action);
      return true;
    }
    if (action === 'nextGroup' || action === 'prevGroup') {
      if (!onTableOrPage(target)) return false;
      // Nothing wraps: Tab at the end stays in the table and says so
      if (!table.move(action)) showHelpResult(action === 'nextGroup' ? 'Last group of the row · Ctrl/⌘+→ or F6 for the right column' : 'First group of the row · Ctrl/⌘+← or Shift+F6 for the left column (then Shift+Tab reaches the header)');
      return true;
    }
    return movesFrom(target) && table.move(action);
  }

  function handleKeyDown(event: KeyboardEvent): void {
    // Don't handle shortcuts if user is typing in an input
    const target = event.target as HTMLElement;
    // A checkbox takes no typing: the table's keys keep working after ticking a setting
    const typing = target.tagName === 'TEXTAREA' || target.tagName === 'SELECT'
      || (target instanceof HTMLInputElement && target.type !== 'checkbox');
    // An empty picker filter and a list have nothing of their own to undo: Ctrl/⌘ keys go on, so
    // undo and redo work while a walk has the next field open
    const passes = (event.ctrlKey || event.metaKey) && (target.tagName === 'SELECT' || target.hasAttribute('data-table-undo'));
    // F1 types nothing, so it works from a text box too
    if (typing && !passes && event.key !== 'F1') return;
    if (event.defaultPrevented) return;

    const binding = match(event, options.vimKeys.value, 'table', options.table()?.isMarking());
    if (!binding) return;
    if (binding === 'pending') return;
    if (typing && !['undo', 'redo', 'manual'].includes(binding.action)) return;
    if (dispatch(binding.action, event)) event.preventDefault();
  }

  onMounted(() => {
    document.addEventListener('keydown', handleKeyDown);
  });

  onUnmounted(() => {
    document.removeEventListener('keydown', handleKeyDown);
  });
}
