# 0003 — The help line

_Stage: built (2026-12-06: all nine steps, browser-checked). Wayfinder ticket 08 closed._
_Owner: nerd-ui (the line, help texts), nerd-core (mapping field texts) · Depends on: 0002 (tables
with long names and help texts)_

## Problem

The editor explains itself through about 110 browser tooltips that appear late, cover the table and
say nothing about what a NerdSEQ field does. The NerdSEQ itself has one line at the bottom of the
screen that names the field under the cursor; the editor has no such place, so the long names and
effect texts from XOR's Appendix A (now in the core's tables) are never shown.

## Design

A **help line** (GLOSSARY): one quiet line at the bottom of the editor, fixed height, always in the
same place, that describes whatever the pointer or the focus is on, in the manner of the NerdSEQ's
own bottom line. Mapping fields say what the device would say (label, long name, effect text from
Appendix A); the editor's own controls carry a short help text next to the element. Browser
tooltips go. Concept donor: the UC4 Editor's help line (its plan 0006, decisions 39–42; plan 0008,
decision 43).

Facts gathered (architect, 2026-12-06):
- 109 `title` attributes in 15 components; the most in VariableMonitor (19), SelectionToolbar (17),
  LogMonitor (16), EditorApp (16).
- The core's tables have a long name for every entry and a help (effect) text for 165 entries
  (Appendix A gives no more); `describeTriplet` returns label, long name, help and notes per field.
- Wayfinder Q10 (user, 2026-12-02): the help line explains the hovered/focused element; mapping
  fields show label + long name + effect; later also short results ("Row 0C cleared · Undo");
  toasts unchanged. Q11: cells show what the device draws (0004).

## Decisions

User, 2026-12-06, grilling round 1 (Q1–Q7):

