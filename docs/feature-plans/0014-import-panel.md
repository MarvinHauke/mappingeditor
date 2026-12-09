# 0014 — Import: replace first, a panel at the side

_Stage: built (2026-12-10)._
_Owner: nerd-ui (nerd-core for the save and comment fixes if needed) · Depends on: 0005, 0010_

## Problem

Opening a file or preset goes through two cluttered dialogs that cover the table. They lead with
merging (range, where to insert, annotations), though most of the time the user wants to replace the
slot's mapping. A file that does not fit after the used rows cannot be added, a reload right after
an import can lose it, and a `.MAP` keeps the previous mapping's global comment.

## Design

- **One Import panel** in the left column, in place of Selection while it is open, with two tabs at
  its top: **File** and **Presets**.
- **Replace first**: after choosing, the panel shows the source, the file's name and description and
  one button, "Replace slot N". It swaps in rows, variables, comments, colours and name; one undo
  step brings the old mapping back. A locked slot refuses. No confirmation (Undo covers it).
- **The table previews**: with Replace, all 70 rows show the incoming mapping, dimmed; Esc or Cancel
  closes the panel and the table is as before.
- **Add rows instead…**: a small line folds out today's range, where-to-insert and annotation
  options; the ghost rows show where they land.

## Decisions

1. **Replace is the default** (user, 2026-12-09, Q3), as in Design.
2. **Merging folded away** (user, 2026-12-09, Q4): "Add rows instead…".
3. **At the side, the table previews** (user, 2026-12-09, Q5).
4. **One panel, File | Presets** (user, 2026-12-09, Q6); LocalImportModal and PresetLibraryModal go.
5. **Built before the PR, after 0006, with the known bugs** (user, 2026-12-09, Q7): with Add rows, a
   block that does not fit after the used rows starts at row 0; the slot is saved right after an
   import; a `.MAP` import drops the old global comment.

6. **"Add rows instead" sits above the buttons** (user, 2026-12-10: "out of place" beside Replace;
   architect for the details): its own line under the file's name and description, a fold
   (`▸ Add rows instead`, open `▾`) that opens the options below it. The button row is always last
   and has one primary button: closed, "Replace slot N" · Cancel; open, "Add n rows at row X" ·
   Cancel. No "Hide" button: the fold line closes it.

## Steps

1. **Import panel, Replace** — nerd-ui · blocked by: none · the panel in the left column (File |
   Presets), Replace with the dimmed whole-table preview, one undo step, locked refuses, saved at once,
   the global comment from the file (empty for a `.MAP`). Browser test list. Built: e057ac4; checked:
   panel at the side, Replace (preset ONE), kept after a reload, one Undo restores, locked refuses,
   Esc closes. Sent back: the preview draws the old ghost text over the current rows instead of the
   incoming rows as the table draws them; a refused Replace looks enabled and does not say why.
2. **Add rows instead…** — nerd-ui · blocked by: 1 · the folded options, ghost rows, start at row 0
   when the block does not fit; the old dialogs removed. Done: 13b5bef (with step 1's two fixes),
   checked: the preview draws the incoming rows in place, readable; Add rows from preset ONE starts
   at row 0 with "Rows 0–8 will be overwritten", ghosts only there; one Undo restores; locked:
   Replace greyed, help "Slot is locked · Replace is refused". Not checked: files from disk (user).
   Open: the form's row numbers are decimal, not Row Index Format (STATUS).
3. **Fold line above the buttons** — nerd-ui · blocked by: 2 · Decision 6. Done: ea1c37c, checked
   (fold line under the description; closed Replace · Cancel, open Add n rows · Cancel; no Hide).

## Out of scope

Partial mapping files (0011), the project-JSON bridge (0009), more presets and their metadata.
