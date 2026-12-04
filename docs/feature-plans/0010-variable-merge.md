# 0010 — Block import merges variables

_Stage: grilled; needs `/to-spec` and `/to-tickets`. Built after 0002 has the reference tables._
_Owner: nerd-core (merge in the core), nerd-ui (dialog, messages) · Depends on: 0001 (import as a
core function, Decision 16), 0002 (tables)_

## Problem

A block import takes rows from another file, but those rows' variables collide with the variables
the mapping already uses: today the import overwrites all 16 variables, so the existing rows break.
Row numbers inside the imported rows (a CALC operand "row 12") also keep pointing at the old place.

## Design

The core's import (0001 Decision 16) gets the variable merge (GLOSSARY): it finds every reference
in the imported rows (Appendix A: Variable source, SetVar, CALC/SKIP operands 10–25 variables and
26–95 rows, "step size from variable", "track/automator/envelope selected by variable", "From
Row/Var" 0–15 / 16–85), moves colliding variables to free letters and shifts row references by the
import offset. It returns the renames and warnings; the app shows them.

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

## Open questions

None from the grill. `/to-spec` confirms the test seam (the core's import function) and whether the
reference list comes from 0002's generated tables (recommended) or a hand list.

## Steps

Not cut yet.

## Out of scope

Merging other things than variables (row colours/comments follow the rows as today); renaming
variables in the current mapping instead of the imported ones.
