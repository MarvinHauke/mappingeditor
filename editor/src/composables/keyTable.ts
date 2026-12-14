/**
 * The editor's one key table (plan 0004 Decision 31): the handlers dispatch from it, and the `?` key
 * help reads it (composables/keyHelp.ts). Plain TypeScript, no Vue.
 *
 * Letters are read from the key value plus shiftKey; characters like `{` `$` are taken as typed,
 * whatever Shift or Option the keyboard layout needs for them (German Mac: `{` is Option+8).
 * Bindings marked `vim` work only with Settings → Vim keys on (Decision 47).
 */

/** Between the areas: left column, table, right column (plan 0004 Decision 58). */
export type AreaAction = 'nextArea' | 'prevArea';

export type MoveAction =
  | 'cursorUp' | 'cursorDown' | 'cursorLeft' | 'cursorRight' | 'nextGroup' | 'prevGroup'
  | 'pageUp' | 'pageDown' | 'firstRow' | 'lastRow' | 'firstField' | 'lastField';

/** What the keys do inside an open field picker. */
export type PickAction =
  | 'pickUp' | 'pickDown' | 'pickPageUp' | 'pickPageDown' | 'pickSet' | 'pickAbort' | 'pickClear' | 'pickBack' | 'pickMode'
  | 'pickFold' | 'pickColumn';

export const isPickAction = (action: KeyAction): action is PickAction => action.startsWith('pick');

/** Turning the value under the cursor, as the device's encoder does. */
export type StepAction =
  | 'stepUp' | 'stepDown' | 'stepLeft' | 'stepRight' | 'stepPlus' | 'stepMinus' | 'stepPlus16' | 'stepMinus16';

export const isStepAction = (action: KeyAction): action is StepAction => action.startsWith('step');

/** The mark's and block keys (plan 0012). */
const MARK_ACTIONS = ['mark', 'markCells', 'markRows', 'markCopy', 'markEmpty', 'blockPaste', 'blockInsert', 'blockDelete', 'rowCopy', 'rowEmpty'] as const;
export type MarkAction = (typeof MARK_ACTIONS)[number];
export const isMarkAction = (action: KeyAction): action is MarkAction => (MARK_ACTIONS as readonly string[]).includes(action);

export type KeyAction =
  | MoveAction | AreaAction
  | 'open' | 'clearField' | 'ccMode'
  | PickAction | StepAction | MarkAction
  | 'slotA' | 'slotB' | 'undo' | 'redo' | 'keyHelp' | 'manual'
  | 'copyRows' | 'cutRows' | 'pasteRows' | 'clearRows' | 'endMark';

export type KeyArea = 'moving' | 'editing' | 'stepping' | 'picker' | 'mark' | 'rows' | 'undo' | 'slots' | 'help';

/** Where a binding applies: the table and page, or inside an open field picker. */
export type KeyContext = 'table' | 'picker';

interface Chord {
  /** KeyboardEvent.key; letters in lower case. */
  key: string;
  shift?: true;
  /** Ctrl or ⌘. */
  mod?: true;
  /** KeyboardEvent.code, where the key's place counts (the number pad); Shift then counts too. */
  code?: string;
  /** The key pressed twice (`gg`). */
  twice?: true;
  /** The second key of a pair (`gx`): only right after this one. */
  after?: string;
  /** Not while marking, where the key acts at once (`d`, `y`). */
  outsideMark?: true;
}

export interface KeyBinding {
  action: KeyAction;
  area: KeyArea;
  /** The keys as the key help writes them. */
  chips: string[];
  what: string;
  chords: Chord[];
  vim?: true;
  /** Without it, the binding belongs to the table. */
  context?: 'picker';
}

