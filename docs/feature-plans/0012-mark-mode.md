# 0012 — Mark mode

_Stage: grilled and specified (2026-12-07, with 0004's prototype and `/to-spec`); built after 0004's
display and field picker steps._
_Owner: nerd-ui (keys, mouse, the mark), nerd-core (block copy, insert and delete with row
renumbering) · Depends on: 0004 (cells as cursor stops)_

## Problem

The editor selects whole rows only (Shift/Ctrl-click on row numbers, the selection toolbar). The
NerdSEQ marks a block of cells and copies, pastes, inserts, empties or deletes it with a few buttons;
a user who knows the device, or vim, can't work the same way in the editor.

## Design

**Mark mode** as on the NerdSEQ's mapping screen (manual: "Mappings have a regular Mark / Copy /
Paste, just like the sequencer and the pattern screen"; the pattern screen's section describes the
buttons), with vim keys beside the device's. A **mark** (GLOSSARY) is a rectangle of cells; a **row
mark** takes whole rows. It replaces today's row selection; the selection toolbar's actions (colour,
comments) work on the marked rows.

### Solution

Shift+M or `v` starts a mark at the cursor, `V` (or the row number) a row mark; the arrows, `hjkl`,
`gg`/`G`, `0`/`$`, `{`/`}` stretch it; the table's border changes colour and the marked cells are
tinted; the help line shows the mark's size and keys. `y` or Shift+M copies and ends, Esc ends
without copying. `p` / Ctrl/⌘+V paste over at the cursor's row, `P` / Ctrl/⌘+Shift+V insert (rows
below move down), `x` / Shift+Backspace empty the mark, `d` / Ctrl/⌘+Shift+Backspace delete its
rows (rows below move up); empty and delete also copy. Row references follow inserted and deleted
rows. `+`/`-` and Shift+arrows step every marked value. With the mouse: click, then Shift+click or
drag. Each action is one undo step.

### User stories

1. As a NerdSEQ user, I want to start a mark with the device's key (Shift+M), so that marking works
   as on the device.
2. As a vim user, I want `v` and `V` to start a mark and a row mark, so that I mark as in vim.
3. As a NerdSEQ user, I want the mark to be a rectangle of fields across rows, so that I can copy a
   column of sources or destinations.
4. As a NerdSEQ user, I want a row mark from the row number column, so that whole rows (with colour
   and comment) are easy to take.
5. As a NerdSEQ user, I want the table border to change colour and the marked cells tinted, so that
   I always know I am in mark mode, as the device shows it.
6. As a NerdSEQ user, I want every movement key (arrows, `hjkl`, `gg`/`G`, `0`/`$`, `{`/`}`,
   PageUp/PageDown) to stretch the mark, so that large marks are quick.
7. As a NerdSEQ user, I want `y` (or Shift+M again) to copy and end, so that I confirm the copy.
8. As a NerdSEQ user, I want Esc to end without copying, so that I can back out.
9. As a NerdSEQ user, I want `p` / Ctrl/⌘+V to paste over at the cursor's row, so that I can repeat
   a block.
10. As a NerdSEQ user, I want a block to land in its own columns whatever column the cursor is in,
    with the help line saying so, so that sources never land in destination fields.
11. As a NerdSEQ user, I want `P` / Ctrl/⌘+Shift+V to insert the block and push the rows below
    down, so that I can make room as with `SHIFT+DOWN+COPY`.
12. As a NerdSEQ user, I want `x` / Shift+Backspace to empty the mark and keep it on the clipboard,
    so that empty works as cut.
13. As a NerdSEQ user, I want `d` / Ctrl/⌘+Shift+Backspace to delete the marked rows and pull the
    rows below up, also copying them, as with `SHIFT+UP+DELETE`.
14. As a NerdSEQ user, I want insert and delete to move whole rows even when the mark covers only
    some fields, with the help line saying so, so that sources and destinations stay paired.
15. As a NerdSEQ user, I want row references (CALC/SKIP operands, VAR rows, "from row") to follow
    inserted and deleted rows, so that the mapping keeps working, as the device renumbers them.
