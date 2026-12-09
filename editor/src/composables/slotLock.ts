/** Why the active slot refuses changes: its lock, or unreadable bytes (plan 0005 Decision 34). */
import { ref } from 'vue';

export const lockedText = ref('Slot is locked');
/** The line in an open editor. */
export const readOnlyText = (): string => 'Read-only: ' + lockedText.value.charAt(0).toLowerCase() + lockedText.value.slice(1);