export const KEY_TABLE: readonly KeyBinding[] = [
  { action: 'cursorUp', area: 'moving', chips: ['↑'], what: 'Row up · in a side column: item up', chords: [{ key: 'ArrowUp' }] },
  { action: 'cursorDown', area: 'moving', chips: ['↓'], what: 'Row down · in a side column: item down', chords: [{ key: 'ArrowDown' }] },
  { action: 'cursorLeft', area: 'moving', chips: ['←'], what: 'Field left · in a side column: item left', chords: [{ key: 'ArrowLeft' }] },
  { action: 'cursorRight', area: 'moving', chips: ['→'], what: 'Field right · in a side column: item right', chords: [{ key: 'ArrowRight' }] },
  { action: 'nextGroup', area: 'moving', chips: ['Tab'], what: 'Next group: the other half of the row; in a side column the next section; stops at the end', chords: [{ key: 'Tab' }] },
  { action: 'prevGroup', area: 'moving', chips: ['Shift+Tab'], what: 'Previous group; stops at the source half or the column\'s first group', chords: [{ key: 'Tab', shift: true }] },
  { action: 'nextArea', area: 'moving', chips: ['Ctrl/⌘+→', 'F6'], what: 'Next area: left column, table, right column (a folded column opens as a drawer)', chords: [{ key: 'ArrowRight', mod: true }, { key: 'F6' }] },
  { action: 'prevArea', area: 'moving', chips: ['Ctrl/⌘+←', 'Shift+F6'], what: 'Previous area (a folded column opens as a drawer)', chords: [{ key: 'ArrowLeft', mod: true }, { key: 'F6', shift: true }] },
  { action: 'nextArea', area: 'moving', chips: ['Ctrl+l'], what: 'As Ctrl/⌘+→', chords: [{ key: 'l', mod: true }], vim: true },
  { action: 'prevArea', area: 'moving', chips: ['Ctrl+h'], what: 'As Ctrl/⌘+←', chords: [{ key: 'h', mod: true }], vim: true },
  { action: 'pageUp', area: 'moving', chips: ['PageUp'], what: '16 rows up', chords: [{ key: 'PageUp' }] },
  { action: 'pageDown', area: 'moving', chips: ['PageDown'], what: '16 rows down', chords: [{ key: 'PageDown' }] },
  { action: 'cursorLeft', area: 'moving', chips: ['h'], what: 'Field left · in a side column: item left', chords: [{ key: 'h' }], vim: true },
  { action: 'cursorDown', area: 'moving', chips: ['j'], what: 'Row down · in a side column: item down', chords: [{ key: 'j' }], vim: true },
  { action: 'cursorUp', area: 'moving', chips: ['k'], what: 'Row up · in a side column: item up', chords: [{ key: 'k' }], vim: true },
  { action: 'cursorRight', area: 'moving', chips: ['l'], what: 'Field right · in a side column: item right', chords: [{ key: 'l' }], vim: true },
  { action: 'firstRow', area: 'moving', chips: ['gg'], what: 'First row', chords: [{ key: 'g', twice: true }], vim: true },
  { action: 'lastRow', area: 'moving', chips: ['G'], what: 'Last row', chords: [{ key: 'g', shift: true }], vim: true },
  { action: 'firstField', area: 'moving', chips: ['0'], what: 'First field', chords: [{ key: '0' }], vim: true },
  { action: 'lastField', area: 'moving', chips: ['$'], what: 'Last field', chords: [{ key: '$' }], vim: true },
  { action: 'pageUp', area: 'moving', chips: ['{'], what: '16 rows up', chords: [{ key: '{' }], vim: true },
  { action: 'pageDown', area: 'moving', chips: ['}'], what: '16 rows down', chords: [{ key: '}' }], vim: true },

  { action: 'open', area: 'editing', chips: ['Enter'], what: 'Edit the field', chords: [{ key: 'Enter' }] },
  { action: 'clearField', area: 'editing', chips: ['Shift+Backspace', 'Shift+Delete'], what: 'Clear the field and those after it', chords: [{ key: 'Backspace', shift: true }, { key: 'Delete', shift: true }] },

  { action: 'ccMode', area: 'editing', chips: ['Ctrl/⌘+Shift+↑', 'Ctrl/⌘+Shift+↓'], what: 'MIDI CC source: switch between level and event', chords: [{ key: 'ArrowUp', shift: true, mod: true }, { key: 'ArrowDown', shift: true, mod: true }] },

  { action: 'stepUp', area: 'stepping', chips: ['Shift+↑'], what: 'Value up by 16 (two values: the first by 1)', chords: [{ key: 'ArrowUp', shift: true }] },
  { action: 'stepDown', area: 'stepping', chips: ['Shift+↓'], what: 'Value down by 16 (two values: the first by 1)', chords: [{ key: 'ArrowDown', shift: true }] },
  { action: 'stepLeft', area: 'stepping', chips: ['Shift+←'], what: 'Value down by 1 (two values: the second)', chords: [{ key: 'ArrowLeft', shift: true }] },
  { action: 'stepRight', area: 'stepping', chips: ['Shift+→'], what: 'Value up by 1 (two values: the second)', chords: [{ key: 'ArrowRight', shift: true }] },
  // The number pad's Shift comes first: its + and - type the same characters with or without it
  { action: 'stepPlus16', area: 'stepping', chips: ['*', 'Shift+Num +'], what: 'Value up by 16', chords: [{ key: '+', code: 'NumpadAdd', shift: true }, { key: '*' }] },
  { action: 'stepMinus16', area: 'stepping', chips: ['_', 'Shift+Num -'], what: 'Value down by 16', chords: [{ key: '-', code: 'NumpadSubtract', shift: true }, { key: '_' }] },
  { action: 'stepPlus', area: 'stepping', chips: ['+'], what: 'Value up by 1 (on a mark of several fields only the extras step, as with all step keys)', chords: [{ key: '+' }] },
  { action: 'stepMinus', area: 'stepping', chips: ['-'], what: 'Value down by 1', chords: [{ key: '-' }] },
  { action: 'stepLeft', area: 'stepping', chips: ['H'], what: 'As Shift+←', chords: [{ key: 'h', shift: true }], vim: true },
  { action: 'stepDown', area: 'stepping', chips: ['J'], what: 'As Shift+↓', chords: [{ key: 'j', shift: true }], vim: true },
  { action: 'stepUp', area: 'stepping', chips: ['K'], what: 'As Shift+↑', chords: [{ key: 'k', shift: true }], vim: true },
  { action: 'stepRight', area: 'stepping', chips: ['L'], what: 'As Shift+→', chords: [{ key: 'l', shift: true }], vim: true },

  { action: 'pickUp', area: 'picker', context: 'picker', chips: ['↑'], what: 'Entry up', chords: [{ key: 'ArrowUp' }] },
  { action: 'pickDown', area: 'picker', context: 'picker', chips: ['↓'], what: 'Entry down', chords: [{ key: 'ArrowDown' }] },
  { action: 'pickPageUp', area: 'picker', context: 'picker', chips: ['PageUp'], what: '10 entries up', chords: [{ key: 'PageUp' }] },
  { action: 'pickPageDown', area: 'picker', context: 'picker', chips: ['PageDown'], what: '10 entries down', chords: [{ key: 'PageDown' }] },
  { action: 'pickSet', area: 'picker', context: 'picker', chips: ['Enter'], what: 'Set the entry and go on to the next field', chords: [{ key: 'Enter' }] },
  { action: 'pickAbort', area: 'picker', context: 'picker', chips: ['Esc'], what: 'Close, keeping the old value', chords: [{ key: 'Escape' }] },
  { action: 'pickClear', area: 'picker', context: 'picker', chips: ['Shift+Backspace', 'Shift+Delete'], what: 'Clear the field and those after it (empty filter)', chords: [{ key: 'Backspace', shift: true }, { key: 'Delete', shift: true }] },
  { action: 'pickMode', area: 'picker', context: 'picker', chips: ['Ctrl/⌘+Shift+↑', 'Ctrl/⌘+Shift+↓'], what: 'MIDI CC source: switch between level and event', chords: [{ key: 'ArrowUp', shift: true, mod: true }, { key: 'ArrowDown', shift: true, mod: true }] },
  { action: 'pickBack', area: 'picker', context: 'picker', chips: ['Shift+Tab', '←'], what: 'Back one field (← with an empty filter)', chords: [{ key: 'Tab', shift: true }, { key: 'ArrowLeft' }] },

  // Listed for the key help only (no chords): the picker and the operand editor handle these themselves
  { action: 'pickFold', area: 'picker', context: 'picker', chips: ['→', '←'], what: 'Long lists: open and fold a range', chords: [] },
  { action: 'pickColumn', area: 'picker', context: 'picker', chips: ['Tab'], what: 'Operand editor: switch between A and B', chords: [] },

  // Before `x`: after a `g` it is the manual, on its own it clears the mark
  { action: 'manual', area: 'help', chips: ['F1'], what: 'XOR\'s manual for the field under the cursor, or the highlighted entry (new tab)', chords: [{ key: 'F1' }] },
  { action: 'manual', area: 'help', chips: ['gx'], what: 'As F1', chords: [{ key: 'x', after: 'g' }], vim: true },

  { action: 'mark', area: 'mark', chips: ['Shift+M'], what: 'Start a mark; again: copy it and end', chords: [{ key: 'm', shift: true }] },
  { action: 'markCells', area: 'mark', chips: ['v'], what: 'Mark fields', chords: [{ key: 'v' }], vim: true },
  { action: 'markRows', area: 'mark', chips: ['V'], what: 'Mark whole rows', chords: [{ key: 'v', shift: true }], vim: true },
  // Before `y` and `d`: outside a mark the doubled key is the one that matches (Decision 19)
  { action: 'rowCopy', area: 'mark', chips: ['yy'], what: 'Copy the cursor\'s row', chords: [{ key: 'y', twice: true, outsideMark: true }], vim: true },
  { action: 'markCopy', area: 'mark', chips: ['y'], what: 'Copy the mark and end', chords: [{ key: 'y' }], vim: true },
  { action: 'blockPaste', area: 'mark', chips: ['p'], what: 'Paste over from the cursor\'s row', chords: [{ key: 'p' }], vim: true },
  { action: 'markEmpty', area: 'mark', chips: ['x'], what: 'Clear the mark (also copies it)', chords: [{ key: 'x' }], vim: true },
  { action: 'blockInsert', area: 'mark', chips: ['Ctrl/⌘+Shift+V'], what: 'Insert the copied rows at the cursor\'s row; rows below move down', chords: [{ key: 'v', mod: true, shift: true }] },
  { action: 'blockInsert', area: 'mark', chips: ['P'], what: 'As Ctrl/⌘+Shift+V', chords: [{ key: 'p', shift: true }], vim: true },
  { action: 'blockDelete', area: 'mark', chips: ['Ctrl/⌘+Shift+Backspace'], what: 'Clear the marked rows (also copies them); no row moves', chords: [{ key: 'Backspace', mod: true, shift: true }, { key: 'Delete', mod: true, shift: true }] },
  { action: 'rowEmpty', area: 'mark', chips: ['dd'], what: 'Clear the cursor\'s row (also copies it)', chords: [{ key: 'd', twice: true, outsideMark: true }], vim: true },
  { action: 'blockDelete', area: 'mark', chips: ['d'], what: 'In a mark: as x', chords: [{ key: 'd' }], vim: true },

  { action: 'endMark', area: 'rows', chips: ['Esc'], what: 'End the mark; from a side column back to the table', chords: [{ key: 'Escape' }] },
  { action: 'copyRows', area: 'rows', chips: ['Ctrl/⌘+C'], what: 'Copy the mark or the cursor\'s row', chords: [{ key: 'c', mod: true }] },
  { action: 'cutRows', area: 'rows', chips: ['Ctrl/⌘+X'], what: 'Clear the mark or the cursor\'s row (also copies it)', chords: [{ key: 'x', mod: true }] },
  { action: 'pasteRows', area: 'rows', chips: ['Ctrl/⌘+V'], what: 'Paste the copied block over', chords: [{ key: 'v', mod: true }] },
  { action: 'clearRows', area: 'rows', chips: ['Delete', 'Backspace'], what: 'Clear the mark (also copies it)', chords: [{ key: 'Delete' }, { key: 'Backspace' }] },

  { action: 'undo', area: 'undo', chips: ['Ctrl/⌘+Z'], what: 'Undo', chords: [{ key: 'z', mod: true }] },
  { action: 'redo', area: 'undo', chips: ['Ctrl/⌘+Shift+Z', 'Ctrl/⌘+Y'], what: 'Redo', chords: [{ key: 'z', mod: true, shift: true }, { key: 'y', mod: true }] },
  { action: 'undo', area: 'undo', chips: ['u'], what: 'Undo', chords: [{ key: 'u' }], vim: true },
  { action: 'redo', area: 'undo', chips: ['U'], what: 'Redo', chords: [{ key: 'u', shift: true }], vim: true },

  { action: 'slotA', area: 'slots', chips: ['1'], what: 'Slot 1 (again: lock)', chords: [{ key: '1' }] },
  { action: 'slotB', area: 'slots', chips: ['2'], what: 'Slot 2 (again: lock)', chords: [{ key: '2' }] },

  { action: 'keyHelp', area: 'help', chips: ['?'], what: 'This list', chords: [{ key: '?' }] },
];

