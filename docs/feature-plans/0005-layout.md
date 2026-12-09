# 0005 — Layout: header, side columns, the table in the middle

_Stage: grilling (rounds 1–2 answered 2026-12-09; two questions open; prototype next, then the final round)._
_Owner: nerd-ui · Depends on: 0004 (the table), 0012 (mark actions)_

## Problem

Five panels (Logs, Variables, MIDI Monitor, Selection, Settings) hang as tabs at the top right and
fold open downward over the page: an open Logs panel covers the destination half of the top rows.
The MIDI learn controls float beside the table, row details open inside the table and push the rows
below down, and file actions hide in the Selection and Settings panels. Nothing has a fixed place.

## Design

Draft, from grilling round 1:

- **Header** on one line: logo, mapping name with the description beside it, the slot switch
  (1 / 2, lock), a File menu, a Settings menu.
- **The table in the middle**, a fixed grid like the device's screen; no resizable columns.
- **Side columns** left and right of the table. They push the table and never cover it. A column can
  fold to a narrow strip if it needs to make room; not every panel has to fold.
- Inside a column, panels are grouped as **tabs** (and subgroups), with a way to show chosen ones
  side by side. Tabs can also open further detail views of a section.
- **No scrolling in side panels**, except where new information keeps coming in (Log, MIDI monitor).
- The help line stays at the bottom.

What sits in which column is round 2 (the user's wish: Selection, later Debug/Emulation, on one side;
Logs, Variables, Settings on the right).

## Decisions

1. Table in the middle, side columns beside it, Settings out of the floating panels (user,
   2026-12-09, grilling Q1). Tabs inside the sections for further detail views (user, same answer).
2. Side columns push the table, never cover a mapping field. Folding to a strip is an option where
   room is needed, not a must for every panel (user, 2026-12-09, Q2). Rejected: panels floating over
   the table, as today.
3. Panels are grouped into tabs and subgroups; showing chosen ones side by side should stay possible
   (user, 2026-12-09, Q3). The narrow-window behaviour (edge tabs, drawers) is not settled: round 2.
4. Fixed places, no dragging or docking panels, for now (user, 2026-12-09, Q4).
5. The header holds logo, mapping name, slot switch, File menu (open, preset library, save as MAP /
   JSON / HTML / MD) and Settings; the Selection panel's Slots and File sections move there (user,
   2026-12-09, Q5).
6. The mapping description sits beside the name in the header: a one-line preview that opens into
   the full text. Closes the STATUS item "merge the global comment window with the filename field"
   (user, 2026-12-09, Q7).
7. Row details (comment, colour, warnings, values) leave the table and go to a **Selection** side
   panel, in the manner of the parameter side panel of the Faderfox UC4 editor (user, 2026-12-09, Q8).
   Rejected: details opening under the row inside the table.
8. The mark actions (Copy, Paste, Insert, Empty, Delete, Move, Colour) go into a side section, the
   UC4-editor-like panel, not a bar above the table (user, 2026-12-09, Q6, as a question; round 2
   confirms).
9. No resizable table columns; cells keep the device's widths (plan 0004 Decision 5). Closes the
   STATUS item "resizable Source/Destination columns" (user, 2026-12-09, Q9).
10. A throwaway prototype on its own port (as for 0004), with the real table and placeholder panels
    in two or three widths, before the final round (user, 2026-12-09, Q10; Q5 asked whether a
    prototype is more work than building directly: architect's answer, it is less, because it
    touches no wiring and EditorApp is split only once, after the layout is known).
11. Side panels do not scroll; only panels with a stream of new entries (Log, MIDI monitor) do
    (user, 2026-12-09, general remark).

12. **Left side column**: tabs **Selection** and **Connections** (MIDI inputs, monitor), later
    **Debug / Emulation** (plan 0007) as a third tab. **Right side column**: **Variables** and
    **Log**, stacked; Variables fits without scrolling, the Log takes the rest and scrolls.
    **Settings** stays a header menu (user, 2026-12-09, round 2 Q1).
13. A tab can be **pinned**: it stays open in the upper part of its column, the other tabs share the
    lower part; at most two panels per column (user, 2026-12-09, round 2 Q2).
14. The **Selection panel** is modelled on the controls section on the left of the Faderfox UC4
    editor: the row's details (comment, colour, warnings, values), the actions (Copy, Paste, Insert,
    Empty, Delete, Move, Colour), the MIDI learn controls (which today float beside the table), and
    the row's six fields as a form with long names; a click on a field moves the cursor there and
    opens its field picker (user, 2026-12-09, round 2 Q3).
15. With nothing marked, the Selection panel shows the **cursor row**; a mark or a selected row takes
    over. A click on a row number selects the row but opens nothing in the table (user, 2026-12-09,
    round 2 Q4).
16. Too little height for Variables A–P: two columns (A–H, I–P), then fold to one line; never scroll
    (user, 2026-12-09, round 2 Q5).
17. The help line stays at the bottom, full width, under all three columns (user, 2026-12-09, round 2
    Q7).
18. The prototype shows 1920, 1440 and 1100 px wide, and one pinned tab (user, 2026-12-09, round 2
    Q8).

## Open questions

- **Narrow windows** (round 2 Q6, not answered): below about 1200 px, the left column folds to a
  strip of its tab names first, then the right one; a click on a strip opens the column as a drawer
  over the table, Esc closes it. Architect recommends yes; the prototype uses it, provisional.
- **The Variables panel's Rows section** (the user asked whether it is still needed): it lists all 70
  rows with their value or their readers. The Selection panel shows the cursor row's value and
  readers, the help line says who reads a row, so the list repeats the table and would scroll
  (Decision 11). Architect recommends dropping it; the prototype leaves it out, provisional.

## Steps

Written by `/to-tickets` after the prototype round.

## Out of scope

- What Connections and the MIDI monitor contain (plan 0006); 0005 gives them a place.
- What Debug and Emulation contain (plan 0007); 0005 keeps room for them.
- Dragging and docking panels (Decision 4).
