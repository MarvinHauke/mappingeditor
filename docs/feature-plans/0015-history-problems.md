# 0015 — History and Problems: a simpler Log

_Stage: built (2026-12-10); Decisions 8–9 open._
_Owner: nerd-ui · Depends on: 0005, 0008 (replaces 0008 Decision 11's filters)_

## Problem

The LOG panel mixes the user's edit history with analyzer copies, system messages, echoed toasts and
command failures, behind nine filter toggles (three level dots, A R S C, N, E). Most of it is for
debugging; the user needs the history and the problems of the mapping.

## Design

- **HISTORY** (was LOG): the active slot's edits, Undo / Redo in its heading, undone steps dim and
  struck through (as 0008 Decision 11), plus **notices**: only what needs the user (an import with
  warnings, a file that could not be read, MIDI access denied, an undo or redo that failed).
- **PROBLEMS**: the analyzer's result as a live list, re-run after each change; the right column's
  lower panel has tabs **History | Problems** with a count on Problems ("Problems 7"); a click on a
  problem jumps to its row; the Selection panel keeps the row's warnings.
- **No filter toggles**: ↓ (download) and × (clear notices; never the edit history) stay.
- **Debug**: everything else is written at debug level with time and source (slot restore and
  switch, toasts, MIDI setup, history checks, analyzer runs); it is in the ↓ download (the file to
  read when something went wrong) and, as plain lines, in the left column's Debug tab.

## Decisions

1. **LOG becomes HISTORY, with notices** (user, 2026-12-10, Q1): as in Design. Info messages
   ("Auto-restored", "Switched to slot 2", toast echoes) leave it.
2. **Problems as a live list** (user, 2026-12-10, Q2): the analyzer runs after each change (debounced);
   History | Problems tabs with a count; click jumps; the Analyze button and "noticed" go.
3. **No filter toggles** (user, 2026-12-10, Q3): the level dots and A R S C N E go; × clears notices
   only.
4. **Debug kept, hidden** (user, 2026-12-10, Q4): debug level for the rest; ↓ download holds all; the
   left column's Debug tab (reserved in 0005, plan 0007 later) shows the lines live.
5. **A plan of its own** (user, 2026-12-10, Q5); it replaces 0008 Decision 11's filter row and its
   toggle E, and 0008 Decision 13 (kept filters) for the Log.

6. **Compact history lines** (architect, 2026-12-10, from the step 1 check; the badges replaced by
   Decision 11): more than about 8 rows
   show as range badges ("00–45", "00–18 · 20", Row Index Format), a click jumps to the first row;
   the "E" badge goes (no filters left); notices carry the level colour.
7. **Variables' `!` stays on the core's `usesOf`** (architect, 2026-12-10, nerd-ui's question): it is a
   fact of the Uses table (read but never written, set but never read); the Problems tab lists the
   analyzer's row-based problems; the Selection panel reads the analyzer. The two variable rule sets
   can disagree today: STATUS item to put the analyzer's variable checks on `usesOf`.

8. **Problems can be marked as seen** (user, 2026-12-10; brings back what Decision 2 dropped, now on the
   live list): a check box at the left of each problem; a seen problem dims and moves to the bottom;
   the tab counts the unseen ones ("Problems 2"); "5 seen" stands dim at the right end of the
   Problems head line (2026-12-10, the tab bar was too tight); a mark belongs to that problem (kind,
   row, text) in that slot, kept across reloads; a problem that goes away and comes back is new.
9. **A resize bar between Variables and History | Problems** (user, 2026-12-10): a drag bar as the
   left column's split, kept across reloads; Variables keeps at least its compact form (one line per
   variable).

10. **Problems has column headings** (user, 2026-12-10): a dim head line as in Uses: `✓` · `Row` ·
    `Problem`.

11. **A click on a History entry goes back to that step** (user, 2026-12-10), like an image editor's
    history: the later steps are undone (struck through, redo-able); a click on a struck-through entry
    redoes up to it. The edit's rows are then marked (one row: the cursor goes there; several: a row
    mark over them, as `V`, from the first to the last row the edit names). The row badges go: the
    text names the rows. Replaces Decision 6's range badges.
12. **One line, no branches** (user, 2026-12-10): a new edit after an undo drops the undone steps, as
    today.

13. **Problems becomes Checks** (user, 2026-12-13): "Problems" reads like errors, but most entries
    are hints. The tab is "Checks n", the head `✓` · `Row` · `Check`, and the help line and History
    texts say check(s). Debug stays a separate, hidden developer tab; the simulation of plan 0007 gets
    its own name (Simulation or Run), never "Debug". Built: 03853f1 (empty list: "All checks passed"); browser check pending.

## Steps

1. **History with notices** — nerd-ui · blocked by: none · LOG → HISTORY; notices only for what needs
   the user; toasts and system info to debug; the filter row's toggles go, ↓ and × stay (× clears
   notices); the kept filters of 0008 Decision 13 are dropped for the Log (the MIDI monitor keeps its
   own). Browser list. Done: 24a78f4, checked (no "Auto-restored", no filter row, edits listed).
2. **Problems tab** — nerd-ui · blocked by: 1 · History | Problems tabs with count; the analyzer runs
   after each change (debounced), its result replaces the list; click jumps to the row; Analyze
   button and noticed bookkeeping removed; the Selection warnings read the same result (the `!`:
   Decision 7). Browser list. Done: 679db59, checked (7 problems on 30-03-26, a click selects and
   shows the row). Fix asked: the tab reads "PROBLEMS7" in heading caps; use the Values | Uses tab
   look, "Problems 7".
3. **Debug tab** — nerd-ui · blocked by: 1 · the left column's Debug tab lists the debug lines (time,
   source, text), newest last; the ↓ download holds history, notices and debug lines. Browser list.
   Done: 19fc9c3, checked (Debug view lists MIDI, slot restore and analyzer lines). Decision 6:
   e693b78; tab look: 943dc69, checked ("History  Problems 7" as Values | Uses).
4. **Seen marks** — nerd-ui · blocked by: 2 · Decision 8. Done: 3f450d3, checked (two ticked: dim, at the
   bottom, "Problems 5 · 2 seen", kept across a reload). Fix asked 2026-12-10: the marks were lost when the
   texts changed (b0bf695 "+n"); the key was already
   format-free; the cause was pruning after one run. 7825b95: marks drop only after an edit, undo or
   redo; checked 2026-12-11 (2 seen kept across a reload and a slot switch).
5. **Right column split** — nerd-ui · blocked by: none · Decision 9. Done: c0cb52a, checked (drag to the
   two-column form, kept across a reload). Fix asked: the two-column Uses head clipped "Written by"; ad96e07, checked.
6. **History goes back to a step** — nerd-ui · blocked by: none · Decisions 11–12. Done: 4d7af62,
   checked 2026-12-10 (current step marks rows 00–18; an older one undoes the later, a struck one
   redoes). Row Index Format in the texts: 17a4684, checked ("Set row 0C color to red").
7. **Right column tabs, Problems head** — nerd-ui · plan 0005 Decision 36, Decision 10. Done: 1b1e0fc,
   76762b1, checked.

## Out of scope

The simulator and debugger of 0007 (the Debug tab only shows log lines for now); new analyzer rules.
