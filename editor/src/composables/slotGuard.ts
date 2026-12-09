/**
 * Slots whose stored bytes could not be read: nothing is saved there, so the bytes stay until the user
 * loads something into the slot or resets it. Plain TypeScript.
 */
export type SlotName = 'A' | 'B';

export function slotGuard() {
  const unreadable = new Set<SlotName>();
  return {
    markUnreadable: (slot: SlotName): void => { unreadable.add(slot); },
    /** The user loaded or reset the slot: it may be saved again. */
    release: (slot: SlotName): void => { unreadable.delete(slot); },
    maySave: (slot: SlotName): boolean => !unreadable.has(slot),
  };
}

/** The line for the toast and the Log. */
export const unreadableText = (slot: SlotName): string =>
  `Slot ${slot === 'A' ? '1' : '2'} could not be read; its data is kept, nothing is saved there`;
