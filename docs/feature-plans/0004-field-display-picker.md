# 0004 — Mapping fields as the device draws them; the field picker

_Stage: done: steps 1–9 (2026-12-08); Decisions 60–62, steps 10–14 (2026-12-14, last 739983b).
Wayfinder ticket 09._
_Owner: nerd-core (cell text, sentences, stepping, groups), nerd-ui (the table, the field picker,
keys) · Depends on: 0002 (tables, field rules), 0003 (help
line)_

## Problem

A mapping row in the editor looks nothing like the row on the NerdSEQ: browser drop-down lists with
long names, sliders and boxes in the cells, columns that cut the text. What the user builds in the
editor is hard to compare with the device screen, and editing is a chain of browser lists that can't
show a label beside its description or move on to the next field as the device's Mapping Selector does.

## Design

### Solution

The **mapping row** in the table is drawn as close to the NerdSEQ's row as possible: row number,
source base, function, extra, the run mark (`>` / `X`), destination base, function, extra; each field
as the device draws it (`VA|64`, `14|7F`, `3101`, `# 21`, `1234`), monospace, fixed width, constants
9–167 inverted, no column headers. A cursor block moves over the fields as on the device. Clicking a
field, or Enter on it, opens the **field picker** (GLOSSARY), modelled on the device's Mapping
Selector: a title ("Select source base", position "3/15"), "LABEL  long name" per entry, `----`
first, typing filters, long lists fold by Appendix A's ranges, and a footer with the keys. A pick
walks on base → function → extra. Two-value extras (CALC/SKIP operands, I2C, MIDI CC event) open an
editor with the two values side by side; numbers are typed in decimal with the device form shown.
Keys follow the device (`+`/`-` and Shift+arrows step like the encoder) with vim keys beside them;
`?` shows every key. The help line speaks the device's sentence for the half ("Add VarA + 100",
"Midi NRPN #1235 TRS Channel 16"), then the field's own text, and inside an open picker what the
list can't say (effect, scaling, who uses a variable, what a row does).

### User stories

1. As a NerdSEQ user, I want each mapping row drawn as the device draws it, so that I can compare
   the editor with my device at a glance.
2. As a NerdSEQ user, I want a closed cell to show only the device's label, so that the table is as
   compact as the device screen.
3. As a NerdSEQ user, I want two-value extras drawn as the device draws them (`VA|64`, `14|7F`,
   `3101`), so that I read them the same way in both places.
4. As a NerdSEQ user, I want operand constants 9–167 drawn inverted, so that `64` (constant 100)
   can't be mistaken for row 64.
5. As a NerdSEQ user, I want row numbers inside cells in hex whatever the Row Index Format, so that
   the cell matches the device; the help line gives my format.
6. As a NerdSEQ user, I want fixed-width monospace columns and no column headers, so that the table
   looks like the device's mapping screen.
7. As a NerdSEQ user, I want a cursor block that moves over the fields with the arrow keys and Tab,
   so that I work the table as on the device.
8. As a NerdSEQ user, I want `+`/`-` and Shift+arrows to step a value like the encoder (by 1 or by
   16; on a two-value extra Shift+Up/Down the first value, Shift+Left/Right the second), so that my
   hands know the keys from the device.
9. As a NerdSEQ user, I want a run of steps on one field undone with one Ctrl+Z, so that stepping
   doesn't flood the undo history.
10. As a NerdSEQ user, I want Enter or a click on a field to open a list of what it can hold, label
    and long name per entry, so that I see my choices in the device's words.
11. As a NerdSEQ user, I want the list titled and counted as on the device ("Select source base",
    "3/15") with the keys in a footer, so that it feels like the Mapping Selector.
12. As a NerdSEQ user, I want to type to filter the list, so that I find an entry fast.
13. As a NerdSEQ user, I want a pick to open the next field's list (base → function → extra) and the
    walk to end after the extra or where there is nothing to pick, with the reason on the help line,
    so that I fill a half in one go.
14. As a NerdSEQ user, I want Esc to end the walk keeping what I picked, and Shift+Tab / Left to step
    back a field, so that I can correct a pick.
15. As a NerdSEQ user, I want `----` first in every list and Shift+Backspace to clear the field (the
    row, on the row number), so that I can empty a field as with the device's `SHIFT+DELETE`.
16. As a NerdSEQ user, I want a changed base to clear function and extra and a changed function to
    keep the extra, so that the editor behaves like the device.
17. As a NerdSEQ user, I want long lists folded by Appendix A's ranges with the current value's range
    open, and short lists (up to the Destination base list's length) flat, so that I see the shape of
    a long list without scrolling through it.
18. As a NerdSEQ user, I want typing to search every range of a folded list, so that folding never
    hides an entry.
19. As a NerdSEQ user, I want CALC/SKIP operands picked in an editor with the two operands side by
    side, each folded into Variables / Rows / Nerd menu / Constants, so that the long operand list
    stays short.
20. As a NerdSEQ user, I want the device's sentence under the operands ("Add VarA + 100"), so that I
    see what the row will do before I close the editor.
21. As a NerdSEQ user, I want an open editor to stay open until Esc or both values are entered, and
    every click inside it to work, so that a stray arrow key or click doesn't lose my edit.
22. As a NerdSEQ user, I want I2C address and port, and MIDI CC controller and value, side by side in
    one row, so that I see where each value belongs.
23. As a NerdSEQ user, I want to type numbers in decimal, with the device form shown in the box
    ("64 → hex 40") and explained on the help line, so that I don't convert by hand.
24. As a NerdSEQ user, I want Ctrl+Shift+Up/Down to switch a MIDI CC source between level and event,
    so that I have the device's mode switch on the keyboard.
25. As a NerdSEQ user, I want the help line to start with the device's sentence for the half, so that
    it reads like the device's bottom line.
26. As a NerdSEQ user, I want the help line in an open list to say what the list can't (effect text,
    a destination's scaling, who uses a variable, what a row does, a constant in both forms), never
    the name again, so that the line adds information.
27. As a NerdSEQ user, I want calculated results where the editor can know them (scaling, note names,
    a CALC from start values when both operands are variables or constants), so that I can check a
    row without running it.
28. As a NerdSEQ user, I want `?` to show every key, device and vim, by area, so that I can learn
    the keys.
29. As a vim user, I want `h j k l`, `gg`/`G`, `0`/`$`, `{`/`}`, `u`/`U`, so that I move and undo as I
    am used to.
30. As a NerdSEQ user, I want Shift+Up/Down free of page jumps and pages on `{` `}` and
    PageUp/PageDown, so that Shift+arrows step values as on the device.
31. As a NerdSEQ user, I want the cursor row always fully visible above the help line, so that I
    never edit a hidden row.
32. As a NerdSEQ user with a locked slot, I want the lists to open read-only and every change to say
    "Slot is locked", so that I can browse without changing anything.
33. As a NerdSEQ user, I want `X` on rows a SKIP can exclude, with the help line naming the SKIP,
    so that I see what the device can't show while stopped.
34. As a NerdSEQ user, I want unknown values shown as `F?9` and kept, so that nothing the editor
    doesn't know is lost.
35. As a NerdSEQ user, I want the row colour and the `!` warning mark kept, so that the editor's own
    help stays visible.
36. As a NerdSEQ user learning MIDI, I want the Learn button beside its cell until the Assign flow
    comes, so that learning still works.

### Implementation decisions

- **Where the knowledge lives**: what the device draws, says and steps is the core's (0001); the
  app draws and dispatches keys. New or extended functions at the front door (user, 2026-12-07,
  Decision 44):
  - `cellText(side, field, triplet, version)`: the cell as the device draws it: its text, its
    values (halves) with their part numbers, which are inverted, and whether a divider is drawn
    (CALC/SKIP and MIDI CC event yes, I2C no). Replaces the app's own label trimming.
  - `halfSentence(side, triplet, version)`: the device's bottom-line sentence for a half. From
    sentence patterns in the table generator (Decision 45); without a pattern, the long names.
  - `stepField(side, field, triplet, version, value, delta)`: the next or previous value as the
    device steps it (first or second value of an extra, by 1 or 16, ranges clamped, list order).
  - setting a field returns the new triplet with the device's rule (a changed base clears function
    and extra; picking the same value changes nothing).
  - `listFolds(side, field, context)` gives a list's Appendix A range groups (name, first, last), or
    null for a flat list; `choicesFor` stays as it is (Decision 56); the operand groups
    are named Variables / Rows / Nerd menu / Constants; the threshold operand gets a help text.
  - `fieldHelp` starts with the half's sentence; destinations add their scaling (guide §11, a new
    generated column), notes add their names.
  - The NRPN source label drops its `#` (the device draws `1234`); an empty two-value extra is one
    `----` cell.
