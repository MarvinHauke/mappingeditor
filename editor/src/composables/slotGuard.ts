/**
 * Slots whose stored bytes could not be read: nothing is saved there, so the bytes stay until the user
 * loads something into the slot or resets it. Plain TypeScript.
 */
export type SlotName = 'A' | 'B';

export type SlotGuard = ReturnType<typeof slotGuard>;

export function slotGuard(onChange: () => void = () => {}) {
  const unreadable = new Set<SlotName>();
  return {
    markUnreadable: (slot: SlotName): void => { unreadable.add(slot); onChange(); },
    /** The user loaded or reset the slot: it may be saved again. */
    release: (slot: SlotName): void => { if (unreadable.delete(slot)) onChange(); },
    maySave: (slot: SlotName): boolean => !unreadable.has(slot),
  };
}

/** What a refused change says: an unreadable slot behaves as locked until reset or imported into. */
export const refusedText = (slot: SlotName): string =>
  `Slot ${slot === 'A' ? '1' : '2'} could not be read; reset or import to use it`;

/** The line for the toast and the Log. */
export const unreadableText = (slot: SlotName): string =>
  `Slot ${slot === 'A' ? '1' : '2'} could not be read; its data is kept, nothing is saved there`;
