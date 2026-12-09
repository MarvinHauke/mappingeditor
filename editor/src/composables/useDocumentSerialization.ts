import { nextTick, onMounted, onUnmounted, watch, type Ref, type ComputedRef } from 'vue';
import { readMap, writeMap, type MappingDocument } from '@/core';
import { waitForCacheReady, type CachedMapping, type CacheSlot } from './useMappingCache';
import { useWarningLog } from './useWarningLog';
import { showHelpError } from './useHelpLine';
import { pendingSave } from './pendingSave';
import { unreadableText, type SlotGuard } from './slotGuard';
import { stateKey } from './historyStore';

export interface UseDocumentSerializationOptions {
  /** The active mapping; typed loosely for the same reason as in useRowEditing (UnwrapRef). */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mappingDocument: Ref<any>;
  /** Returns the correctly-typed MappingDocument (bypasses Vue UnwrapRef). */
  doc: () => MappingDocument;
  rowColors: Ref<Map<number, string>>;
  rowComments: Ref<Record<number, string>>;
  globalComment: Ref<string>;
  clearRowSelection: () => void;
  analyzeDocument: () => void;
  /** Shows an empty mapping; `force` also when the slot is locked (nothing is saved there then). */
  reset: (force?: boolean) => void;
  /** Slots whose bytes could not be read (made by the caller, which also reads it). */
  guard: SlotGuard;
  /** The undo history follows the slot: stored with each save, parked on a switch, brought back with the slot. */
  history: {
    persistHistory: (key: string) => void;
    parkHistory: (slot: CacheSlot) => void;
    activateHistory: (slot: CacheSlot, key: string | null) => Promise<void>;
  };
  logDebug: (...args: any[]) => void;
  showToast: (message: string, type?: 'success' | 'info' | 'warning' | 'error', duration?: number) => void;
  // From useMappingCache
  activeSlot: Ref<CacheSlot>;
  isCurrentLocked: ComputedRef<boolean>;
  saveToActiveSlot: (data: CachedMapping) => void;
  switchToA: () => void;
  switchToB: () => void;
  toggleLockA: () => void;
  toggleLockB: () => void;
  loadFromSlot: (slot: CacheSlot) => CachedMapping | null;
}

/**
 * Slots A/B (plan 0001, Decision 15): a slot holds the .MAP bytes of the mapping plus its
 * Annotations, and is restored through the core's `readMap`, so a slot switch or a reload gives
 * back the same bytes the device would get.
 */
