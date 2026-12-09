/**
 * Action History Composable - Per-Slot Undo/Redo with IndexedDB Persistence
 */

import { ref, computed, toRaw, type Ref, type ComputedRef } from 'vue';
import type { CacheSlot } from './useMappingCache';
import { useWarningLog } from './useWarningLog';
import type { Command, CommandResult, CommandMetadata } from '../commands/Command';
import type { DeserializationContext } from '../commands/Command';
import { packHistory, unpackHistory, type StoredHistory } from './historyStore';

// Re-export DeserializationContext for external use
export type { DeserializationContext } from '../commands/Command';

/**
 * Undo/redo stacks for a single slot
 */
interface SlotHistory {
  undoStack: Command[];
  redoStack: Command[];
}

export interface UseActionHistoryOptions {
  maxStackSize?: number;
  activeSlot: Ref<CacheSlot>;
  isLockedA: Ref<boolean>;
  isLockedB: Ref<boolean>;
  /** The live mapping, comments and colours, read when a stored history is rebuilt (they are replaced on a restore). */
  context: () => DeserializationContext;
  onExecute?: (cmd: Command, slot: CacheSlot) => void;
  onUndo?: (cmd: Command, slot: CacheSlot) => void;
  onRedo?: (cmd: Command, slot: CacheSlot) => void;
}

export interface UseActionHistoryReturn {
  // State (reflects ACTIVE slot)
  canUndo: ComputedRef<boolean>;
  canRedo: ComputedRef<boolean>;
  undoDescription: ComputedRef<string | null>;
  redoDescription: ComputedRef<string | null>;
  history: ComputedRef<CommandMetadata[]>;
  redoHistory: ComputedRef<CommandMetadata[]>;

  // Operations (operate on ACTIVE slot)
  executeCommand: (cmd: Command) => CommandResult;
  pushCommand: (cmd: Command) => CommandResult;
  stepCommand: (runKey: string, build: () => Command | null) => CommandResult;
  endStepRun: () => void;
  undo: () => void;
  redo: () => void;

  // Persistence (plan: undo comes back after a reload). `key` is the stateKey of the slot's saved state.
  /** The active slot was just saved with state `key`: store its history with that marker. */
  persistHistory: (key: string) => void;
  /** A slot switch is leaving `slot`: keep its history as data, out of the live stacks. */
  parkHistory: (slot: CacheSlot) => void;
  /** `slot` is loaded (state `key`; null: nothing in it): its history comes back when it belongs to it. */
  activateHistory: (slot: CacheSlot, key: string | null) => Promise<void>;

  // Slot management
  clearSlotHistory: (slot: CacheSlot) => void;
  clearCurrentHistory: () => void;
  clearAllHistory: () => void;

  // Statistics (for UI)
  totalActions: ComputedRef<number>;
  currentPosition: ComputedRef<number>;
  activeSlot: ComputedRef<CacheSlot>;
}

// IndexedDB configuration
const DB_NAME = 'nerdseq-undo-history';
const STORE_NAME = 'history';
const DB_VERSION = 1;

/** One connection for the page's life: a save on page hide starts at once, without an open first. */
let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onerror = () => { dbPromise = null; reject(new Error('Failed to open undo history database')); };
      request.onsuccess = () => resolve(request.result);
      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
      };
    });
  }
  return dbPromise;
}

/** One request on the store, awaited. */
async function storeRequest<T>(mode: IDBTransactionMode, what: string, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDatabase();
  return new Promise<T>((resolve, reject) => {
    const request = run(db.transaction(STORE_NAME, mode).objectStore(STORE_NAME));
    request.onerror = () => reject(new Error(what));
    request.onsuccess = () => resolve(request.result);
  });
}

async function saveStored(slot: CacheSlot, stored: StoredHistory): Promise<void> {
  try {
    await storeRequest('readwrite', `Failed to save undo history for Slot ${slot}`, (s) => s.put(stored, `undo-history-${slot}`));
  } catch (error) {
    useWarningLog().addDebug('command', `${error instanceof Error ? error.message : String(error)}`);
  }
}