- **Sentence patterns** (Decision 45): a small hand-made list in the generator's overrides, marked as
  the editor's own, checked against the user's photos; we may ask XOR for the real strings later.
- **The table**: one cursor stop per field plus the row number; the six extra components and the
  browser lists go; a field picker component and one editor for two values / numbers replace them.
  The Learn button stays.
- **Keys**: one key table drives both the handlers and the `?` overlay (UC4 Editor plan 0006,
  Decisions 41–42). Letters are read from the key value (German Mac: `{` is Option+8), Shift+letter
  from the key and `shiftKey`.
- **Undo**: a run of steps on one field (same row, field, value) is one command; picks, clears and
  number entries one each.
- **Run mark**: `X` from the SKIP rows (static), as today; the help line names the SKIP (Decision 46).
- **Help line**: 0003's line; inside an open picker the texts of Decision 22; Clear buttons say what
  they clear on hover; no `title` anywhere.

### Testing decisions

- One seam: the core's front door, `@/core`, in vitest, mappings built in memory: a triplet in, the
  cell text / sentence / next value / choices out. Cases: each packed kind (CALC, SKIP, MIDI CC level
  and event, I2C), an inverted constant, an empty and an unknown value, NRPN without `#`, stepping
  at both ends of a range and over SRC for VAR, a base change clearing, range groups present for every
  list longer than 19 that Appendix A gives ranges for (Decision 56), sentences for the photographed rows ("Add VarA + 100", "Skip 2 rows if
  Row01<=1", "Midi NRPN #1235 TRS Channel 16"). Prior art: `lookup.test.ts`, `fieldHelp.test.ts`.
- The app (cells, picker, editors, keys, `?`, locked slot) is checked in the browser by the architect
  after each step, from the prototype's click lists.

### Further notes

- The prototype (`.scratch/nerdseq-v303/prototype-0004/`, NOTES.md) is the reference for behaviour
  details; it is not code to copy (vanilla TS, no Vue).
- Device photos still missing: the device's operand editor; mark mode (0012).

Facts (architect, 2026-12-07):
- The core already gives every field's label, long name and help (`describeTriplet`), the parts of a
  packed extra, and marks the operand constants 9–167 the device draws inverted (`PartMeaning.inverted`).
- Mapping Selector (`nerdseq_mapping_coding.md` §3.1): `OK` takes the entry and steps on base →
  function → extra; `CURSOR LEFT` walks back; `SHIFT+OK` leaves the field alone; a field with nothing
  to pick ends the walk and says so; picking the value already there changes nothing; only a changed
  base clears function and extra.
- The device draws `>` (runs) or `X` (excluded by SKIP / XXMP…) between the halves (§1.2).
- Today: `<select>` lists in base/function/extra; six extra components with their own controls
  (PackedExtra, NrpnSourceExtra, VariableSourceExtra with a slider, MidiLearnExtra,
  DualDestinationExtra, MidiCcDestinationExtra); a `●` status column; the row detail
  (RowCommentSection) opens under a selected row.

Earlier decisions this plan builds on (wayfinder, user, 2026-12-02): Q11 cells show what the device
draws (labels, extras in device form, inverted constants, hex row numbers); Q18b a custom list,
mouse first, label + long name per entry, typing filters, a pick closes it, Enter on a pick moves on
to the next field, CALC/SKIP get the operand editor with its sentence; Q19 only a changed base clears
function and extra.

## Decisions

User, 2026-12-07, grilling round 1 (Q1–Q11):

1. **One plan** (Q1): cell display, the field picker, the keyboard path and the operand editor are
   steps of 0004; the display comes first.
2. **Field picker** (Q2) is the word for the list that opens on a field (GLOSSARY). "Mapping
   Selector" stays the device's own screen.
3. **A closed cell shows the device's label only** (Q3): `CALC`, `ADD`, `VA|64`. Long name and help
   are on the help line and in the open field picker.
4. **Row numbers inside a cell are hex** (Q4), as the device draws them, also with Row Index Format
   DEC; the help line gives them in the set format (0003 Decision 16).
5. **Fixed field widths, monospace** (Q5), as the device. The wish for resizable columns moves to
   0005 (layout) and is dropped if fixed columns suffice.
6. **The cell shows the device text only** (Q6); the extra controls (VAR slider, NRPN box, MIDI CC
   destination, Dual) move into the field picker; the Learn button stays beside the cell until the
   Assign flow (wayfinder ticket 11). The user's wish: **the normal row view becomes as close to the
   device's row as possible.** The row detail (RowCommentSection: comments, warnings, per-half
   copy/paste) is not reshaped here; whether it stays and how goes to 0005 (layout).