/** What matching needs of a KeyboardEvent. */
export interface KeyPress {
  key: string;
  code?: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  repeat?: boolean;
  getModifierState?(key: string): boolean;
}

/** How long the second key of `gg`, `dd` or `yy` may take. */
const TWICE_MS = 1000;

const isLetter = (key: string): boolean => /^[a-z]$/i.test(key);

function matches(chord: Chord, press: KeyPress): boolean {
  const altGraph = press.getModifierState?.('AltGraph') ?? false;
  const mod = press.metaKey || (press.ctrlKey && !altGraph);
  if (mod !== !!chord.mod) return false;
  if (chord.code) return press.code === chord.code && press.shiftKey === !!chord.shift && !press.altKey;
  if (isLetter(chord.key)) {
    return press.key.toLowerCase() === chord.key && press.shiftKey === !!chord.shift && !press.altKey;
  }
  // A typed character: Shift and Alt belong to the layout
  if (chord.key.length === 1) return press.key === chord.key;
  return press.key === chord.key && press.shiftKey === !!chord.shift && !press.altKey;
}

/** A matcher with the memory `gg` and `gx` need. Returns the binding, 'pending' after a first key, or null. */
export function createKeyMatcher(now: () => number = Date.now) {
  let pending: { key: string; at: number } | null = null;
  return function match(press: KeyPress, vim: boolean, context: KeyContext = 'table', marking = false): KeyBinding | 'pending' | null {
    // A modifier on its own (Shift before G) doesn't break a pending `gg`
    if (['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock'].includes(press.key)) return null;
    const first = pending;
    pending = null;
    const follows = (key: string): boolean => first?.key === key && now() - first.at <= TWICE_MS;
    for (const binding of KEY_TABLE) {
      if (binding.vim && !vim) continue;
      if ((binding.context ?? 'table') !== context) continue;
      const chord = binding.chords.find((c) => !(marking && c.outsideMark) && (!c.after || follows(c.after)) && matches(c, press));
      if (!chord) continue;
      if (!chord.twice) return binding;
      // A held key is not a second press
      if (press.repeat) return null;
      if (follows(chord.key)) return binding;
      pending = { key: chord.key, at: now() };
      return 'pending';
    }
    return null;
  };
}