async function loadStored(slot: CacheSlot): Promise<unknown> {
  try {
    return await storeRequest('readonly', `Failed to load undo history for Slot ${slot}`, (s) => s.get(`undo-history-${slot}`));
  } catch (error) {
    useWarningLog().addDebug('command', `${error instanceof Error ? error.message : String(error)}`);
    return undefined;
  }
}

async function deleteStored(slot: CacheSlot): Promise<void> {
  try {
    await storeRequest('readwrite', `Failed to delete undo history for Slot ${slot}`, (s) => s.delete(`undo-history-${slot}`));
  } catch (error) {
    useWarningLog().addDebug('command', `${error instanceof Error ? error.message : String(error)}`);
  }
}

// Singleton instance
let instance: UseActionHistoryReturn | null = null;

/**
 * Action History composable with per-slot undo/redo support
 */
export function useActionHistory(
  options: UseActionHistoryOptions
): UseActionHistoryReturn {
  // Return existing instance if already created
  if (instance) {
    return instance;
  }

  const {
    maxStackSize = 50,
    activeSlot,
    isLockedA,
    isLockedB,
    context,
    onExecute,
    onUndo,
    onRedo
  } = options;

  // Per-slot history storage
  const slotHistories = ref<Record<CacheSlot, SlotHistory>>({
    A: { undoStack: [], redoStack: [] },
    B: { undoStack: [], redoStack: [] }
  });

  // The history of a slot that is not shown, as data (rebuilt against the live mapping when the slot
  // comes back), and the saved state each slot's history belongs to
  const parked: Partial<Record<CacheSlot, StoredHistory>> = {};
  const slotKeys: Record<CacheSlot, string | null> = { A: null, B: null };
  // A slot's history is stored only once it has been restored (or started), so the start-up window
  // cannot save an empty one over the stored one
  const ready: Record<CacheSlot, boolean> = { A: false, B: false };
  let edits = 0; // counts commands, so a restore that was waiting for the database yields to them

  function touched(slot: CacheSlot): void {
    edits++;
    ready[slot] = true;
  }

  // Helper: Get active slot's history
  const getActiveHistory = (): SlotHistory => {
    return slotHistories.value[activeSlot.value];
  };

  // Helper: Check if active slot is locked
  const isCurrentSlotLocked = computed(() => {
    return activeSlot.value === 'A' ? isLockedA.value : isLockedB.value;
  });

  // Computed state (reflects ACTIVE slot)
  const canUndo = computed(() => {
    if (isCurrentSlotLocked.value) return false;
    return getActiveHistory().undoStack.length > 0;
  });

  const canRedo = computed(() => {
    if (isCurrentSlotLocked.value) return false;
    return getActiveHistory().redoStack.length > 0;
  });

  const undoDescription = computed(() => {
    const history = getActiveHistory();
    if (history.undoStack.length === 0) return null;
    return history.undoStack[history.undoStack.length - 1].getDescription();
  });

  const redoDescription = computed(() => {
    const history = getActiveHistory();
    if (history.redoStack.length === 0) return null;
    return history.redoStack[history.redoStack.length - 1].getDescription();
  });

  const history = computed(() =>
    getActiveHistory().undoStack.map(cmd => cmd.getMetadata())
  );

  const redoHistory = computed(() =>
    getActiveHistory().redoStack.map(cmd => cmd.getMetadata())
  );

  const totalActions = computed(() => getActiveHistory().undoStack.length);
  const currentPosition = computed(() => getActiveHistory().undoStack.length);

  // The run of steps under way: its key and the entry it keeps in the undo stack (plan 0004 step 6)
  let stepRun: { key: string; slot: CacheSlot; command: Command } | null = null;

  /** The next step starts an undo entry of its own. */
  function endStepRun(): void {
    stepRun = null;
  }

  /**
   * A step of a run (same `runKey`, nothing in between) replaces the run's undo entry: the entry is
   * undone first, so `build` makes a command from the state before the run. null: the run is back
   * where it started and leaves no entry. Only a run's first entry is announced (onExecute).
   */
  function stepCommand(runKey: string, build: () => Command | null): CommandResult {
    if (isCurrentSlotLocked.value) {
      return { success: false, error: `Slot ${activeSlot.value} is locked` };
    }
    const history = getActiveHistory();
    const top = history.undoStack[history.undoStack.length - 1];
    const goesOn = stepRun !== null && stepRun.key === runKey && stepRun.slot === activeSlot.value
      && top !== undefined && toRaw(top) === stepRun.command && history.redoStack.length === 0;

    if (!goesOn) {
      const command = build();
      if (!command) return { success: true };
      const result = executeCommand(command);
      if (result.success) stepRun = { key: runKey, slot: activeSlot.value, command };
      return result;
    }

    touched(activeSlot.value);
    history.undoStack.pop()!.undo();
    const command = build();
    if (command) {
      command.execute();
      history.undoStack.push(command);
      stepRun!.command = command;
    } else {
      stepRun = null;
    }
    return { success: true };
  }

  /**
   * Execute command on ACTIVE slot
   */
  function executeCommand(cmd: Command): CommandResult {
    if (isCurrentSlotLocked.value) {
      return {
        success: false,
        error: `Slot ${activeSlot.value} is locked`
      };
    }

    stepRun = null;
    try {
      cmd.execute();
      touched(activeSlot.value);

      const history = getActiveHistory();

      // Add to undo stack
      history.undoStack.push(cmd);

      // Clear redo stack (branching timeline)
      history.redoStack = [];

      // Enforce max stack size
      if (history.undoStack.length > maxStackSize) {
        history.undoStack.shift();
      }

      // Callback
      if (onExecute) {
        onExecute(cmd, activeSlot.value);
      }

      return { success: true };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      useWarningLog().addError('command', `Command failed: ${errorMsg}`);
      return {
        success: false,
        error: errorMsg
      };
    }
  }

  /**
   * Push a pre-executed command to the undo stack without calling execute().
   * Used for debounced/coalesced operations (e.g. fader drags) where the mutation
   * was applied incrementally and we just want to record the before→after delta.
   */
  function pushCommand(cmd: Command): CommandResult {
    if (isCurrentSlotLocked.value) {
      return {
        success: false,
        error: `Slot ${activeSlot.value} is locked`
      };
    }

    const history = getActiveHistory();

    touched(activeSlot.value);
    history.undoStack.push(cmd);
    history.redoStack = [];

    if (history.undoStack.length > maxStackSize) {
      history.undoStack.shift();
    }


    if (onExecute) {
      onExecute(cmd, activeSlot.value);
    }

    return { success: true };
  }

  /**
   * Undo last command on ACTIVE slot
   */
  function undo(): void {
    if (!canUndo.value) return;
    if (isCurrentSlotLocked.value) {
      useWarningLog().addDebug('command', `Cannot undo: Slot ${activeSlot.value} is locked`);
      return;
    }

    stepRun = null;
    const history = getActiveHistory();
    const cmd = history.undoStack.pop()!;

    try {
      cmd.undo();
      history.redoStack.push(cmd);

      if (onUndo) {
        onUndo(cmd, activeSlot.value);
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      useWarningLog().addError('command', `Undo failed: ${errorMsg}`);
      // Re-add to undo stack on failure
      history.undoStack.push(cmd);
    }
  }

  /**
   * Redo last undone command on ACTIVE slot
   */
  function redo(): void {
    if (!canRedo.value) return;
    if (isCurrentSlotLocked.value) {
      useWarningLog().addDebug('command', `Cannot redo: Slot ${activeSlot.value} is locked`);
      return;
    }

    stepRun = null;
    const history = getActiveHistory();
    const cmd = history.redoStack.pop()!;

    try {
      cmd.execute();
      history.undoStack.push(cmd);

      if (onRedo) {
        onRedo(cmd, activeSlot.value);
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      useWarningLog().addError('command', `Redo failed: ${errorMsg}`);
      // Re-add to redo stack on failure
      history.redoStack.push(cmd);
    }
  }

  /**
   * Clear history for a specific slot (also what is stored for it)
   */
  function clearSlotHistory(slot: CacheSlot): void {
    slotHistories.value[slot] = { undoStack: [], redoStack: [] };
    delete parked[slot];
    slotKeys[slot] = null;
    ready[slot] = true;
    void deleteStored(slot);
  }

  // Called after each slot save, so the stored history's key is the saved state's. An undo or redo that
  // leaves the saved bytes and Annotations as they were saves nothing: after a reload the stacks are
  // one no-op step behind with a matching key. Harmless; do not "fix" the key.
  function persistHistory(key: string): void {
    const slot = activeSlot.value;
    slotKeys[slot] = key;
    if (!ready[slot]) return;
    const { undoStack, redoStack } = slotHistories.value[slot];
    void saveStored(slot, packHistory(slot, key, undoStack, redoStack));
  }

  function parkHistory(slot: CacheSlot): void {
    stepRun = null;
    if (ready[slot]) {
      const { undoStack, redoStack } = slotHistories.value[slot];
      parked[slot] = packHistory(slot, slotKeys[slot] ?? '', undoStack, redoStack);
    }
    slotHistories.value[slot] = { undoStack: [], redoStack: [] };
    ready[slot] = false;
  }

  const slotName = (slot: CacheSlot): string => (slot === 'A' ? '1' : '2');

  async function activateHistory(slot: CacheSlot, key: string | null): Promise<void> {
    const editsBefore = edits;
    let stored: unknown = parked[slot];
    delete parked[slot];
    if (stored === undefined) stored = await loadStored(slot);
    // The slot was switched away while the database answered: the live mapping is another one now,
    // so nothing is rebuilt; the loaded history waits for the slot's next activation
    if (activeSlot.value !== slot) {
      if (stored !== undefined && stored !== null) parked[slot] = stored as StoredHistory;
      return;
    }
    // A command came in while the database answered: the history starts with it, the stored one is not mixed in
    if (edits !== editsBefore) return;
    ready[slot] = true;
    slotKeys[slot] = key;
    if (stored === undefined || stored === null) return;
    if (key === null) {
      void deleteStored(slot);
      return;
    }
    const { addDebug } = useWarningLog();
    const result = unpackHistory(stored, key, context());
    if (result.kind === 'none') return;
    if (result.kind === 'dropped') {
      addDebug('command', `Undo history of slot ${slotName(slot)} did not match; started fresh`);
      void deleteStored(slot);
      return;
    }
    slotHistories.value[slot] = { undoStack: result.undoStack, redoStack: result.redoStack };
    if (result.lost > 0) {
      addDebug('command', `Undo history of slot ${slotName(slot)}: ${result.lost} older step${result.lost === 1 ? '' : 's'} could not be restored`);
    }
  }

  /**
   * Clear history for current active slot
   */
  function clearCurrentHistory(): void {
    clearSlotHistory(activeSlot.value);
  }

  /**
   * Clear history for ALL slots
   */
  function clearAllHistory(): void {
    clearSlotHistory('A');
    clearSlotHistory('B');
  }

  // Create instance
  instance = {
    canUndo,
    canRedo,
    undoDescription,
    redoDescription,
    history,
    redoHistory,
    totalActions,
    currentPosition,
    executeCommand,
    pushCommand,
    stepCommand,
    endStepRun,
    undo,
    redo,
    persistHistory,
    parkHistory,
    activateHistory,
    clearSlotHistory,
    clearCurrentHistory,
    clearAllHistory,
    activeSlot: computed(() => activeSlot.value)
  };

  return instance!;
}

/**
 * Get the current singleton instance without requiring options (read-only access)
 */
export function getActionHistory(): UseActionHistoryReturn | null {
  return instance;
}

/**
 * Reset singleton (for testing)
 */
export function resetActionHistory(): void {
  instance = null;
}