7. **Numbers as the device** (Q7): a number extra is shown and edited as close to the device as
   possible (no slider in the cell). How the field picker takes a number: round 2.
8. **Keys** (Q8): arrow keys and Tab move between cells; `+`/`-` step the value by one,
   Shift+`+`/`-` by 16; Enter opens the field picker, Esc closes it. A run of steps on one field is
   one undo entry.
9. **Operand editor** (Q9): for CALC/SKIP extras, two operand pickers (A, B), each grouped as
   Variables / Rows / Nerd menu / Constants, and under them the sentence: the function's effect text
   from Appendix A with Y and Z replaced by the operands picked (`ADD: variable A + 100`).
10. **A throwaway prototype first** (Q10): one HTML page outside the app (`.scratch/`, not
    committed) with real labels, a few rows, the field picker, the keys and the operand editor; the
    user clicks through it, then round 2.
11. **The look** (Q11): monospace, inverted constants, the cursor as an inverted block as on the
    device, inside today's dark theme; no new colours until the restyle plan.

User, 2026-12-07, grilling round 2 (Q12–Q15):

12. **A number in hex, as the device** (Q12): the cell shows the device form; `+`/`-` step by 1,
    Shift by 16; the field picker for a number is a small box showing the device form, typed in hex
    digits, Enter takes it; the help line gives the decimal ("2049 (801)").
