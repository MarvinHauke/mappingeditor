# 0005 — Layout: header, side columns, the table in the middle

_Stage: in work (2026-12-09): all 9 steps built and checked (2026-12-10); branch review by nerd-reviewer._
_Owner: nerd-ui · Depends on: 0004 (the table), 0012 (mark actions)_

## Problem

Five panels (Logs, Variables, MIDI Monitor, Selection, Settings) hang as tabs at the top right and
fold open downward over the page: an open Logs panel covers the destination half of the top rows.
The MIDI learn controls float beside the table, row details open inside the table and push the rows
below down, and file actions hide in the Selection and Settings panels. Nothing has a fixed place.

## Design

Spec (`/to-spec`, 2026-12-09), from Decisions 1–26 and the prototype
(`.scratch/nerdseq-v303/prototype-0005/`, shots in `.scratch/nerdseq-v303/shots-0005-prototype/`).

### Solution

The editor gets one fixed layout. A **header** line on top holds the mapping's name and description,
the slot switch and the File and Settings menus. The **mapping table** sits in the middle and scrolls
on its own. A **side column** on each side pushes the table aside and never covers it: on the left the
tabs Selection, Connections and (later) Debug; on the right Variables above the Log. The **help line**
runs across the bottom. The **Selection panel** follows the cursor row: its six fields with long names,
its values, warnings, comment, colour, the actions, and the MIDI learn controls; a mark or a selected
row takes it over. Panels do not scroll; they fold sections when height is short. Narrow windows fold
the left column, then the right, to a strip that opens as a drawer.

### User stories

1. As a user, I want no panel ever to cover a mapping field, so that I can always see the rows I edit.
2. As a user, I want the table in the middle at the device's widths, so that it reads like the NerdSEQ screen.
3. As a user, I want the table to scroll on its own while header, side columns and help line stay, so that tools never move away.
4. As a user, I want the mapping name, its description, the slot switch and the File and Settings menus on one header line, so that file things are in one place.
5. As a user, I want to see the start of the description beside the name and open the full text with a click, so that it takes one line until I need it.
6. As a user, I want the File menu to open a file, the preset library, and save as MAP, JSON, HTML and Markdown, so that I do not search the panels for them.
7. As a user, I want Settings as a header menu, so that it does not take column space all the time.
8. As a user, I want to switch slot 1 / 2 and lock a slot from the header, so that the slots are always in reach.
9. As a user, I want the Selection panel to show the cursor row without a click, so that the comment and details follow me as I move.
10. As a user, I want the cursor row's six fields listed with long names, so that I read what the row does without decoding labels.
11. As a user, I want a click on a field in the panel to move the cursor there and open its field picker, so that I can edit from the panel.
12. As a user, I want the row's values, who reads it, its warnings, comment and colour in the panel, so that the table stays a fixed grid.
13. As a user, I want to write a row's comment in the panel, so that I never open anything inside the table.
14. As a user, I want Copy, Paste, Insert, Empty, Delete, Move up/down and the colour swatches in the panel, acting on the mark, else the selected row, else the cursor row, so that every row action has one place.
15. As a user, I want the panel to switch to the mark (its size and actions) while I mark, so that I see what an action will hit.
16. As a user, I want a click on a row number to select the row without opening anything in the table, so that the rows below do not jump.
17. As a user, I want the MIDI learn controls of an LRN cell in the Selection panel, so that they no longer float beside the table.
18. As a user, I want a learn I started to keep listening when I move the cursor away, so that I can look elsewhere while I play the note.
19. As a user, I want Connections (MIDI inputs, monitor) as a tab beside Selection, so that MIDI has a fixed place (its content is plan 0006).
20. As a user, I want a Debug tab reserved in the left column, so that plan 0007 has its place.
21. As a user, I want to pin a left tab so that it stays open above the others, so that I can see Selection and Connections at once.
22. As a user, I want a pinned tab to take only the height it needs, and the split to be resizable, so that I choose how much each part gets.
23. As a user, I want the two parts of a pinned split to scroll when I make them small, so that nothing is lost.
24. As a user, I want Variables A–P always fully visible on the right without scrolling, so that I see every value at once.
25. As a user, I want Variables in two columns (A–H, I–P) in a short window, and folded to one line when even that does not fit, so that the Log keeps room.
26. As a user, I want the Log below Variables to take the rest of the height and scroll, so that new entries keep coming.
27. As a user, I want the Selection panel to fold Warnings, then Values, then Comment to their title line when height is short, while fields and actions stay, so that it never scrolls.
28. As a user, I want the left column to fold to a strip of its tab names when the three columns no longer fit, then the right one, so that the table keeps its width.
29. As a user, I want a click on a strip to open its column as a drawer over the table and Esc or a click outside to close it, so that I reach the panels in a narrow window.
30. As a user, I want the side columns to grow in a wide window, up to a limit, so that long names are not cut and the space is used.
31. As a user, I want generous spacing, so that the editor does not look cramped.
32. As a user, I want the table centred between the columns, so that the layout looks balanced at every width.
33. As a user, I want the Variables panel without the old Rows section, so that it fits and does not repeat the table.
34. As a user, I want hidden panels (Settings → Panels) to free their space, so that I can choose a plainer screen.
35. As a user, I want the help line to describe every new control (tabs, pin, strip, menus), so that the layout explains itself.
36. As a keyboard user, I want the table keys to work as today with the new layout, so that nothing I learned breaks.