16. As a NerdSEQ user, I want a reference to a deleted row kept with a warning on the help line and
    in the log, so that I can check it by hand.
17. As a NerdSEQ user, I want a paste or insert that doesn't fit before row 45 refused with a notice,
    so that no row falls off the end.
18. As a NerdSEQ user, I want `+`/`-` and Shift+arrows to step every marked value as one undo step,
    with empty and unknown values left alone, as with `SHIFT+OK+arrows`.
19. As a NerdSEQ user, I want each paste, insert, empty, delete and block step to be one undo entry,
    so that one Ctrl+Z (or `u`) takes it back.
20. As a mouse user, I want click then Shift+click, or a drag, to mark the rectangle between, and
    Shift+click on two row numbers to mark rows, so that I can mark without keys.
21. As a NerdSEQ user, I want row colours and comments to go with whole rows, so that annotations
    stay on their rows.
22. As a NerdSEQ user, I want the selection toolbar's colour and comment actions to work on the
    marked rows, so that I don't lose them.
23. As a NerdSEQ user with a locked slot, I want marking and copying allowed and every change refused
    with "Slot is locked", so that I can still copy from a locked slot.

### Implementation decisions

- **Block operations in the core** (user, 2026-12-07, 0004 Decision 44): `copyBlock`, `pasteBlock`
  (over / insert), `emptyBlock`, `deleteRows` at the front door, on the mapping and its annotations:
  they return the new rows plus warnings; row references are renumbered with the reference list
  (`moveRowReferences`); a reference to a deleted row stays and is listed in the warnings (Decision
  9); a paste or insert that doesn't fit before row 45 throws an error naming the counts; insert
  refuses when the rows it would push off the end are not empty (architect, from the prototype).
  A mark spanning all six fields is whole rows.
- **The mark in the app**: a rectangle in field units (a two-value extra is one field); the clipboard
  holds the block with its columns; today's row selection (Shift/Ctrl-click) and `useClipboard`'s
  row / source / destination copy are replaced by the mark, the selection toolbar's colour and
  comment actions read the marked rows.
- **Keys** come from 0004's one key table; letters read from the key value plus `shiftKey`.
- **Undo**: each block action is one command; the existing batch command is the prior art.

### Testing decisions

- One seam: the block operations at `@/core`, vitest, mappings built in memory: paste over and insert
  at a row, empty, delete; renumbering of every reference kind on insert and delete; a reference to a
  deleted row kept and warned; past row 45 refused; insert with non-empty rows at the end refused;
  annotations moving with rows. Prior art: `importMapping.test.ts` (block import, references).
- Marking, the keys, the mouse and the visuals are checked in the browser by the architect.

### Further notes

- Device checks still open (EDTEST.md): what the device does with a reference to a deleted row, and
  with an insert or delete of a mark that covers only some fields; mark mode photos. The editor
  follows the device once known.

Device facts (manual, pattern screen): `SHIFT+MARK` starts (the screen border changes colour), the
cursor stretches the block, `SHIFT+MARK` again copies it and ends; `SHIFT+COPY` pastes over,
`SHIFT+DOWN+COPY` inserts and pushes rows down; `SHIFT+DELETE` empties, `SHIFT+UP+DELETE` deletes and
pulls rows up, both also copy (cut); `SHIFT+OK+arrows` change every marked value; copying only between
matching columns. The mapping guide: the device renumbers row numbers inside operands when rows are
inserted or deleted.

## Decisions

User, 2026-12-07, grilling (0004 round 6, Q23–Q29):

1. **Its own plan** (Q23): mark mode replaces today's row selection and the selection toolbar's
   row picking; grilled now, prototyped with 0004, built after 0004's display and field picker steps.
