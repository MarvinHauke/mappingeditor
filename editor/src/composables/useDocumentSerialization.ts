import { nextTick, type Ref, type ComputedRef } from 'vue';
import { DataModel, EMPTY_KEY, readMap, writeMap, type MappingDocument, type MappingType } from '@/core';
import type { CachedMapping, CacheSlot } from './useMappingCache';
import { useWarningLog } from './useWarningLog';

export interface UseDocumentSerializationOptions {
  /** The active mapping; typed loosely for the same reason as in useRowEditing (UnwrapRef). */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mappingDocument: Ref<any>;
  /** Returns the correctly-typed MappingDocument (bypasses Vue UnwrapRef). */
  doc: () => MappingDocument;
  currentlySelectedSourceTypes: Ref<MappingType[]>;
  currentlySelectedDestinationTypes: Ref<MappingType[]>;
  rowColors: Ref<Map<number, string>>;
  rowComments: Ref<Record<number, string>>;
  globalComment: Ref<string>;
  clearRowSelection: () => void;
  analyzeDocument: () => void;
  reset: () => void;
  logInfo: (...args: any[]) => void;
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
    currentlySelectedSourceTypes,
    currentlySelectedDestinationTypes,
    rowColors,
    rowComments,
    globalComment,
    clearRowSelection,
    analyzeDocument,
    reset,
    logInfo,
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

  // Save current document to cache (debounced)
  let saveTimeout: ReturnType<typeof setTimeout> | null = null;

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
      if (isNew || force) showToast(message, 'error', 6000);
      return false;
    }
    lastSaveError = null;
    saveToActiveSlot(data);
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

    // The type lists the table's pickers show, as init() sets them after a file load;
    // emptied first so a row that is empty here keeps nothing from the previous mapping
    // (in place: undo commands of either slot hold these arrays)
    currentlySelectedSourceTypes.value.length = 0;
    currentlySelectedDestinationTypes.value.length = 0;
    document.rows.forEach((row) => {
      if (row.source.type.key !== EMPTY_KEY) {
        const st = DataModel.sourceTypes.find((t) => t.key === row.source.type.key);
        if (st) currentlySelectedSourceTypes.value[row.index] = st as MappingType;
      }
      if (row.destination.type.key !== EMPTY_KEY) {
        const dt = DataModel.destinationTypes.find((t) => t.key === row.destination.type.key);
        if (dt) currentlySelectedDestinationTypes.value[row.index] = dt as MappingType;
      }
    });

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
    if (isCurrentLocked.value) return;

    if (saveTimeout) {
      clearTimeout(saveTimeout);
    }

    saveTimeout = setTimeout(saveCurrent, 1000);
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
    if (saveTimeout) {
      clearTimeout(saveTimeout);
      saveTimeout = null;
    }

    // Save current to active slot first (if not locked).
    // Skip if no real document has been loaded yet and the slot already has data —
    // this prevents overwriting good cached data with the empty initial document
    // during the startup race window before auto-restore completes.
    // A failed save stops the switch, so the mapping is not lost; the toast names the field.
    if (!isCurrentLocked.value && (documentHasData || !loadFromSlot(activeSlot.value))) {
      if (!saveCurrent(true)) return;
    }

    // Switch slot
    if (slot === 'A') {
      switchToA();
    } else {
      switchToB();
    }

    // Load from new slot
    const cached = loadFromSlot(slot);
    if (cached && deserializeToDocument(cached)) {
      logInfo('system', `Loaded mapping from slot ${slot === 'A' ? '1' : '2'}`);
    } else {
      // No data in slot, reset to empty
      reset();
      logInfo('system', `Slot ${slot === 'A' ? '1' : '2'} is empty`);
    }
  }

  return {
    deserializeToDocument,
    scheduleCacheSave,
    handleSlotSwitch
  };
}