export function useDocumentSerialization(options: UseDocumentSerializationOptions) {
  const {
    mappingDocument,
    doc,
    rowColors,
    rowComments,
    globalComment,
    clearRowSelection,
    analyzeDocument,
    reset,
    guard,
    history,
    logDebug,
    showToast,
    activeSlot,
    isCurrentLocked,
    saveToActiveSlot,
    switchToA,
    switchToB,
    toggleLockA,
    toggleLockB,
    loadFromSlot
  } = options;

  const { addDebug, addError } = useWarningLog();

  // The last save failure reported, so the 1 s autosave reports each distinct one only once
  let lastSaveError: string | null = null;

  // Suppresses spurious scheduleCacheSave calls triggered by reactive watches
  // during a restore (slot switch or initial load)
  let isRestoring = false;

  // Set to true once a real document has been loaded. Guards against overwriting
  // cached slot data with the empty initial document during the startup race window
  // (i.e. if the user clicks a slot button before auto-restore completes).
  let documentHasData = false;

  // Slots whose stored bytes could not be read keep them: nothing is saved there
  const noteUnreadable = (slot: CacheSlot): void => {
    guard.markUnreadable(slot);
    showToast(unreadableText(slot), 'error', 8000);
  };

  // Save current document to cache (debounced)
  const autoSave = pendingSave(() => { saveCurrent(); }, 1000);

  /** The current mapping in the slot form. Throws when writeMap refuses a value (naming it). */
  function serializeDocument(): CachedMapping {
    return {
      mapBytes: writeMap(doc()),
      annotations: {
        rowComments: { ...rowComments.value },
        rowColors: Object.fromEntries(rowColors.value),
        globalComment: globalComment.value
      },
      timestamp: Date.now()
    };
  }

  /**
   * Saves the mapping to the active slot. On failure the error goes to the log and a toast, once
   * per distinct message, and false comes back. `force` (a slot switch the user clicked) always
   * shows the toast, so the click never looks dead; the log line still comes once.
   */
  function saveCurrent(force = false): boolean {
    if (!guard.maySave(activeSlot.value)) return true;
    let data: CachedMapping;
    try {
      data = serializeDocument();
    } catch (error) {
      const message = `Slot ${activeSlot.value === 'A' ? '1' : '2'} not saved: ${error instanceof Error ? error.message : String(error)}`;
      const isNew = message !== lastSaveError;
      if (isNew) {
        lastSaveError = message;
        addError('system', message);
      }
      if (isNew || force) { showToast(message, 'error', 6000); showHelpError(message); }
      return false;
    }
    lastSaveError = null;
    saveToActiveSlot(data);
    history.persistHistory(stateKey(data));
    return true;
  }

  /**
   * Restores a slot. Returns false when its bytes cannot be read; the mapping is then left as it
   * was. What readMap reports (warnings and notes) goes to the debug log only.
   */
  function deserializeToDocument(cached: CachedMapping): boolean {
    let document: MappingDocument;
    try {
      const result = readMap(cached.mapBytes);
      document = result.document;
      [...result.warnings, ...result.notes].forEach((w) => addDebug('system', `Slot restore: ${w}`));
    } catch (error) {
      addDebug('system', `Slot not restored: ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }

    documentHasData = true;
    isRestoring = true;

    mappingDocument.value = document;


    // Annotations (colour Map reference kept for undo commands)
    const { annotations } = cached;
    rowColors.value.clear();
    for (const [k, v] of Object.entries(annotations.rowColors)) {
      rowColors.value.set(Number(k), v);
    }
    rowComments.value = { ...annotations.rowComments };
    globalComment.value = annotations.globalComment;

    clearRowSelection();
    analyzeDocument();

    // Reset flag after Vue processes the reactive updates
    nextTick(() => { isRestoring = false; });
    return true;
  }

  function scheduleCacheSave(): void {
    if (isRestoring) return;
    if (isCurrentLocked.value || !guard.maySave(activeSlot.value)) return;

    autoSave.schedule();
  }

  function handleSlotSwitch(slot: 'A' | 'B'): void {
    // If clicking on already active slot, toggle lock
    if (activeSlot.value === slot) {
      if (slot === 'A') {
        toggleLockA();
      } else {
        toggleLockB();
      }
      return;
    }

    // Cancel any pending debounced save (it would target the wrong slot)
    autoSave.cancel();

    // Save current to active slot first (if not locked).
    // Skip if no real document has been loaded yet and the slot already has data —
    // this prevents overwriting good cached data with the empty initial document
    // during the startup race window before auto-restore completes.
    // A failed save stops the switch, so the mapping is not lost; the toast names the field.
    if (!isCurrentLocked.value && guard.maySave(activeSlot.value) && (documentHasData || !loadFromSlot(activeSlot.value))) {
      if (!saveCurrent(true)) return;
    }

    // Its undo history leaves with it (rebuilt against the new mapping when the slot comes back)
    history.parkHistory(activeSlot.value);

    // Switch slot
    if (slot === 'A') {
      switchToA();
    } else {
      switchToB();
    }

    // Load from new slot
    const cached = loadFromSlot(slot);
    if (cached && deserializeToDocument(cached)) {
      logDebug('system', `Loaded mapping from slot ${slot === 'A' ? '1' : '2'}`);
      void history.activateHistory(slot, stateKey(cached));
    } else {
      // Nothing readable in the slot: an empty mapping, also when the slot is locked. Unreadable
      // bytes are kept: the slot is not saved until the user loads or resets it
      if (cached) noteUnreadable(slot);
      reset(true);
      logDebug('system', `Slot ${slot === 'A' ? '1' : '2'} is empty`);
    }
  }

  // Auto-save when the mapping, its colours or its comments change
  watch(() => mappingDocument.value, scheduleCacheSave, { deep: true });
  watch(rowColors, scheduleCacheSave, { deep: true });
  watch(rowComments, scheduleCacheSave, { deep: true });
  watch(globalComment, scheduleCacheSave);

  // Watch for slot switching (history automatically switches with activeSlot)
  watch(activeSlot, (newSlot, oldSlot) => {
    if (newSlot !== oldSlot) logDebug('system', `Switched to Slot ${newSlot === 'A' ? '1' : '2'} (undo history kept)`);
  });

  // A reload or a closed tab right after a change: save it now. The comment box is left first, so what
  // is typed in it is saved too
  const leaving = (): void => {
    (document.activeElement as HTMLElement | null)?.blur();
    // Not called directly: the comment just written schedules its save in Vue's next flush
    void nextTick(autoSave.flush);
  };

  onMounted(async () => {
    window.addEventListener('pagehide', leaving);
    // Auto-restore the active slot from the IndexedDB cache
    await waitForCacheReady();
    const cached = loadFromSlot(activeSlot.value);
    if (cached && deserializeToDocument(cached)) {
      logDebug('system', `Auto-restored Slot ${activeSlot.value === 'A' ? '1' : '2'} from cache`);
      void history.activateHistory(activeSlot.value, stateKey(cached));
    } else if (cached) {
      noteUnreadable(activeSlot.value);
    } else {
      void history.activateHistory(activeSlot.value, null); // nothing saved: no history to match
    }
  });
  onUnmounted(() => window.removeEventListener('pagehide', leaving));

  /** Saves the slot now, once the change just made has reached the watches (an import must survive a reload). */
  const saveNow = (): void => void nextTick(autoSave.flush);

  return {
    handleSlotSwitch,
    saveNow,
  };
}