2. **A mark is a rectangle of cells** (Q24): any rows, any fields. A **row mark** takes whole rows:
   from the row number column, or Shift+V (vim's visual line mode). Ctrl-click on single rows goes
   (the device has no gaps in a mark). Row colours and comments go with whole rows.
3. **Keys** (Q25): device keys and vim keys side by side, always on (single letters do nothing else in
   the table):

   | Device | Editor | Vim |
   |---|---|---|
   | `SHIFT+MARK` start | Shift+M | `v` (mark), `V` (row mark) |
   | move | arrows | `h` `j` `k` `l` |
   | `SHIFT+MARK` again: copy, end | Shift+M | `y` |
   | `SHIFT+COPY` paste over | Ctrl/⌘+V | `p` |
   | `SHIFT+DOWN+COPY` insert | Ctrl/⌘+Shift+V | `P` |
   | `SHIFT+DELETE` empty (cut) | Shift+Backspace, Ctrl/⌘+X | `x` |
   | `SHIFT+UP+DELETE` delete, rows move up (cut) | Ctrl/⌘+Shift+Backspace | `d` |
   | — | Esc ends without copying | Esc |

   The vim column works only with Settings → "Vim keys" on (0004 Decision 47, 2026-12-07).
   Ctrl/⌘+C copies as usual. `y` is the user's acknowledgement step: it copies and ends, like the
   device's second `SHIFT+MARK`. The table's border changes colour in mark mode. (The user turns off
   the Vimium browser extension for the editor; hjkl are for users coming from vim.)
4. **Mouse** (Q26): click a cell, Shift+click another: the rectangle between is marked; dragging
   marks too; Shift+click on two row numbers marks whole rows.
5. **A block keeps its columns** (Q27): only the row it lands on is chosen; with the cursor in
   another column the block still lands in its own columns and the help line says so; a paste past
   row 45 is refused with a notice.
6. **Insert and delete renumber rows** (Q28): every row reference moves, as the device does, in one
   undo step (the core's `moveRowReferences`).
7. **Stepping a block** (Q29): `+`/`-` (Shift: 16) on a mark step every marked value, one undo entry;
   empty and unknown values stay.

8. **`gg` and `G`** (user, 2026-12-07, after the prototype): `gg` jumps to row 00, `G` to row 45,
   keeping the column; inside a mark they stretch it. The same keys work outside mark mode.

User, 2026-12-07, after the prototype (Q30, Q31, keys):

9. **Deleting a row another row reads** (Q30): the operand keeps its number; the help line and the
   log warn ("Row 01 read row 00, which was deleted; check it by hand"), the rule of a block import
   (0010 Decision 5). The manual only says row numbers "will be automatically corrected when rows
   are shifted up or down, if necessary"; the device check (EDTEST) settles it, then the editor
   follows the device.
10. **Insert and delete move whole rows** (Q31), also when the mark covers only some fields; the help
    line says so; paste over (`p`) and empty (`x`) stay field by field. The manual supports it: a
    marked block is exported as "the marked rows (with all of their columns)", and the only insert
    and delete it describes are whole rows.
11. **`0` and `$`** jump to the first and last field of the row (vim); in a mark they stretch it.
12. **`u` undoes, `U` redoes** (vim keys; Ctrl/⌘+Z and the Log panel stay).
13. **Block details from step 1** (nerd-core, reviewer, architect, 2026-12-07): paste over writes
    field by field, without 0004 Decision 51's clearing and without renumbering row references;
    words 6–9 of a row stay the landing row's; emptying a whole row drops its comment and colour.
    Emptying a base or function also clears the fields after it in that half (as 0004 Decision 51),
    while a cut copies only the marked fields, so cutting a function column and pasting it back
    loses the extras; undo restores them. Kept for now; the device check (EDTEST.md, mark mode)
    decides.

Manual facts (architect, 2026-12-07, https://xor.eu/manual §28 and the local manual): `SHIFT+DELETE`
"will clear the current field (and the additional parameter fields)"; `SHIFT+UP+DELETE` deletes the
row, rows below move up; `SHIFT+DOWN+DELETE` inserts an empty row; the device has no keys for the
first/last row or field.
14. **Ctrl/⌘+X empties a mark** (architect, 2026-12-08, nerd-ui's question): the desktop cut key does
    what Shift+Backspace does (copy the marked fields, then empty them, one undo step).
15. **Insert and delete leave relative counts and copied references alone** (architect, 2026-12-08,
    from the step 2 review; to be confirmed by the EDTEST mark check): inserted rows keep their own
    row references as copied, as paste over does (Decision 13); relative row counts (SKIP n rows,
    CTRL/XSHT blocks) are not adjusted by an insert or delete, so a block that spans the change covers
    different rows afterwards. Only absolute row references are renumbered (Decision 6). If the device
    adjusts either, we follow it; a warning for a spanning SKIP/CTRL block may come later (STATUS).

16. **What gives way in step 3** (architect, 2026-12-08, nerd-ui's questions): a plain click on a row
    number still selects the row and opens its detail with the comment (the only way to the comment);
    Shift+click on a second row number makes a row mark; Ctrl-click goes (Decision 2). The Selection
    panel's actions work on the mark, else on the one selected row: Copy, Paste, Colour, Deselect
    stay; Cut and Clear become "Empty"; "Insert" and "Delete" are added for mouse users. Move Up /
    Move Down stay, on the marked or selected rows. The row detail's Copy/Paste Source and
    Destination buttons go (mark the fields, then Copy/Paste). Settings → Paste auto-advance goes
    with the old paste. MIDI learn auto-advance and the Log panel's jump to a row still select the
    row. Stepping a mark loops the core's `stepField` over the marked fields as one undo step; no new
    core function unless a field needs one.

17. **A partial mark inserts and deletes whole rows** (user, 2026-12-09): Decision 10 stays.
18. **Stepping a mark steps only its extras** (user, 2026-12-09, from the branch review): in a mark of
    more than one field, `+`/`-` and Shift+arrows step the extras only; bases and functions stay (a
    stepped base would clear its row's function and extra, Decision 51). One field under the cursor
    steps as before (0004 Decision 53).
19. **`dd` and `yy` act on the cursor row** (user, 2026-12-09; Vim keys only): outside a mark, `dd`
    empties the cursor's whole row and `yy` copies it, wherever the cursor is in the row. `dd` copies
    the row first, as Ctrl/⌘+X does (Decision 14; architect). Inside a mark, `d` and `y` stay as in
    Decision 3 (delete the marked rows; copy and end). A single `d` outside a mark does nothing; a
    single `y` with a selected row copies it at once (architect, 2026-12-09, from nerd-ui).

20. **A six-field mark is a row mark** (user, 2026-12-09): the device does not tell them apart, so
    a mark over all six fields of its rows takes comments and colours along (copy, paste, empty), as
    a row mark does. Replaces the architect's recommendation (only row marks carry them).
21. **Delete never moves rows** (user, 2026-12-09): Delete empties the marked rows (whole rows,
    Decision 17, with comment and colour) and warns for every row that reads a deleted row; no row
    moves and no reference changes. Moving rows is a separate action (Move up/down, Insert). A
    command that deletes and closes the gap may come later with command mode. Replaces Decision 6
    and Decision 9 for Delete; Insert still moves the rows below down and renumbers (Decision 6).
    Note: the manual says SHIFT+UP+DELETE moves the rows below up; the editor deliberately differs.

22. **Actions fall back to the cursor row** (plan 0005 story 14, 2026-12-09): the Selection panel's
    actions take the mark, else the selected row, else the cursor row; replaces Decision 16's "else
    the selected row".

23. **One action, "Clear"** (user, 2026-12-10): Empty and Delete merge, since Delete no longer moves
    rows (Decision 21). Clear empties what it acts on (mark, else selected row, else cursor row);
    whole rows lose comment and colour too; it warns for every row that reads a cleared row. The
    button names its target: "Clear row 4", "Clear rows 4–7", "Clear fields". Keys `x`, `dd`,
    Delete / Backspace, Ctrl/⌘+Shift+Backspace all clear; key help, help line and Log say "Clear"
    ("Clear rows 4–7"). "Delete" stays free for command mode's delete-and-close-the-gap (plan 0013).
    Replaces "empty" and "delete rows" in Decisions 17 and 21 for the user-facing words; the core's
    `emptyBlock` / `deleteRows` may stay as they are. Done: c6b90f3, checked (Clear row 4, Log
    "Clear row 4", one undo restores the table and the row colour). Clear still copies first, like Cut (user, 2026-12-09: keep it, as Vim's `x` and `dd`).

24. **No selected row, no row-number cursor stop** (user, 2026-12-10): the cursor moves over the six
    fields only (← from the source base stops there); a click on a row number marks that row (as `V`),
    Shift+click or a drag extends it; the Selection panel shows the mark, else the cursor row
    ("Deselect" becomes "End mark"); a click on a problem or a row badge moves the cursor to the row.
    The row number keeps its `!`, colour and help line (Q2). Replaces the selected row of Decisions
    16 and 22 and plan 0004's row-number stop. Done: 182fd1d, checked 2026-12-10 (← stops at the source
    base, → wraps, Tab source ↔ destination, a row-number click marks the row, Esc ends it, a problem
    click moves the cursor).

25. **A click beside the rows ends the mark** (user, 2026-12-11): a press in the table area's empty
    space, left or right of the rows or below the last one, ends the mark as Esc does ("Mark ended").
    It marks nothing new, moves no cursor, opens no picker or menu and copies nothing. A press on a
    cell or a row number keeps its meaning (Decisions 4, 24); without a mark the empty area does
    nothing. Done: 5edee29, checked 2026-12-11 (left, right margin, drag mark, right-click keeps
    the mark, a cell click and a row-number click as before, narrow window)); without a mark the press keeps
    focus on the cursor cell: b63bdf3, checked (arrows go on; an open picker still closes).

26. **No "End mark" button** (user, 2026-12-13): the Selection panel's actions lose "End mark"; a
    click beside the rows (Decision 25) or Esc ends the mark. The Esc key and its key-help line stay.
    Built: 0b1e234; browser check pending (Claude in Chrome not connected, 2026-12-13).

## Open questions

None.

## Steps

Written by `/to-tickets` (user approved, 2026-12-07), numbered after 0004's nine (0004's list is
steps 1–9; these are 10–13 of the same breakdown).

1. **Mark, copy, paste over, empty** (10) — nerd-core, nerd-ui · blocked by: 0004 step 1 ·
   `copyBlock`, `pasteBlock` (over), `emptyBlock` with tests; Shift+M, Esc and with Vim keys `v`, `V`,
   `y`, `p`, `x`; Ctrl/⌘+C/V, Shift+Backspace; border colour, tinted cells, the help line's mark
   size and keys; a block keeps its columns (Decision 5); past row 45 refused.
2. **Insert and delete rows with renumbering** (11) — nerd-core, nerd-ui · blocked by: 1 ·
   `pasteBlock` (insert), `deleteRows`: whole rows (Decision 10), row references renumbered (Decision
   6), a reference to a deleted row kept and warned (Decision 9), insert refused when rows in use
   would fall off the end; Ctrl/⌘+Shift+V, Ctrl/⌘+Shift+Backspace, with Vim keys `P`, `d`;
   annotations move with their rows.
3. **Mouse, stepping a mark, the mark replaces the row selection** (12) — nerd-ui · blocked by: 1,
   0004 step 6 · click + Shift+click and drag (Decision 4); `+`/`-` and Shift+arrows step every marked
   value as one undo step (Decision 7); today's Shift/Ctrl-click row selection and the row / source /
   destination copy give way to the mark; the selection toolbar's colour and comment actions work on
   the marked rows; locked slot: marking and copying allowed, changes refused.
4. **Follow the device checks** (13) — nerd-core, nerd-ui · blocked by: 2, 0004 step 5, the user's
   device checks (EDTEST.md) · adjust the deleted-row rule, a partial-mark insert/delete and the
   operand editor to what the device does.

## Out of scope

Partial mapping files from a marked block ("Export Part", 0011); the layout of the selection toolbar
(0005).