13. **What a row holds** (Q13): row number, source base / function / extra, `>`/`X`, destination
    base / function / extra. The row colour (background) and the `!` warning mark on the row number
    stay (editor extras, no room taken). The Clear button leaves the row: Delete on a selected row,
    or the selection toolbar. The user asked whether headers fit the device's style: the device
    shows no column headers (architect, from XOR's guide), so the table has **none either**; the help
    line names the field under the pointer. Anything else the row can't show goes to the help line.
    The prototype shows it; round 3 may change it.
14. **The walk** (Q14): a pick (click or Enter) opens the next field's picker; after the extra, or at
    a field with nothing to pick, the walk ends and the help line says why ("PLSE has no extra"); Esc
    ends the walk and keeps what was picked; Shift+Tab / Left steps back one field (`CURSOR LEFT`).
15. **Locked slot** (Q15): the field picker opens read-only (browse values, read help); `+`/`-` do
    nothing and the help line says "Slot is locked".

User, 2026-12-07, round 3 after clicking through the prototype (Q16–Q18 and remarks):

16. **Numbers are typed in decimal** (Q16; replaces Decision 12's "typed in hex digits"): the number
    box takes decimal; a ghost text in the box shows what the cell will read (`42 = #02A`,
    `1234 = #1234`).
17. **Clearing a field** (Q17): every field picker has `----` first; clearing a base clears its
    function and extra. The key is **Shift+Delete** (Shift+Backspace on a Mac keyboard), as on the
    NerdSEQ; on the row number it clears the row. (The plain Delete key needs fn on a German Mac
    keyboard and didn't work in the prototype.)
18. **Two values, two cells** (Q18): a packed extra is split into its two halves as on the device,
    with the divider between them (XOR's guide writes `01|00`, `=0|64` and says the MCC event cell
    is "drawn as two 2 digit halves with a divider"). Each half is a cursor stop; `+`/`-` turn that
    half; Enter opens the operand editor on it. The device check confirms the divider (EDTEST).
19. **Keys** (remark; adds to Decision 8): `+`/`-` stay, Shift for steps of 16; **Shift+Up/Down
    jump a page** (16 rows); PageUp/PageDown as well.
20. **The variable monitor is not in this plan** (remark): the device's Variable screen shows live
    values; the editor only needs that as a simulator (0007) or for the layout (0005).

User, 2026-12-07, round 4 (Q19, Q20):

21. **Operand lists fold by category** (Q19; a grid was rejected: it loses the long name beside each
    entry). The operand list shows its categories folded (Variables A–P, Rows 00–45, Nerd menu,
    Constants); the category holding the current value is open; Right/Enter on a category opens it,
    Left closes it. Typing searches all categories and shows the matching entries unfolded. Rows keep
    "value + long name"; the keyboard path stays as in the prototype.
    Addendum (architect, 2026-12-08, step 5 review): a row entry's code stays the device's hex
    (`0A`); its long name follows Settings → Row Index Format ("row 10" in decimal), as the help line's
    "read by row …" does; sentences keep "Row0A" (Decision 55). A locked slot leaves the operand lists
    browsable (not dimmed); only Clear and picks are refused.
22. **The help line in an open field picker says what the list can't** (Q20): the entry's effect
    text from XOR and, for a destination, how the value is scaled (guide §11); for an operand variable
    who reads and writes it; for an operand row what that row does; for a constant both forms
    ("constant 100 (64)"); "no description from XOR" when there is none, never the name again (since Decision 59 the
    help line leads with the long name, because the list cuts it). The
    user also wants calculated results and short help texts where they help: round 5.

User, 2026-12-07, round 5 (Q21, Q22) and the second prototype pass:

23. **Long lists fold by Appendix A's ranges** (Q21): a list folds only when it is longer than the
    Destination base list, so base lists never fold; the range holding the current value is open,
    typing searches all.
24. **Calculated results on the help line** (Q22): how a destination maps the value (guide §11,
    "0–FFF → transpose −24…+24"); note names ("note 60 = C-3"); a CALC result from the start values
    only when both operands are variables or constants, marked "with start values"; the rest waits
    for the simulator (0007).
25. **Two values side by side** (remark): the editors for a two-value field (MCC, I2C, operands)
    show the two values in one row, in the order the cell draws them.
26. **An open editor stays open** (remark): it closes on Esc or when both values are entered, never
    because an arrow key went one step too far; every mouse click inside it works.
27. **Mark mode, as on the NerdSEQ** (remark): the device's mapping screen has "a regular Mark / Copy
    / Paste, just like the sequencer and the pattern screen" (manual); the user wants it, with
    vim-like keys, and Shift+click marking the cells between two clicks. Round 6.

28. **Mark mode is plan 0012** (Q23–Q29, user 2026-12-07); its decisions are there. Shift+Tab inside
    an open editor only switches between its two values (architect, 2026-12-07, from Decision 26).

User, 2026-12-07, after the fifth prototype pass (Q32, Q33 and remarks):

29. **Clear says what it does** (remark): the editors' clear button reads "---- Clear" with what it
    clears ("Clear both operands", "Clear the extra"), as plain text; no browser tooltip (0003
    Decision 1).
30. **Decimal and hex are named** (remark): the number box is labelled "dec", its ghost text names the
    cell's form ("64 → hex 40"), and the help line explains it ("Type a decimal number 0–127; the
    device shows it in hex: 64 → 40").
31. **Key help on `?`** (remark), as in the UC4 Editor (its plan 0006, decisions 41–42): an overlay
    "Keys" with a close ×, sections by area (moving, field picker, editors, mark mode, undo), key chips
    left and the action right, device keys and vim keys; one key table drives both the handlers and
    the overlay. Replaces 0003's "key help overlay" out-of-scope line.
32. **Dividers and halves as the device draws them** (Q32): `|` only where the device draws it
    (CALC/SKIP, per the manual); I2C and MIDI CC halves stay separate cursor stops without it unless
    the device photos show one. MIDI CC level mode is never shown as `LVL` on the device; the cell
    shows what the device shows (photos, user, 2026-12-07).
33. **MIDI CC level / event toggle** (Q33): Ctrl+Shift+Up/Down, near the device's `SHIFT+CURSOR UP`
    (Shift+Up stays the page jump). Note: macOS uses Ctrl+Up/Down without Shift for Mission Control.
35. **`{` and `}` jump a page** (user, 2026-12-07; vim's paragraph keys), beside Shift+Up/Down and
    PageUp/PageDown (Decision 19), which stay for users who don't use vim keys; inside a mark they
    stretch it.
36. **Device photos** (user, 2026-12-07, EDTEST.MAP loaded, firmware v3.03), facts:
    - The row reads `00 CALC ADD  VA|64 > SETV V   B SRC`; the divider `|` is drawn for CALC/SKIP
      operands **and** MIDI CC event (`14|7F`), **not** for I2C (`3101`, `4105`). MIDI CC level reads
      `# 21`. The NRPN source reads `1234` (no `#`). MCON `N300`, DUAL `PSET`, `CALC CLMP =0|VA`.
    - Constants 9–167 drawn inverted (`64`). The cursor is an orange block; on a packed extra it
      covers the whole extra (`01=1` all orange), not one half.
    - Every row shows `>` (nothing excluded while stopped). Source fields white, destination fields
      green; row numbers alternate green / white; a scroll bar left of the row numbers; the top line
      `MAPPING Hex:000 Dec:0000 Bool:0` (the current row's value) and a run square.
    - The bottom line speaks the extra as a sentence: `Add VarA + 100`, `Skip 2 rows if Row01<=1`.
    - The Mapping Selector: title "Mapping selector  1/15", subtitle "Select source base", label
      column + long name (our long names), the entry under the cursor orange, a scroll bar, footer
      `OK->Set SHIFT+OK->Abort`; no `----` entry. Destination bases: 19 entries.
    - On an extra, Shift+Left/Right steps one of its two values and Shift+Up/Down the other (user).
    - Video (user, 2026-12-07): `OK` on a number extra (NRPN `1234`) opens no selector; the bottom
      line says `MANUALLY CHANGE THIS FIELD` and the encoder changes it (`1235`). With the cursor on
      the function the bottom line speaks the whole half: `Midi NRPN #1235 TRS Channel 16`. The NRPN
      function list is flat and scrolls ("Select NRPN->", `16/49`, `TC 9  TRS MIDI channel 9` …
      `HC 1  USB Host MIDI channel 1`). While the mapping runs (▶ top right) rows skipped by a SKIP
      show a red `X`.
37. **Shift+Up/Down no longer jump a page** (user, 2026-12-07; changes Decisions 19 and 35): they step
    a value as on the device (Decision 36); pages are `{` `}` and PageUp/PageDown.
38. **The clear button says "Clear"** (user, 2026-12-07; shortens Decision 29): just "Clear"; the
    help line may say what gets cleared. The "dec" mark sits inside its box, not between two boxes.
39. **Which Shift+arrow steps which value** (Q34, user, 2026-12-07): on a two-value extra,
    Shift+Up/Down step the first value (operand A, controller, address), Shift+Left/Right the second
    (operand B, value, port). On a one-value field Shift+Left/Right step by 1, Shift+Up/Down by 16.
40. **The prototype's colours stay** (Q35): the photos show the user's own colour scheme; the
    NerdSEQ lets every user set colours and font (manual: User Interface Setup, presets/skins on the
    SD card), so there is no one device look. Device themes later (0008).
41. **No top value line for now** (Q36): `MAPPING Hex Dec Bool` waits for the simulator (0007).
42. **The number box stays** (Q37), an editor addition: the device only steps a number ("MANUALLY
    CHANGE THIS FIELD").
43. **The help line starts with the half's sentence** (Q38): on any field of a half, the device's
    sentence for that half first (`Midi NRPN #1235 TRS Channel 16`, `Add VarA + 100`), then "·" and
    the field's effect text. The sentences for every base come from the core.
44. **Test seam and core interface** (user, 2026-12-07, `/to-spec`): one seam, the core's front
    door; the new and extended core functions under "Implementation decisions".
45. **Sentence patterns are ours** (user, 2026-12-07): Appendix A has no device sentences; a small
    hand-made list in the generator, checked against the photos; long names where none.
46. **`X` from the SKIP rows** (Q39, user, 2026-12-07): the editor keeps its static `X`; the help
    line names the SKIP ("X: a SKIP in row 03 can skip this row"); the live `X` comes with 0007.
47. **Vim keys are a setting** (user, 2026-12-07; changes 0012 Decision 3's "always on"): Settings
    → "Vim keys", on by default (user, 2026-12-07; was off), kept in the browser. Off: no letter keys in the table (`hjkl`,
    `gg`/`G`, `0`/`$`, `{`/`}`, `u`/`U`, `v`/`V`/`y`/`p`/`P`/`x`/`d`); the device keys, arrows,
    Shift+M, Ctrl/⌘ keys and PageUp/PageDown always work. The `?` key help shows the vim keys only
    when the setting is on (as in the UC4 Editor).
48. **Arrows move, Shift+arrows change** (Q40, user, 2026-12-07): as on the NerdSEQ, the arrow keys
    move the cursor and Shift+arrows change the value under it (Decision 39); with Vim keys on,
    `H` `J` `K` `L` do what Shift+Left/Down/Up/Right do. `+`/`-` stay as an extra.
49. **Enter is the device's OK** (user, 2026-12-07): Enter opens the field picker on the field under
    the cursor and takes the highlighted entry ("OK->Set"); Esc is `SHIFT+OK` ("Abort"). Shift+Enter
    stays free for the device's `SHIFT+OK` "execute this row" (the simulator, 0007).
50. **Three keyboard details from step 1** (nerd-ui, architect, 2026-12-07): Tab past either end of
    the table leaves it (to the next control on the page); Enter on the row number selects the row
    (until 0012 replaces the row selection); Enter on a MIDI learn extra focuses its Learn button.
51. **Setting and clearing a field** (nerd-core, architect, 2026-12-07): a changed base clears
    function and extra; a changed function keeps the extra word as it is, in range or not (story 16,
    guide §3.1, 0002 Decision 19); the same value changes nothing. Clearing a field (`----`, or
    Shift+Backspace / Shift+Delete) clears it and the fields after it in that half, as the manual's
    SHIFT+DELETE clears "the additional parameter fields".
52. **Field picker details from step 2** (nerd-ui, architect, 2026-12-07): Shift+Backspace in the
    picker clears the field and closes it (with an empty filter; with letters typed it edits the
    filter); picking `----` ends the walk; Left / Shift+Tab on a base does nothing; Tab is swallowed
    while the picker is open; in a locked slot the picker stays open and refuses with "Slot is
    locked"; Shift+Tab steps back from an extra popup with one control to the function picker.
53. **Stepping at the edges** (nerd-core, architect, 2026-12-07; sources: field guide, Appendix A
    `SOURCE_MIDI_CC_EXTRA`, guide §8.10): a step stops at the first and last value, never wraps
    (not stated by XOR; device check in EDTEST.md). From `----` a + step gives the first value, a
    - step does nothing; stepping never reaches `----` (that is clearing). MIDI CC source extras as
    the device: in level mode a small step changes the controller, a large step up switches to event
    mode on that controller with value 0, a large step down does nothing; in event mode a large step
    changes the controller, a small step the value, stepping the value below 0 returns to level, at
    127 it stops. Ctrl+Shift+Up/Down (Decision 33) stays as a direct toggle. Which value a key steps
    follows Decision 39 (Up/Down the controller, Left/Right the value), so `+`/`-` with Shift move the
    controller by 16. Lists are not filtered by version (as in the picker); a step never lands on
    the editor's own MCON `LRN`.
54. **The number box's core** (nerd-core, architect, 2026-12-07): `numberBox(side, triplet)` gives
    the decimals a number extra accepts and its current value as typed (`42`, `SRC`, `N5`), or
    nothing when the extra is not a number; `typedExtra(side, triplet, version, text)` gives the
    word and the cell the table will draw, or throws naming the field and range. Number boxes are
    the NRPN source, VAR and MCON extras; MCON reads digits up to 127 as a controller, above as an
    NRPN, `N5` as NRPN 5. I2C and the MIDI CC level are step 4's two-value editors.
55. **CALC/SKIP sentences** (nerd-core, architect, 2026-12-07): written as the photos space them
    ("Skip 2 rows if Row01<=1", "If VarA<100"); the threshold operand reads "Threshold" until the
    operand-editor photo shows the device's word; PASS reads "Pass {B} while {A} is on" (Appendix A
    and guide §4.2 disagree; device check in EDTEST.md); chained functions name the row above
    ("Scale RW0C to 61 key 0", field guide), a destination CALC names its chained value "SRC" (guide
    §4.2); DIV. reads "by (B * 0.1)", RNGE "Scale C into A..B"; MIN/MAX get
    long names that say more than the label.
56. **Folds: `listFolds`, Appendix A's ranges only** (user, 2026-12-08, nerd-core's proposal): a new
    core export `listFolds(side, field, context)` → `[{ name, first, last }]` or null (flat list);
    `choicesFor` is unchanged. It applies the "longer than the Destination base list" rule itself;
    entries outside every fold stay loose, in list order. Only ranges of 4 or more entries fold; a
    fold is named with Appendix A's line text ("TRS Midi Channel 1-16"). Lists Appendix A gives no
    ranges for (CALC 72, SKIP 96, VISU envelope/LFO 48, AUDI 23, GLOB screens 22 and functions 20)
    stay flat: scroll and type, no groups of our own. Operands keep `operandGroups`.
    Addendum (architect, 2026-12-08): CV16 "Envelope 1" (functions 2–6) and "LFO 1" (42–46) fold
    too (`tools/gen-tables/corrections.json`): Appendix A writes them line by line but 2–8 as ranges,
    so this completes its own pattern rather than adding a group of ours. Fold names stay Appendix A's
    line text, which differs between lists ("Variable A - P" / "Variable A-P"); normalising them is
    a later question (STATUS).
57. **Step 8 core interface** (architect, 2026-12-08, nerd-core's proposal, within Decision 44's
    list): `fieldHelp` reads "<half sentence> · <effect> [· scaling] [· note]" (Decision 43; parts
    without text are left out; an empty or unknown field reads as before), with an optional `row` to
    name a chained row; new `scalingOf(triplet)` (guide §11, our wording in a generator file);
    new `pickHelp(side, field, triplet, version, document)` and `operandHelp(code, document)` for the
    open picker (Decision 22). Note names and the CALC result (Decision 24, stateless functions only)
    in a second commit. `X` naming its SKIP (Decision 46) is the app's, from its skip analysis.
    As built (dc2c82f, ba48d27): `fieldHelp` and `pickHelp`/`operandHelp` take an optional row /
    `rowName`; `calcResult(side, triplet, document)` returns "104 with start values" or null and the
    app appends it (it also covers INC, DEC, P2NT, NT2P). Note names follow Appendix A's labels
    (C-0 = note 0, so 60 = C-5), which corrects the "C-3" example in Decision 24. Sentences for MIDI,
    CC, NRPN, variables and I2C are our wording; only NRPN is checked against a photo.
58. **Three step sizes for moving** (user, 2026-12-09, after the UC4 editor's pattern; replaces the
    Tab part of Decisions 8 and 50): the same three sizes everywhere.
    - **Item:** arrows (hjkl with the Vim setting) move one field or row in the table, one line,
      field or button in a side column. Geometric, nothing wraps.
    - **Group:** Tab / Shift+Tab move one group: in the table to the other half of the row (source ↔
      destination, row number first); in a side column one section (e.g. row info → actions →
      comment). Each group is one tab stop.
    - **Area:** Ctrl+←/→ (Vim: Ctrl+h/l) move between left column, table and right column.
    - Each area and group remembers its last item and returns there. Enter activates. Esc first
      cancels what is open, then returns to the table; it never moves focus otherwise. `{ }` and
      PageUp/PageDown stay 16 rows. The field picker's own walk (Tab = next field, Decision 14)
      stays. One focus look everywhere: a dashed accent outline.
    - The key table (keyTable.ts) holds every key; the `?` key help and the help line read it.
    - Details (nerd-ui, architect, 2026-12-09): macOS takes Ctrl+←/→ for Spaces unless turned off,
      so F6 / Shift+F6 move between areas too. Table groups: row number · source half ·
      destination half; Tab stops at the ends (the help line says so). Side-column groups:
      Selection: learn · source half · destination half · values (when folded) · warnings ·
      comment and colours · actions;
      Connections: input · filters · list; the tab bar is one group; Variables: tabs and Analyze · the 16
      lines; Log: heading (Undo/Redo) · toggles and ↓ × · list. The header, slot switch and menus
      stay on the browser's Tab. Roving tabindex (the remembered item 0, the rest −1). In a text box
      the arrows and Ctrl+←/→ stay with the text; Esc leaves the box first, a second Esc returns to
      the table. Built in four steps: focus helper with table and focus look, Selection, the other
      panels, key help. A column folded to a strip: F6 / Ctrl+←/→ open its drawer and focus
      in it; Esc closes it and returns to the table.
    - Step (a): fb78b9e, checked (Tab groups and their ends, each half remembers its field, F6 and
      Ctrl+←/→ between areas returning to the last item, Esc back to the table, dashed focus look,
      Tab in a mark stretches one field, the picker's Tab walk).
    - Step (b): b352569, checked (Selection groups in order, stops at the ends, arrows by position
      without wrap, each group returns to its last item, comment box Esc then Esc to the table, a
      folded column's drawer opens on Shift+F6 and closes on Esc or Ctrl+→, folded titles reachable).
    - Step (c): 7dbc807, checked (right column Variables tabs → lines → Log heading → toggles →
      list, stops at both ends; arrows through the toggles to ↓ ×; Log entries; a focused Uses line
      lights its rows; the Variables "tabs" group holds Analyze and the folded line's button).
      Seen once, not reproduced: ten quick ↓ on a Uses line moved the table cursor instead.
    - Step (d): 96092a7, checked (the key help names item, group and area, F6, the drawer, Esc).
      Decision 58 done.
59. **The picker fits its area; long names go to the help line** (user, 2026-12-13): the field picker
    never makes the table area scroll sideways or reach under a side column. Its width is the table
    area's at most (no `min-width` wider than that); each entry is one line, the label in full and the
    long name cut with "…" when it does not fit. The highlighted entry's full long name and effect
    are on the help line (pickHelp, Decision 22). The same for the operand editor's lists. Built:
    c0d0bf3, checked 2026-12-13 (CALC function picker and operand editor inside the table area, no
    sideways scroll, names cut with "…"). Found then: pickHelp leaves the name out (Decision 22's
    "never the name", written when the list showed it whole), so a cut name was nowhere whole and an
    entry without an effect text read "no description from XOR". Now (architect, 2026-12-13) the
    picker's help line starts with the long name when there is one (`MUL: Multiply 0.1 with overflow ·
    effect · scaling`); "no description from XOR" only after a name, when there is no effect text.
    References (variables, rows) keep their who-uses text. Done: eb45552, checked 2026-12-13 ("MUL:
    Multiply 0.1 with overflow · no description from XOR"). The empty entry keeps the plain text.
    Width (user, 2026-12-13): XOR's wording stays (no names of our own: 2679 names, 1167 over 24
    characters, the device shows the same line). The long-name column has one fixed width, about 28
    characters, in every list (field picker, operand lists), shorter only when the area is narrower;
    longer names end in "…" and are read whole on the help line. Built: 32c3b4e (picker box
    calc(35ch + 18px) for every list, the 46ch minimum dropped), checked 2026-12-13 (bases and CALC
    functions both 292px, "Write to a CV or MOD outp…"). Follow-up: 2a15f5b (operand lists'
    name column 28ch, group and fold names cut with "…"), checked 2026-12-13. Decision 59 done.
60. **A link to XOR's manual instead of "no description from XOR"** (user's wish, 2026-12-14; draft,
    grilling): where the help line has no effect text, it points to the matching description in
    https://xor.eu/manual/#mapping. Facts (architect, curl 2026-12-14): the manual has one anchor per
    base, none per function or extra: sources `#mapping-blk-1` CV … `-15` CTRL, destinations
    `#mapping-blk-16` CV … `-34` CALC (same order as Appendix A's base lists), each block starting
    with its base label; also `#mapping-mapping-sources-detailed` / `-destinations-detailed`. The
    numbers are positional and shift if XOR inserts a block.
    User, 2026-12-14 (relayed by the session "XOR-Hilfetext mit Manual-Link"): **F1** opens the manual
    at the current field (Q60.2), with Vim keys also **`gx`**; the link is on **every** help line about
    a base, function or extra, picker and cells (Q60.3); a **check script** in `tools/`, run by hand,
    not in `npm test` (Q60.5). Q60.4 as recommended (architect): `manualLink(side, base)` in `@/core`,
    `pickHelp` stays a string. The user asked whether XOR's manual repo could take per-function
    anchors. Found (architect, 2026-12-14): `XORElectronics/nerdSEQ_docs` holds only
    `nerdseq_manual_eng.odt` (last commit 370cb7b, 2026-10-19); the web page's ids (`mapping-blk-N`,
    `mapping-overview-t`) are not the ODT's bookmarks (`__RefHeading___Toc…`), so they come from a
    converter not in the repo, and a PR there cannot add web anchors. The web page does list each
    function as `<b class="term">MUL</b>` inside its base's block (CALC: 72 terms), so a text
    fragment (`#mapping-blk-11:~:text=MUL`) can reach the line without XOR; where the text does not
    match, the browser stays at the base's anchor. Some labels repeat (`MUL` twice in CALC).
    User, 2026-12-14 (this session): **per function by text fragment** (Q60.1a): the link is the
    base's anchor plus `:~:text=<label>` (percent-encoded) for a function or extra; no PR to XOR.
    **Inline** (Q60.1b): the help text ends in `· F1: XOR manual ↗`, which replaces "no description
    from XOR" (`MUL: Multiply 0.1 with overflow · F1: XOR manual ↗`). **The help line keeps its text
    while the mouse is on it** (Q60.2b), and while it carries a link **the whole line is the link**
    (hand pointer, a click anywhere but `?` opens the manual).
    Settled by the architect (2026-12-14): the core gets `manualLink(side, field, triplet, version)`
    → URL or null (null for an empty field, variables and rows, unknown words); a function or extra
    gets a fragment of its label plus the start of its own manual entry, as few words as make it
    unique on the page (`#mapping-blk-11:~:text=ADD%20%E2%86%92%20Adds%20the%20first`), taken from
    the base's own block, the first entry when a label repeats (MUL); destination CALC uses the
    source CALC block; not unique even with the whole line → the base's anchor alone (nerd-core,
    2026-12-14: a fragment searches the whole page from the top and ignores case, so a bare label
    like ADD or INC hits ordinary words earlier; label-only reached 242 of 318); an unknown base links to the side's `…-detailed` anchor. The anchors and the
    entry phrases are a generated file (`tools/gen-manual-links/`, `npm run gen:manual`, fetches
    https://xor.eu/manual/, matches each `mapping-blk-N` by its `mapcode` label, writes
    `core/tables/generated/manualLinks.ts` and prints what moved or went missing). Run by hand; a
    changed file in `git diff` is the check; `npm test` stays offline. `pickHelp` and `fieldHelp`
    stay strings; where `manualLink` gives a URL they leave out "no description from XOR", and the app
    adds the `· F1: XOR manual ↗` ending. The manual opens in a new tab (`noopener`). F1 and, with Vim
    keys, `gx` (key table, so the `?` help lists them) open it for the field under the cursor, or for
    the highlighted entry in an open picker.
    Step 11 built (228da68), browser-checked 2026-12-14 (picker CALC → its block, MUL / MUL! / SUB
    land on their line, destination CALC in the source block, click on the line keeps the picker
    open, `----` has no ending, `?` lists F1 and `gx`). Follow-ups (user, 2026-12-14): F1 is the main
    way; in the picker only F1 (`gx` types into the filter). **Right-angle path**: moving the mouse
    onto a place with no help text (the space beside the rows, gaps) keeps the last text instead of
    falling back; only another item with a help text, or a keyboard move, changes it; so the mouse
    leaves an item sideways, then goes down to the line. Architect: the Selection panel's field lines
    (RowHalf) get the ending too ("every help line"); the operand editor's line keeps none (it is
    about an operand; F1 there opens the field).
    Built 0e5c17f, browser-checked 2026-12-14 (picker entry → sideways → down: text kept, click opens
    DIV.; a cell hover changes it; an arrow key brings back the cursor's text; Selection panel lines
    end in the hint). Limit: left of the source base is the row number, which has its own help, and
    F1 opens the cursor's field even when the line shows a hovered one.
    User, 2026-12-14, after trying it (replaces "the whole line is the link"): **only the
    `F1: XOR manual ↗` part is the link**, drawn in `--accent` (yellow, as the other clickable
    controls), hand pointer and underline on hover; the rest of the line is plain text again. **While
    a picker or editor is open, the table's cells are empty space** for the help line (no hover text),
    so the mouse can go straight down from the picker to the link; the open editor itself and the
    side columns keep their help. The ending reads `· XOR manual ↗ (F1 for details)` (user,
    2026-12-14): `XOR manual ↗` is the link, the bracket plain text. Step 12: built 1139f13, 3669dea, e826dce (wording);
    browser-checked 2026-12-14 (picker open, mouse straight down over the cells: text kept; plain
    part does nothing; the link opens MUL, picker stays open; after Esc cells speak again). Decision
    60 done.
61. **The manual's short text on the help line** (user, 2026-12-14, after Decision 60): where XOR's web
    manual has an entry for the field (the same entries Decision 60 links to), the help line shows
    that entry's text after the name, in place of Appendix A's effect text; Appendix A's text stays
    where the manual has none. The link always follows (`· XOR manual ↗ (F1 for details)`). Short
    means at most 80 characters (user; 409 of 496 entries are under 120, about 350 under 80): the
    whole entry, else its first sentence if that fits, else no text and only the link. The text is
    the part after `→`, whitespace collapsed (`MUL Multiply · Multiply Operand Y with Operand Z. No
    overflow. · XOR manual ↗ (F1 for details)`). Architect: `npm run gen:manual` stores the text
    beside each entry's phrase in `manualLinks.ts`; `pickHelp` / `fieldHelp` choose the text; no new
    public function. Entries written as ranges (`CV1 .. CV6`) stay without text for now (STATUS
    idea). Settled with nerd-core (architect, 2026-12-14): a label with two different long names in
    one base (GLOB `SCAL`, `RSET`, the `… Screen` labels) gets no manual text and no text fragment
    (its base's anchor alone), since the first entry is often the other meaning; a manual text that
    only repeats the long name is not shown; EVRY keeps Appendix A's text (the manual says "a pulse
    every x milliseconds", Appendix A "1 on one execution out of every B"; a named exclusion in the
    generator, STATUS needs-info). After review (nerd-reviewer, architect, 2026-12-14): a first
    sentence stands in only where Appendix A has no effect text (cut, the manual says less than
    Appendix A: CURV, SHFT, PLSE, TICK, SQRW, CDIV, PROB); a text that starts in lower case or points
    elsewhere ("see below", "Same as XXMP.", "Another variation of XXMP.") is dropped; "Operand Y"
    / "Operand Z" become "operand A" / "operand B" (GLOSSARY: Operand). Step 13: built 2a97c80,
    browser-checked 2026-12-14 (MUL "Multiply operand A with operand B. No overflow.", LFLP keeps
    Appendix A's text). Result today: 403 labels with a link, 306 with a manual text, and every one
    of them fills a place where Appendix A has no effect text; where Appendix A has one, the manual's
    entry is long, cut or excluded. The rule "manual first" stays in the code for a later manual.
    Decision 61 done.
62. **The picker's footer is one line** (user, 2026-12-14): `Shift+Backspace → Clear` leaves the
    footer; the `----` entry's line reads `----  (clear)`, the bracket in dim grey (user: just a
    hint; the key stays in the `?` key help); the footer keeps `Enter → Set · Esc → Abort` on one
    line. Step 14: built 739983b, browser-checked 2026-12-14 (base and MIDI function pickers). Done.
34. **Command mode** (`:` as in vim, e.g. register commands) is an idea for later (STATUS Ideas), not
    this plan.

Manual facts (architect, 2026-12-07, https://xor.eu/manual §28): CALC/SKIP extras: "the left 2 digits
define the first operand and the last two digits on the right define the second operand. This is
indicated with a '|' between the operands"; for I2C (address + port, "one 4 digit hex value") and
MIDI CC pulse mode (example `0A01`) the manual states no divider. The Mapping Selector "shows a small
editor for the two operands instead of a list — Constant, Threshold, Variable or Row for each side"
(our operand editor's categories). MIDI CC pulse mode is toggled with `SHIFT+CURSOR UP` on the device.
UP/DOWN page by 16 steps.

## Open questions

None. Device photos of the operand editor and of mark mode may refine details; the steps that
depend on them say so.

## Steps

Written by `/to-tickets` (user approved, 2026-12-07). Each step: nerd-core adds its core function with
vitest tests through `@/core`, nerd-ui builds the app part, nerd-reviewer reviews, the architect
checks it in the browser. Steps 1, 6 and 0012's step 1 can run beside steps 2–5.

1. **Cells as the device draws them; cursor and movement** — nerd-core, nerd-ui · blocked by: none ·
   `cellText` (Decision 44): every cell shows the device text (`VA|64`, `14|7F`, `3101`, `# 21`,
   `1234`, inverted constants, `F?9`, `----`), monospace, fixed width, no column headers (Decisions
   3–6, 13, 32, 36). A cursor block over the fields and the row number; arrows, Tab/Shift+Tab move it,
   PageUp/PageDown jump 16 rows; with Settings → "Vim keys" on (Decision 47, off by default) also
   `hjkl`, `gg`/`G`, `0`/`$`, `{`/`}`. The cursor row stays fully above the help line. One key table
   from the start (Decision 31). Until steps 2–5 replace them, Enter or a click opens today's control
   for that field in a small popup, so editing keeps working. The help line keeps 0003's texts.
   Browser: every EDTEST row reads as on the device photos; every key moves as listed; vim keys only
   with the setting on.
2. **Field picker for base and function** — nerd-core, nerd-ui · blocked by: 1 · setting a field in the
   core (a changed base clears function and extra; the same value changes nothing). The field picker
   (Decisions 2, 14, 17, 36): title and position, "LABEL  long name", typing filters, `----` first,
   the walk base → function → extra, Esc keeps, Shift+Tab / Left steps back, footer with the keys;
   Shift+Backspace / Shift+Delete clears (on the row number: the row); locked slot read-only
   (Decision 15).
3. **Extras: lists and numbers** — nerd-core, nerd-ui · blocked by: 2 · list extras in the field
   picker; number extras in the number box: decimal, "dec" in the box, ghost "64 → hex 40", help line
   wording, out of range refused with a notice (Decisions 16, 30, 42). The VAR slider and the NRPN
   box go.
4. **I2C and MIDI CC editors** — nerd-core, nerd-ui · blocked by: 3 · the two values side by side,
   "Clear", stays open until Esc or both entered (Decisions 25, 26, 38); Ctrl+Shift+Up/Down switch a
   MIDI CC source between level and event (Decision 33). The Dual and MIDI CC destination controls go.
5. **CALC/SKIP operand editor with its sentence** — nerd-core, nerd-ui · blocked by: 4 · sentence
   patterns for CALC and SKIP in the generator (Decision 45), the operand group names Variables /
   Rows / Nerd menu / Constants and the threshold's help in the core; the editor with columns A and B
   and the sentence under them (Decisions 9, 21, 26). The packed-extra component goes.
6. **Stepping like the encoder** — nerd-core, nerd-ui · blocked by: 1 · `stepField`: Shift+arrows
   (two values: Up/Down the first, Left/Right the second; one value: Left/Right 1, Up/Down 16),
   `+`/`-` and Shift for 16, with Vim keys `H J K L` (Decisions 39, 48); stepping a base clears like a
   pick; a run of steps on one field is one undo entry; `u` / `U` with Vim keys.
7. **Folding long lists** — nerd-core, nerd-ui · blocked by: 2, 5 · the generator adds Appendix A's
   ranges per list; lists longer than the Destination base list fold, the current value's range open,
   typing searches all; the operand categories fold the same way (Decisions 21, 23).
8. **The help line speaks the device** — nerd-core, nerd-ui · blocked by: 5 · `halfSentence` for every
   base, first on the help line (Decision 43); inside an open picker the effect text, a destination's
   scaling (guide §11, a new generated column), who uses a variable, what a row does, a constant in
   both forms, "no description from XOR" (Decision 22); note names and the CALC result from start
   values (Decision 24); `X` names its SKIP (Decision 46).
9. **`?` key help and clean-up** — nerd-ui · blocked by: 6, 7 · the key help overlay from the key
   table, vim keys only with the setting on (Decisions 31, 47); the last browser lists, extra
   components and popups from step 1 removed; no `title` left.

10. **Manual link (Decision 60)** — nerd-core · blocked by: none · `tools/gen-manual-links/` and
    `npm run gen:manual` → `core/tables/generated/manualLinks.ts`; `manualLink(side, field, triplet,
    version)` in `@/core`; `pickHelp` / `fieldHelp` drop "no description from XOR" where a link
    exists. Tests offline (the generated file, a few bases and functions, an ambiguous label, empty
    and reference fields → null).
    Built: 414 of 3175 function and extra labels have a fragment, 196 of them functions (of 1385).
    The manual's labels mostly match Appendix A's where it names one value per entry; it writes many
    runs as one term (`IN1,IN2, IN3, IN4`, `CV1 .. CV6`, `TR1..TR6`) and `MUL:` as a second `MUL`
    (likewise `DIV:`), so those open at the base; 13 entries have no unique text.
11. **Manual link in the help line** — nerd-ui · blocked by: 10 · the `· F1: XOR manual ↗` ending on
    every help line about a base, function or extra (picker and cells); the line holds its text while
    the mouse is on it; the whole line (but `?`) opens the manual then, hand pointer; F1 and Vim `gx`
    in the key table. Browser: CALC MUL in the picker → F1 lands on MUL in the manual; a base → its
    block; move the mouse from a cell down to the line → text stays, click opens; `----`, a variable
    → no ending; `?` help lists F1 / `gx`.

12. **Manual link: only the link clicks; the table is quiet under a picker** — nerd-ui · blocked
    by: 11 · Decision 60's 2026-12-14 follow-up. Browser: the ending `· XOR manual ↗ (F1 for details)`, `XOR manual ↗` yellow, the rest plain, a click
    on the plain part does nothing, on the link opens the manual; picker open → mouse straight down
    over the table's cells → the picker's text stays, click the link.

13. **The manual's short text** — nerd-core · blocked by: 10 · Decision 61: the generator stores
    each entry's text; `pickHelp` / `fieldHelp` show it (≤ 80 characters, else the first sentence,
    else none) instead of Appendix A's effect text. Tests offline. Browser: CALC MUL in the picker
    and on a cell reads the manual's text; a field with a long entry shows only the link.

14. **One-line picker footer** — nerd-ui · blocked by: none · Decision 62. Browser: the footer is
    one line; the `----` line reads `----  (clear)` in dim grey; the operand lists unchanged unless
    they carry the same footer.

## Out of scope

The row detail and the panels (0005); the Assign flow (ticket 11); the xor.eu restyle; per-entry help
in the browser's lists (they go).