### Implementation decisions

- **New components:** AppHeader (name, description, slots, File and Settings menus), SideColumn
  (tabs, pin, resizable split, strip, drawer), SelectionPanel (cursor row, selected row or mark),
  VariablesPanel (replaces VariableMonitor, no Rows section). LogMonitor and the MIDI monitor become
  panels inside the columns, without BasePanel's own fold.
- **Go away:** BasePanel, the floating panel tabs, usePanelLayout, RowCommentSection, the table's
  row-detail and beside-row slots, the Selection panel's Slots and File sections (to the header),
  the Variables Rows section, the old `expandedCommentRowIndex`.
- **EditorApp is split** along the new components; it keeps the document, the slots and the wiring
  and drops toward ui.md's ~300 lines. SelectionToolbar's parts go to AppHeader and SelectionPanel.
- **One layout rule, plain TypeScript** (proposed seam): from window width, height, which tab is
  pinned and the split height, it answers each column's state (open, strip, drawer) and width, the
  Variables form (full, two columns, one line) and which Selection sections fold. The components only
  draw its answer. Settings → Panels hide a panel and free its space.
- **What the Selection panel shows:** the mark if there is one, else the selected row, else the
  cursor row (`useTableMark`'s target falls back to the cursor row). MappingTable reports the cursor
  row and offers "go to this field and open its picker".
- **MIDI learn** moves into the Selection panel and belongs to the row it started on: moving the
  cursor does not stop it; the panel says which row is listening (architect, 2026-12-09).
- **Comment:** one undo step when the box loses focus (architect, 2026-12-09).
- **Colour:** the swatch row only, no separate Colour action (architect, 2026-12-09, from the prototype).
- **The table scrolls in its own area**; popup placement and the cursor row's scroll margin measure
  against that area, the header and the help line.
- **Side column widths** grow with the window between a minimum (the prototype's 340 / 280 px) and a
  limit; the fold point is "the three no longer fit" (about 1050 px today).
- Panel state (pinned tab, split height, folds the user made) persists in localStorage, as panel
  state does today.

### Testing decisions

- A good test drives behaviour from outside: window size and pins in, layout out; never a
  component's internals.
- **Decided (Q41, user, 2026-12-09):** the layout rule gets Vitest tests (widths 1920 / 1440 / 1100 / 860, short heights,
  pins). Vitest covers plain-TS app logic outside the core too.
- The core is not touched; its 671 tests must still pass. Prior art for plain-TS tests: the core's
  `*.test.ts` in `editor/src/core/`.
- **Browser checks** (architect, Claude in Chrome) per step at the prototype's sizes, with
  screenshots for the reviewer; a list per step in "Steps".
- `npm run build` (type-check) after every step.

### Further notes

- The prototype's real parts (table, field editors, help line, mark) worked unchanged in the new
  frame; its menus, slots, Connections and Log lines were faked.
- Connections' content is plan 0006, Debug's plan 0007; 0005 only gives them their tab.
- A larger table text size is an idea in STATUS (Decision 25).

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
    round 2 Q4). The selected row goes: plan 0012 Decision 24.
16. Too little height for Variables A–P: two columns (A–H, I–P), then fold to one line; never scroll
    (user, 2026-12-09, round 2 Q5).
17. The help line stays at the bottom, full width, under all three columns (user, 2026-12-09, round 2
    Q7).
18. The prototype shows 1920, 1440 and 1100 px wide, and one pinned tab (user, 2026-12-09, round 2
    Q8).
19. **Narrow windows**: below about 1200 px the left column folds to a strip of its tab names first,
    then the right one; a click on a strip opens the column as a drawer over the table, Esc closes it
    (user, 2026-12-09, round 2 Q6).
20. The Variables panel's **Rows section is dropped**: the Selection panel shows the cursor row's
    value and readers, the help line says who reads a row; live row values belong to Debug (plan
    0007) (user, 2026-12-09, round 2 Q5b).

21. A **pinned tab takes the height it needs**, not a fixed half. The split between the pinned tab and
    the tabs below is **resizable** (a handle, as between the old Variables and Rows sections), and
    there both parts may scroll: the one exception to Decision 11 (user, 2026-12-09, final round Q1).
22. When the Selection panel lacks height (pinned below another tab, or a short window, below about
    690 px), its sections fold to their title line in this order: Warnings, Values, Comment; the six
    fields and the actions never fold. Unpinned, it never scrolls (user, 2026-12-09, final round Q1,
    Q2). Prototype finding: Selection needs about 580 px, a pinned half gave 375.
23. The left column folds when the three columns no longer fit side by side (about 1050 px with the
    table's 430 px), not at a fixed 1200 px; replaces the width in Decision 19 (user, 2026-12-09,
    final round Q3).
24. Pinning only in the left column; the right column has no tabs (Variables above Log, both always
    shown) (user, 2026-12-09, final round Q4).
25. **Use the space**: in wide windows the side columns grow, up to a limit, so long names are not
    cut; spacing in general more generous than the prototype, which looked cramped (user,
    2026-12-09, final round Q5). A larger table text size is an idea for STATUS.
26. In a narrow layout the table is centred in the space between the columns (architect,
    2026-12-09, from the prototype: at 1100 px it sat at the left).

27. **Ctrl/⌘+C and Ctrl/⌘+X fall back to the cursor row** like the panel's buttons, when no text is
    selected outside the table (architect, 2026-12-09, nerd-ui's question).
28. **The value line says only what is known**: a CALC row shows the core's `calcResult` with start
    values; inputs whose extra is a mode or a note (CV IN, TRIG, MIDI GATE …) and packed extras show
    "—" with a help line ("a live value"), never the stored word (architect, 2026-12-09).

29. **A folded Selection section opens on a click** (and may then scroll), so a comment can be written
    in a short window (architect, 2026-12-09, nerd-ui's proposal in step 7).
30. **A learn shown while another tab is open**: the Selection tab's label carries the listening
    countdown ("Selection · 0D 7 s"), so a learn is never invisible (architect, 2026-12-09).
31. Connections is on by default; the browser asks for MIDI when that tab first opens (architect,
    2026-12-09).

32. **How the Selection panel fits, as built** (architect, 2026-12-10, from the branch review): the
    fit is measured, not set by a fixed height; first the spacing tightens (colour on one line, no
    "Actions" heading, compact rows), then Warnings, Values, Comment fold, only as many as needed.
    Amends Decision 22's "below about 690 px".
33. **The X on a half asks for a second press** (architect, 2026-12-10, branch review must-fix): one
    click cleared a half, and after a reload it could not be undone.

34. **An unreadable slot behaves as locked** until the user resets it or imports into it: edits are
    refused with "Slot 2 could not be read; reset or import to use it", so nothing typed is lost
    (architect, 2026-12-10, from the fix round).

## Open questions

None. Grilling done 2026-12-09; the prototype (`.scratch/nerdseq-v303/prototype-0005/`, shots in
`.scratch/nerdseq-v303/shots-0005-prototype/`) is the picture for `/to-spec`.

35. **Row numbers in hex by default** (user, 2026-12-10): Settings → Row Index Format starts on hex, as
    the device shows rows; a choice already stored in the browser is kept. Done: 883fa1c, checked (no stored choice: hex).
36. **The right column has tabs, as the left** (user, 2026-12-10): Variables | History | Problems in one
    tab bar; Problems keeps its count on the tab ("Problems 5"; "2 seen" in its head line, plan 0015
    Decision 8); Values | Uses stay inside
    Variables. Pin keeps History or Problems in view **below** Variables, with the resize bar between
    (plan 0015 Decision 9); by default nothing is pinned and Variables has the whole height. The
    Variables list is one column always (no two-column form): short of room it scrolls; in very
    short windows the one-line summary stays. Replaces Decision 12's stacked right column; on the
    right a pinned tab sits below (Decision 13 is the left); Variables may scroll (Decision 11).
    With History or Problems pinned, the upper part keeps Variables and the other of the two as tabs,
    as on the left (architect, nerd-ui's question). Done: 1b1e0fc, checked 2026-12-10 (tabs, pin and
    unpin History, Problems head); head gap fixed in 76762b1.
37. **Undo and Redo in the header** (user, 2026-12-10), beside the slot buttons 1 · 2 · Lock; they
    leave the History heading, so they work whichever right tab shows; greyed when there is nothing
    to undo or redo; the help line names the step ("Undo: Colour rows 0–24"). Done: 76762b1, checked
    2026-12-10 (help line, undo and redo). Fix asked: the look of Lock and File (framed buttons).
38. **A wider right column; a problem is one line** (user, 2026-12-10: problem texts broke over two
    lines): the right column grows as the left (max 400 → 560, share 0.2 → 0.3, Decision 25); a
    problem line never wraps: a row list past three rows ends in "+n" as in Uses, the full text is
    on the help line when pointing at it, and at the narrowest width the text ends in "…". Done:
    b0bf695, checked 2026-12-10 (right column 541 px at 1920, problems on one line).

## Steps

Written by `/to-tickets` (2026-12-09), approved by the user. Owner nerd-ui throughout. Every step:
`npm run build`, the core's tests, nerd-reviewer, then the architect's browser check at 1920 / 1440 /
1100 / 860 px and a short window, with screenshots.

1. **The new frame and its layout rule** — blocked by: none · header line (name only for now), left
   column, the table in the middle scrolling in its own area, right column, help line; today's panels
   move into the columns as they are; the floating panel tabs go; nothing covers the table. One
   plain-TS layout rule (window size, pin, split height → column states and widths, Variables form,
   Selection folds) with Vitest tests; Vitest now also runs plain-TS app logic outside the core (Q41,
   user, 2026-12-09). Popup placement and the cursor row's scroll margin measure against the table's area.
   Done: e242303 (with 8ab4126, 0012 Delete texts), browser-checked 2026-12-09 (shots
   `.scratch/nerdseq-v303/shots-0005-step1/`).
2. **Header** — blocked by: 1 · name with the description preview (opens the full text), slots and
   lock, File menu (open, preset library, save MAP / JSON / HTML / MD), Settings menu; the Selection
   panel's Slots and File sections go (Decisions 5, 6). Done: 6fa2984, browser-checked 2026-12-09 (shots
   `.scratch/nerdseq-v303/shots-0005-step2/`). Reset slot asks for a second press (architect,
   2026-12-09: it cannot be undone; no browser dialog).
3. **Right column** — blocked by: 1 · VariablesPanel without the Rows section; two columns, then one
   line, in short windows; the Log takes the rest and scrolls (Decisions 12, 16, 20). Done: 2bfa22e
   (Reset second press 3cb46b2), browser-checked 2026-12-09 (shots `.scratch/nerdseq-v303/shots-0005-step3/`).
4. **Selection panel: the cursor row** — blocked by: 1 · follows the mark, else the selected row,
   else the cursor row; six fields with long names, a click moves the cursor there and opens the
   field picker; values and readers, warnings, comment (one undo step on leaving the box), colour
   swatches; a click on a row number opens nothing in the table; RowCommentSection goes (Decisions
   7, 14, 15). Done: 2c1ab72, browser-checked 2026-12-09 (shots `.scratch/nerdseq-v303/shots-0005-step4/`).
5. **Selection panel: actions and the mark** — blocked by: 4 · Copy, Paste, Insert, Empty, Delete,
   Move up/down on the mark, else the selected row, else the cursor row; the panel's mark view.
   Done: a4adb2d, browser-checked 2026-12-09 (shots `.scratch/nerdseq-v303/shots-0005-step5/`).
6. **MIDI learn in the Selection panel** — blocked by: 4 · the learn controls move from beside the
   table; a learn stays with its row when the cursor moves, the panel says which row listens.
   Done: 100c7ac (Decisions 27–28: d486e68), browser-checked 2026-12-09 with a fake MIDI input
   (shots `.scratch/nerdseq-v303/shots-0005-step6/`).
7. **Left tabs and pin** — blocked by: 4 · tabs Selection | Connections | Debug (reserved, plan 0007);
   pin with a resizable split whose parts may scroll; the Selection panel folds Warnings, Values,
   Comment when height is short (Decisions 12, 13, 21, 22, 24). Done: 89a978c with the fit fix
   adc96ac (measured folds, compact spacing; Decision 30), browser-checked 2026-12-09 at 900 / 680 /
   640 / 560 high: no scrolling (shots `.scratch/nerdseq-v303/shots-0005-step7/`).
8. **Narrow and wide windows** — blocked by: 3, 7 · strips and drawers (Esc, click outside), fold
   when the three columns no longer fit; columns grow in wide windows up to a limit; table centred;
   more generous spacing (Decisions 19, 23, 25, 26). Done: b201d4a (spacing tightens before the
   folds of Decision 22), browser-checked 2026-12-10: 1920 / 1000 / 700, both drawers, Esc, 560 and
   900 high without scrolling (shots `.scratch/nerdseq-v303/shots-0005-step8/`).
9. **Clean-up** — blocked by: 2, 5, 6, 8 · BasePanel, usePanelLayout and the old panel state go;
   EditorApp toward ~300 lines; CLAUDE.md's UI sections updated by the architect; final browser
   check of every size; nerd-reviewer reviews the branch. Done: 074a407 (EditorApp 868 → 313 lines;
   BasePanel and useResize gone; Log and Connections frames in theme colours), browser-checked
   2026-12-10 (shots `.scratch/nerdseq-v303/shots-0005-step9/`). Branch review: asked.

## Out of scope

- What Connections and the MIDI monitor contain (plan 0006); 0005 gives them a place.
- What Debug and Emulation contain (plan 0007); 0005 keeps room for them.
- Dragging and docking panels (Decision 4).