1. **Everything speaks** (Q1): every button, field, panel header, log entry and variable has a help
   text; all browser tooltips (`title`) go. Icon-only buttons keep their `aria-label`. (There is no
   help line yet: the user asked whether it existed; it doesn't, only the tooltips.)
2. **Mouse, then focus, then idle** (Q2): the line shows the element under the mouse, else the one
   with keyboard focus, else the idle line. No delay; a gap between elements keeps the last text, so
   it doesn't flicker.
3. **Mapping fields in the device's words** (Q3): `<field> · <label> <long name> · <XOR's effect
   text>`; a packed value lists its parts; an unknown value says so and that it is kept as read.
   Nothing written by us for device values; the same text whichever cell of the field.
4. **One format for the editor's own help texts** (Q4): `<what it is / does> · <most common way>`,
   one line at most, empty parts left out; the text sits in the component next to its element.
5. **A fixed line at the bottom** (Q5): full width, one text line high, NerdSEQ style (dark,
   monospace for device labels), never scrolls away, independent of 0005's layout. Text too long
   for the line **scrolls slowly** (user's addition; details round 2).
6. **Order: error, help, idle** (Q6): an error (refused edit, failed save) shows first and stays
   until the mouse moves to another element; then the element's help; then idle. Results ("Row 0C
   cleared · Undo") are this plan's last step. Toasts stay. Takes over the STATUS item "a refused
   packed edit should give a message".
7. **The idle line is a mapping summary** (Q7): `<name> · v<version> · <n> of 70 rows · <n>
   variables in use`.

User, 2026-12-06, grilling round 2 (Q8, Q9, Q11):

8. **No per-entry help in the browser's own drop-down lists** (Q8): the list a `<select>` opens is
   drawn by the browser/OS and tells the page nothing while open. 0003 explains the field and its
   current value only and builds nothing around the lists; per-entry help comes with 0004's own
   field picker, which replaces them.
9. **Long text scrolls once** (Q9): the start holds for 1 s, then the text scrolls slowly (about
   40 px/s) to its end and **stays there**; it starts again from the beginning only when the pointer
   leaves the element and comes back. With the system's "Reduce motion" on, no scrolling: cut with "…".
10. **Variables and row numbers name who uses them** (Q11): `Variable F · 967 (3C7) · read by rows
    21, 22, 27… · written by row 18`, `Row 1F · read by row 24`, from the core's reference list.

User, 2026-12-06, grilling round 3 (Q10, Q12):

11. **Results are plain text on the line** (Q10): after an action the line shows its result, e.g.
    `Row 0C cleared · Ctrl+Z undoes`, in place of the help text until the pointer moves to another
    element (as errors do); the log keeps it as today. No Undo button and no second slot on the
    line: undo is Ctrl/⌘+Z and the Log panel's button. (Round 2 Q10's result slot was dropped: the
    user asked why Undo would go on the line.)
12. **Every undoable action shows its undo description** (Q12), with hex row numbers ("row 1A");
    actions that can't be undone (saving a file …) keep their toast.

User, 2026-12-06, round 4 (Q13, Q14):

13. **Two new core functions at the front door** (Q13):
    - `fieldHelp(side, field, triplet, version): string`: the help text of one mapping field in
      the device's words (Decision 3), from `describeTriplet`; the core owns the wording.
    - `usesOf(document)`: who reads and who writes each variable (A–P) and each row (00–45), each
      as sorted row numbers, from the core's reference list (Decision 10). A row's own result
      counts as written by that row; `SETV` writes, a `VAR` source with a value writes and reads.
14. **Tests** (Q14): unit tests for the two core functions through `@/core`; the line, its order,
    scrolling and the help texts are checked in the browser by the architect after each step.

Architect, 2026-12-06 (step 8, a wording rule):

15. **Result wording**: the undo descriptions stay imperative ("Clear row 0C"), one text for the
    History list and the line; the line prefixes the outcome: `Done: Clear row 0C · Ctrl+Z undoes`,
    `Undone: Clear row 0C`, `Redone: Clear row 0C`.

Architect, 2026-12-06 (step 6 browser check):

16. **Row numbers on the line follow the Row Index Format setting** (Settings), as the table and
    the row badges do: hex by default (`Row 0C`), decimal when the user set DEC. Refines Decision
    12's "hex row numbers", which assumed the table's default. Where the text comes from:
    - commands that build their description from the row index render it with the setting in
      force when shown, so the History list follows a change of the setting;
    - commands that already carry a description string (source/destination edits, import, clipboard
      batches) format the row with the setting in force when they are made, and keep that text;
      no change to what is saved;
    - the Log entry and the line's `Done: …` are written when the action runs: a record, not
      re-rendered.
    The setting reaches the plain command classes through a module-level getter the app sets, not
    through a composable import (nerd-reviewer, 2026-12-06).

## Open questions

None: grilled through round 3, the user confirmed.

## Steps

1. **Field help in the core** — nerd-core · blocked by: none · `fieldHelp` (Decision 13) with tests:
   a list value, a range value, a packed value (operands, I2C, MIDI CC event), an empty field, an
   unknown value, a value with a note. Checks: unit tests, type-check.
   Done 2026-12-06: `835f0ad` (reviewed, 444 tests). A packed value's parts come in describeTriplet's
   long name ("TH=4 Operand A: threshold (Nerd Menu), Operand B: constant 4").
2. **The line** — nerd-ui · blocked by: none (wires step 1 in when it lands) · the fixed bottom
   line (Decision 5) fed by `data-help` on elements, mouse > focus > idle (Decision 2), no flicker,
   the idle line (Decision 7), mapping table cells speak through `fieldHelp`, a first few editor
   controls get help texts in the format of Decision 4. Browser: hover/focus/idle, each field kind.
   Done: `8309056`. Browser-checked 2026-12-06 (architect), all passed but one: every field kind, focus and Tab,
   mouse wins, gap keeps the text, idle line on leaving the window, value change updates the line,
   toasts end above the line, toolbar and row buttons speak, long text cut with "…". Not seen: a
   panel reaching the window bottom (no panel did); goes on step 4/5's browser list.
3. **Long text scrolls once** — nerd-ui · blocked by: 2 · Decision 9, "Reduce motion" cuts with "…".
   Done 2026-12-06: `5afab49` (reviewed). Browser-checked: hold, slow scroll to the exact end and
   stay, restart on return (also via a gap or the line itself), short text still, restart on a
   narrower line, idle line scrolls. Reduce motion only simulated: the OS switch is the user's
   (STATUS).
4. **Tooltips go: the table and the selection toolbar** — nerd-ui · blocked by: 2 · every `title`
   there becomes a help text (Decisions 1, 4); icon buttons keep `aria-label`.
   Done 2026-12-06: `161124c` (reviewed). Browser-checked: no tooltip left in the table, toolbar
   and row detail; every toolbar button, swatch, slot, File/Save button and the two text boxes
   speak, also on focus; row numbers explain selection or give their warnings; the row detail's
   C/P/X have aria-labels. ("Paste Available" without a selection: STATUS question.)
5. **Tooltips go: the panels and dialogs** — nerd-ui · blocked by: 2 · VariableMonitor, LogMonitor,
   MidiMonitor, SettingsPanel, the import dialogs, the extra components; no `title` left. Browser
   list includes a panel dragged or sized down to the window bottom: its last lines stay usable
   above the help line (open from step 2). Browser-checked 2026-12-06: no title and no silent
   control, also in both dialogs and the History tab; the line stays on top of a dialog. Done:
   `75d404e` (reviewed). A panel
   at the window bottom can't happen in today's layout (the panels don't grow past their
   content): that check moves to 0005.
6. **Who uses a variable or row** — nerd-core then nerd-ui · blocked by: 2 · `usesOf` with tests;
   variables and row numbers speak per Decision 10.
   Core done 2026-12-06: `a837288` (reviewed, 454 tests): `usesOf(document)` →
   `{ variables: {reads, writes}[16], rows: {reads, writes}[70] }`, row numbers sorted; a row in
   use writes itself; a VAR with an empty extra only reads. UI done 2026-12-06: `b5c5c30` (reviewed,
   with Decision 16). Browser-checked: variables "Variable C · 0 (000) · read by row 02 · written
   by row 04", row numbers give warnings, readers and the selection hint, an edit updates them at
   once; DEC/HEX switch changes the line, row numbers, variables, Undo help and the History list.
7. **Errors on the line** — nerd-ui · blocked by: 2 · a refused edit or failed save shows first and
   stays until the pointer moves (Decision 6); the STATUS item on refused packed edits closes.
   Done 2026-12-06: `ed7dc80` (reviewed). Browser-checked: a refused operand ("Not changed:
   operand A: 999 is out of range (0-255)") in red, value kept, stays with no timeout and over a
   gap, another element or Tab out of the cell clears it. Not tested: a failed save (no way to
   cause one from the UI), a long error (same scroller as step 3). STATUS item closed.
8. **Results on the line** — nerd-ui · blocked by: 7 · every undoable action shows its undo
   description with hex rows (Decisions 11, 12).
   Done 2026-12-06: `e4bbb67` (reviewed). Browser-checked: "Done: Clear row 0C · Ctrl+Z undoes",
   "Undone: …"/"Redone: …" from keys and the Log button, "Clear rows 0C–0E", "Move rows 0C–0E up",
   "Paste 3 rows at row 20"; stays on the button and over a gap, goes on another element. Not
   tested: the block-import toast in hex, a long import text scrolling. Undo entries saved before
   this keep their decimal text.
9. **fieldHelp says a label once** — nerd-core · blocked by: none · when label and long name are
   equal without spaces ("IF<>" / "IF <>"), the text shows it once; with a test. (Architect's
   browser check of step 2, reviewer's note.) Also: an empty CALC/SKIP operand word keeps the old
   tooltip's hint (0002 Decision 31), now on the line: "Source extra · empty · pick operand A or B;
   changing the function or base clears it" (architect, 2026-12-06: an editor hint on how to fill
   the field, not a device word, so Decision 3 allows it).
   Done 2026-12-06: `3be45d0` (reviewed). Browser-checked: "Source function · IF<>"; a new CALC
   ADD row's empty extra gives the hint (not shown while the function is still empty).

## Out of scope

The field picker and per-option help while choosing a value (0004); the layout (0005); the key help
overlay.
