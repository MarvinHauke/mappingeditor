import { onMounted, onUnmounted, type Ref, type ComputedRef } from 'vue';
import type { PasteAutoAdvanceMode } from './usePanelState';
import { keyHelpOpen } from './keyHelp';
import { createKeyMatcher, isMarkAction, isPickAction, isStepAction, type KeyAction, type MoveAction, type StepAction } from './keyTable';

/** What the keys need of the mapping table. */
export interface TableKeys {
  /** Moves the cursor; false when it can't (Tab past the table's end). */
  move: (action: MoveAction) => boolean;
  /** Opens the field under the cursor (Enter). */
  open: (event: KeyboardEvent) => void;
  /** Clears the field under the cursor, or its row on the row number (Shift+Backspace). */
  clear: () => void;
  /** Switches a MIDI CC source under the cursor between level and event. */
  switchMode: () => void;
  /** Turns the value under the cursor. */
  step: (action: StepAction) => void;
  /** An editing popup is open: it owns the keys. */
  isEditing: () => boolean;
  /** What the key does with a mark (start, copy, paste, empty); false when it is not about one. */
  markKey: (action: KeyAction) => boolean;
  /** Closes the popup and returns to the cursor (Esc with the focus outside the popup). */
  close: (refocus: boolean) => void;
}

export interface UseKeyboardShortcutsOptions {
  // State refs
  selectedRowIndices: Ref<Set<number>>;
  sortedSelectedIndices: ComputedRef<number[]>;
  isCurrentLocked: ComputedRef<boolean>;
  pasteAutoAdvance: Ref<PasteAutoAdvanceMode>;
  hasCopiedRow: Ref<boolean>;
  hasCopiedRows: Ref<boolean>;
  vimKeys: Ref<boolean>;
  table: () => TableKeys | null;
  /** A dialog is open over the table. */
  isModalOpen: () => boolean;

  // Actions
  handleSlotSwitch: (slot: 'A' | 'B') => void;
  undo: () => void;
  redo: () => void;
  copyRow: (index: number) => void;
  copyRows: (indices: number[]) => void;
  cutRows: (indices: number[]) => void;
  pasteRow: (index: number) => void;
  pasteRows: (startIndex: number) => void;
  clearRow: (index: number) => void;
  clearRows: (indices: number[]) => void;
  clearRowSelection: () => void;
  advanceToNextRow: (currentRowIndex: number, keepCommentOpen?: boolean) => void;
}

/** The one keydown listener: keys are looked up in the key table and dispatched here. */
export function useKeyboardShortcuts(options: UseKeyboardShortcutsOptions) {
  const match = createKeyMatcher();

  /** Moves also work from inside the table (a Learn button) and after ticking a setting. */
  const movesFrom = (target: HTMLElement): boolean =>
    onTableOrPage(target) || target.closest('.mt-table') !== null || target.matches('input[type="checkbox"]');

  /** Enter and Tab belong to the focused control, unless the focus is on the table or nowhere. */
  const onTableOrPage = (target: HTMLElement): boolean =>
    target === document.body || target === document.documentElement || target.hasAttribute('data-stop');

  function pasteSelected(indices: number[]): void {
    if (options.hasCopiedRows.value && indices.length > 0) {
      options.pasteRows(indices[0]);
    } else if (options.hasCopiedRow.value && indices.length === 1) {
      options.pasteRow(indices[0]);
      // Auto-advance to next row after full row paste (if enabled)
      const mode = options.pasteAutoAdvance.value;
      if (mode === 'rows-only' || mode === 'all') options.advanceToNextRow(indices[0]);
    }
  }

  /** The actions on the selected rows; false without a selection, so the browser keeps the key. */
  function rowAction(action: KeyAction): boolean {
    if (options.selectedRowIndices.value.size === 0) return false;
    const indices = options.sortedSelectedIndices.value;
    switch (action) {
      case 'copyRows':
        if (indices.length > 1) options.copyRows(indices);
        else options.copyRow(indices[0]);
        break;
      case 'cutRows':
        if (indices.length > 1) options.cutRows(indices);
        break;
      case 'pasteRows':
        pasteSelected(indices);
        break;
      case 'clearRows':
        if (options.isCurrentLocked.value) break;
        if (indices.length > 1) options.clearRows(indices);
        else options.clearRow(indices[0]);
        break;
      case 'clearSelection':
        options.clearRowSelection();
        break;
      default:
        return false;
    }
    return true;
  }

  /** Runs an action; true when it took the key. */
  function dispatch(action: KeyAction, event: KeyboardEvent): boolean {
    const table = options.table();
    const target = event.target as HTMLElement;
    // With a popup open only Esc, undo and redo are taken. Undo and redo close it first: it may
    // stand on a field the change takes away
    if (table?.isEditing()) {
      if (action === 'undo' || action === 'redo') table.close(true);
      else if (action !== 'clearSelection') return false;
      else {
        table.close(true);
        return true;
      }
    }

    // A dialog over the table keeps rows, slots and cursor as they are; undo and redo stay global
    if (options.isModalOpen() && action !== 'undo' && action !== 'redo') return false;

    // Mark mode first: it takes keys that otherwise edit, step or act on the row selection.
    // A held mark key does its work once
    if (event.repeat && isMarkAction(action)) return true;
    // A focused control keeps its Enter
    if (table && movesFrom(target) && (action !== 'open' || onTableOrPage(target)) && table.markKey(action)) return true;

    switch (action) {
      case 'keyHelp': keyHelpOpen.value = true; return true;
      case 'slotA': options.handleSlotSwitch('A'); return true;
      case 'slotB': options.handleSlotSwitch('B'); return true;
      case 'undo': options.undo(); return true;
      case 'redo': options.redo(); return true;
      case 'copyRows': case 'cutRows': case 'pasteRows': case 'clearRows': case 'clearSelection':
        return rowAction(action);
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
    const allowed = action === 'nextStop' || action === 'prevStop' ? onTableOrPage(target) : movesFrom(target);
    return allowed && table.move(action);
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
    if (typing && !passes) return;
    if (event.defaultPrevented) return;

    const binding = match(event, options.vimKeys.value);
    if (!binding || binding === 'pending') return;
    if (typing && binding.action !== 'undo' && binding.action !== 'redo') return;
    if (dispatch(binding.action, event)) event.preventDefault();
  }

  onMounted(() => {
    document.addEventListener('keydown', handleKeyDown);
  });

  onUnmounted(() => {
    document.removeEventListener('keydown', handleKeyDown);
  });
}
