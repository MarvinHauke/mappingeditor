# 0010 — Block import merges variables

_Stage: built (2026-12-06: both steps, browser-checked)._
_Owner: nerd-core (merge in the core), nerd-ui (dialog, messages) · Depends on: 0001 (import as a
core function, Decision 16), 0002 (tables)_

## Problem

A block import takes rows from another file, but those rows' variables collide with the variables
the mapping already uses: today the import overwrites all 16 variables, so the existing rows break.
Row numbers inside the imported rows (a CALC operand "row 12") also keep pointing at the old place.

## Design

### Solution

A block import brings its variables along without breaking the mapping it lands in. Every variable
the imported rows use keeps its letter when that letter is free in the mapping; a letter already in
use moves to the first free letter, its start value with it, and the imported rows are changed to
match. Row references inside the imported rows move with the rows. The user sees the moves in a toast
and the log ("Variables moved: A → E, B → F"), and one undo takes the whole import back, variables
included. When there are not enough free letters, nothing is imported and the toast says why.

### User stories

1. As a NerdSEQ user, I want to import a block of rows that uses variables into a mapping that uses
   the same letters, so that both parts keep working.
2. As a NerdSEQ user, I want a variable the imported rows use to keep its letter when that letter is
   free, so that the block reads as it did in its own file.
3. As a NerdSEQ user, I want a moved variable's start value to move with it, so that the block starts
   as it did in its own file.
4. As a NerdSEQ user, I want a variable used by the imported rows that keeps its letter to bring its
   start value too, so that the block starts as it did.
5. As a NerdSEQ user, I want every kind of variable reference moved (Variable source, SETV, CALC and
   SKIP operands on both sides, track / automator / envelope selected by variable, encoder step size),
   so that no reference is left behind.
6. As a NerdSEQ user, I want row references inside the imported rows to move with the rows, so that a
   CALC reading "row 12" of the block still reads the same row after the block lands at row 30.
7. As a NerdSEQ user, I want a warning for a reference to a row that was not imported, so that I can
   check it by hand.
8. As a NerdSEQ user, I want to see which variables moved, in a toast and in the log, so that I know
   what changed.
9. As a NerdSEQ user, I want the import refused with a clear reason when there are not enough free
   letters ("needs 5 free variables, 3 are free"), so that nothing is half done.
10. As a NerdSEQ user, I want one undo to take back the whole import, variables included.
11. As a NerdSEQ user, I want a whole-file import into an empty slot to stay as it is: all 16
    variables unchanged.
12. As a NerdSEQ user, I want the rows the import overwrites not to count as using a variable, so that
    replacing a block frees its letters.

### Implementation decisions

- The merge lives in the core's `importMapping` (0001 Decision 16); the app only shows its result.
- References come from the core's reference list (`references.ts`, checked against the generated
  tables by `references.test.ts`), not a hand list: the same list renames variables and moves rows.
  A variable rename sits beside `moveRowReferences` and goes through the same fields.
- The result says which variables moved (Decision 8); the app turns that into the toast and the log.
- Not enough free letters: `importMapping` throws an error with the message of Decision 3; the app
  already shows a thrown import error as a toast and imports nothing.
- `ImportMappingCommand` already stores the whole mapping before and after, variables included, so
  undo needs no change.
- The warning of Decision 6 (the stopgap) and the "row numbers were not shifted" warning go; the
  warning for a reference to a row outside the block stays.

### Testing decisions

- One seam: `importMapping` through the front door (`@/core`), in `importMapping.test.ts`, with
  mappings built in memory: file in, result out, compare rows and variables. No test of the private
  helpers.
- Cases: a free letter kept with its start value; a taken letter moved with its start value; every
  reference kind renamed (one row per kind); two imported variables where the first free letter is
  one the block itself uses; a variable used only by overwritten rows counts as free; too few free
  letters throws and names both counts; row references inside the block shift, outside stay with a
  warning; whole-file import unchanged.
- The app step is checked in the browser by the architect.

## Decisions

All user, 2026-12-04 (architect's grill round, answered "yes to all"):

1. **In use** means: any row of the mapping reads or writes the variable, or its start value is
   not 0.
2. **Always move on a conflict**, also when two mappings were meant to share a variable; the moves
   are listed in the log and a toast ("A → E, B → F").
3. **Not enough free letters**: the import does not run and says how many are needed and free
   ("needs 5 free variables, 3 are free").
4. **Start values** go with the variable to its new letter.
5. **Row references** inside the imported rows shift with the rows; a reference to a row that was
   not imported stays as it is, with a warning.
6. **Until this plan is built**, a block import leaves the mapping's variables alone and warns when
   the imported rows use variables (0001 step 4).
7. **A whole-file import** into an empty slot takes the 16 variables unchanged; nothing to merge.

Architect, 2026-12-06 (`/to-spec`; small rules the grill left open):

8. **The result names the moves** (core interface; user said yes, 2026-12-06, grilling 0003 round 2 Q0): `ImportResult` gets
   `renames: { from: number; to: number }[]` (variables 0–15 for A–P, empty when nothing moved).
   Too few free letters throws an error with the message of Decision 3.
9. **Free letter** = not used by any row the mapping keeps after the import (the overwritten rows do
   not count) and start value 0, and not used by the imported rows. Moves take the free letters in
   order A → P, the imported variables in order A → P.
10. **Start values**: every variable the imported rows use takes the file's start value at its
    (possibly new) letter, also when it kept its letter. Variables of the file that the imported rows
    don't use are not brought.
11. **The reference list** is the core's `references.ts` (0002), checked against the generated tables.

## Open questions

None.

## Steps

1. **Merge in the core** — nerd-core · blocked by: none · `importMapping` renames colliding
   variables (Decisions 1–5, 8–11), copies start values, shifts row references inside the block,
   throws for too few letters; drops the stopgap warnings. Checks: the cases under "Testing
   decisions" in `importMapping.test.ts`; full suite and type-check.
   Done 2026-12-06: `c83d3e9` (reviewed; 433 tests). The rename stays inside the core (no new
   front-door export). A reference to a row outside the block warns "Row 05 refers to row 0C,
   which was not imported; check it by hand". Singular wording of the refusal: `27fa7c0`.
2. **Show the moves** — nerd-ui · blocked by: step 1 · after a block import, a toast "Variables moved:
   A → E, B → F" and the same line in the log; the refusal shows as today's import-failed toast.
   Checks: browser list (block import with colliding variables, without, too few letters, undo).
   Built 2026-12-06: `ab9248c` (reviewed), `acb985c` (no doubled "Import" in the refusal toast).
   Browser-checked 2026-12-06, all six passed: A → C, B → D with start values 100/200 and the
   old rows unchanged, toast and log line; no collision: no move message, letters and start values
   kept; too few letters: "Import failed: needs 2 free variables, 1 is free", nothing imported; one
   undo restores rows and variables; whole-file import into an empty slot: no move message; the
   block's CALC reading row 00 reads row 0A after landing at 0A. Longest toast (8 moves) wraps to
   two lines; it was partly under 0003's new help line, sent to nerd-ui with 0003 step 2.

## Out of scope

Merging other things than variables (row colours/comments follow the rows as today); renaming
variables in the current mapping instead of the imported ones.
