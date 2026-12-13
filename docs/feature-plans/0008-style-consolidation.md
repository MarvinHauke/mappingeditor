# 0008 — Themes: the prototype look, xor.eu, Bootstrap out

_Stage: in work: steps 1, 2 and 4 done; step 2b (Decision 8, flat side columns) done; step 3 (themes) open._
_Owner: nerd-ui · Depends on: 0004 step 1 (done); step 2 goes with 0005_

## Problem

The app's look is spread over 23 components: about 300 hard-coded colours, spacings, buttons styled
two ways, panel headers, list items and scrollbars written several times, on top of Bootstrap's Lux
theme and a neon-green panel style. Plan 0004 gave the mapping table the prototype's quiet look, so
today a device-style table sits between green panels. Every visual change touches many files.

## Solution

One set of named colours (and a few sizes) in one style file; every component reads only those
names. A **theme** is one set of values for the names, chosen in Settings. The default theme is the
prototype's look; the xor.eu website's look comes as further themes, so the editor and XOR's site
can share one style. The neon-green style goes, and so does Bootstrap, part by part.

## Decisions

1. **The whole app gets the new look** (Q42, user): table, field picker, popups, help line, panels,
   header, buttons, toasts, dialogs. The green panel style is removed, not kept as a theme ("a more
   professional looking variant").
2. **Themes, more than one** (Q43, user): named colours in one file; a theme sets their values;
   Settings → Theme picks one, kept across reloads. Themes:
   - **Graphite** (default): the 0004 prototype's look: dark grey `#1c1e22`, text `#d8dadf`, dim
     `#7d828c`, one amber accent `#e8c36a`, lines `#34373d`, unknown values warm red `#ff9d7a`,
     monospace throughout, thin borders, flat buttons.
   - **xor.eu dark** and **xor.eu light**: the XOR website's look (seen 2026-12-07: near-black ground,
     phosphor-green monospace text, outlined buttons, a dark/light switch). Its values are measured
     from the site in step 3; the site's stylesheet could not be read by script.
   Device colour skins (the NerdSEQ's User Interface Setup) may come later as further themes
   (0004 Decision 40).
3. **When** (Q44, user): step 1 now, beside 0004: the names and the Graphite theme, and the table,
   field picker, popups and help line on them, so every editor 0004 still builds comes out in the
   new look the first time. The panels, header and dialogs follow with the layout (0005), which
   rebuilds them anyway.
4. **The NERDSEQ logo stays, drawn in the theme's colours; Bootstrap goes** (Q45, user): each part
   restyled drops its Bootstrap classes; the Bootswatch Lux theme and Bootstrap itself are removed
   in the last step.
5. **Names say what, not which colour** (architect): `--bg`, `--fg`, `--dim`, `--accent`, `--line`,
   `--surface` (popups, panels), `--warn`, `--danger`, `--unknown`, `--selection`, and the row
   colours as `--row-1` … `--row-8`; added in step 1: `--sunken`, `--shadow`, `--font-mono`,
   `--text-size`, `--text-small`, `--row-height`. A component never writes a colour value.

6. **Step 2 finishes the new look** (user, 2026-12-10, after 0005 was built: "it feels not finished
   yet, there are leftover design parts from the old design"): named by the user: the Log and History
   panel colours, the MIDI monitor, the X (clear source / destination) buttons; plus everything else
   still in the old style. Step 2 starts with an audit (every leftover listed, with a screenshot by
   the architect), then restyles all of it on the names.
7. **Step 2's answers** (user, 2026-12-10): one design style for everything from here on, Bootstrap
   and the Lux theme out in this step; the X a plain grey "×" (red on hover, "Clear?" in amber on the
   second press); three text sizes, 15 / 13 / 11 px, nothing smaller; the Log filters stay, small and
   compact, in grey/amber, explained by the help line (the user may want the small buttons back);
   the two import dialogs share one frame. The 0005 prototype (running again, see STATUS) is the
   reference for the look.
8. **The side columns flat, like the prototype and the device** (user, 2026-12-10, after step 2):
   - **Variables, Values tab:** one line per variable as on the device: letter, `T`/`F`, decimal,
     hex, a thin bar for 0–4095 (`A  T  2747  ABB  ▬▬▬`). The DEC/HEX/BIN/BOOL row goes; binary in
     the help line. A click still edits the start value.
   - **Variables, Uses tab:** Writers and Readers become one tab, "Uses": per variable who writes
     and who reads it (`C  writes 04 · reads 05 0B`, row badges clickable), unused ones dim. Added by
     the architect (the user asked for ideas): the analyzer's finding on the line (`!` in the warn
     colour: read but never written, written but never read; the text in the help line), and
     pointing at a variable lights its rows' numbers in the table.
   - **Selection panel:** headings small dim capitals with no line under them; no empty value bar
     (the value line is plain text, a thin bar only when there is a value; nothing when there is no
     value, e.g. a destination `INC^`); the comment box flat, its line only while typing; action
     buttons flat, grey fill on hover, Empty/Delete in red text.
   - **Log, History, MIDI monitor:** no framed boxes or title bars; the same small capital headings.
   - **Filter toggles:** one size for all (the Log's coloured dots and letters, the MIDI types); a
     colour means one thing across the app (amber attention, red error/unknown, dim off), so the MIDI
     types become letters (N note, C CC, R NRPN, P pitchbend, A aftertouch) with the help line naming
     each, not coloured dots that reuse the Log's warning and error colours.
   - Built: da04f03, de18a71, 1a13581, fa8b73f and the toggles commit; browser-checked 2026-12-10
     (shots `.scratch/nerdseq-v303/shots-0008-step2b/`). Follow-ups (architect): the Variables head
     like the Log's (small capitals, Values | Uses as plain words, Analyze flat); the Selection
     panel's value line in the Variables line's form (`T  100  064  ▬▬▬`, binary in the help line).
     Done: 860e7b7 (ValueRow), checked; at 1440 × 600 only the table scrolls.
9. **Sections separated by a thin line** (user, 2026-12-10: "the grey barriers are missing which would
   give a cleaner look"): in the side columns each section (Selection: the row heading, Source,
   Destination, readers, Comment, Colour, Actions; right column: Variables, Logs) is set apart by one
   1px `--line` rule above its heading, full width, with space on both sides; no shadows, no boxes,
   no sunken bars (architect: the same rule in both columns). Done: 8d807ad, checked at 1568 × 745 and
   1440 × 560 (only the table scrolls; in the compact form Colour and Actions share one rule).
10. **A value sits on the panel's columns** (user, 2026-12-10: the value line's texts, numbers and
    bar are "too mixed up"; architect's form): the value line is one more row of the half's grid:
    the label column says `Value`, the value column holds `T/F`, decimal (4 places, right-aligned)
    and hex (3 places) at fixed widths, the bar starts where the long names start and runs to the
    right edge. The Variables lines use the same fixed widths, so letter, T/F, decimal, hex and bar
    line up under each other in every line and in both panels. The bar's empty track is visible
    (a 1px `--line`), its fill `--accent`. Done: 578004a, 50f7af3 ("?" in the decimal column, a space
    between decimal and hex), checked.
11. **Log and History as one list, like the prototype** (user, 2026-12-10): one LOG list; each edit is
    a line with its row badge, warnings amber, system and MIDI dim; the History tab goes, history is
    one of the Log's filters (toggle **E**, edits) beside ●●● A R S C N. Undo and Redo are plain words
    at the right of the LOG heading, dim when there is nothing to do, the help line names the step;
    the "Slot 1" label goes. An undone edit stays in the list dimmed and struck through until a new
    edit drops it; Redo restores it (replaces the "redo available" line). ↓ and × stay at the right
    of the toggle row. Done: ef9ab0d, 9742102 (restored steps keep their time), checked.
12. **Uses as two columns** (user, 2026-12-10: "one column for reads and one for writes"): the Uses tab
    is a table: letter · WRITES · READS · `!`. A head line names the columns in small dim capitals;
    each column holds only the row badges (no "writes"/"reads" words on the lines), "+n" when they
    do not fit; the columns start at the same place on every line; the analyzer's `!` stays at the
    right edge; an unused variable is a dim letter with empty columns. The two-column (short
    window) form keeps one badge per column. Done: 86abd46, checked.
13. **Log toggles kept and one size** (user, 2026-12-09): the LOG panel's filter toggles (the three
    level dots and the source letters A R S C N E) are kept across reloads in the browser (not per
    slot). Every toggle and the ↓ and × buttons in that row are one square size, the letter toggles'
    size; the dots sit centred in theirs. The MIDI monitor's toggles follow the same size. Done: 713ac7b,
    checked (all 20×20; Warning, S, E off survive a reload).

14. **Log replaced by History and Problems** (user, 2026-12-10): plan 0015 replaces Decision 11's
    filter row and toggle E and Decision 13 for the Log.

15. **Every variable line has the same columns** (user, 2026-12-10): letter · T/F · decimal · hex ·
    bar on all 16 lines, under small dim headings (`T/F`, `DEC`, `HEX`, `0–FFF`), as the Uses head.
    A variable no row writes: its start value, bright bar. A variable a row writes: its start value
    dim, a dim bar, `~` in the T/F column ("changes while running"); the help line says "start value
    0 · written by rows 30, 33 while running". A click on the value still edits the start value.
16. **Uses columns "Written by" and "Read by"** (user, 2026-12-10), replacing WRITES / READS.
    Done: 15 in cbfc175 + 5255a8c + d927951 (1ch gap T/F | DEC, narrower bar, one letter colour),
    16 in f2323d1; both checked 2026-12-10.
17. **Values breathes** (user, 2026-12-10, after the wider right column): about 2ch between the
    columns (letter · T/F · DEC · HEX · bar), lines at the Uses line height or a little more, the
    bar no taller; the Selection panel's value line takes the same gaps (b593a3f: the Variables
    spacing wins over lining up with the field lines' third column). The letter
    column gets its head `VAR`, in Values and in Uses (user, 2026-12-10). Done: 8c64fa5, e09e620,
    checked 2026-12-10.
18. **The Selection panel as the mockup** (user, 2026-12-10, from the 0005 prototype):
    - the comment box is a text field on the darkest background (as the prototype's, the theme's
      input look: `.ui-input`), not text on the panel;
    - the row's values get their own section **VALUES**, headed as SOURCE and DESTINATION: the value
      line under the head `T/F DEC HEX 0–FFF` of the Variables tab (Decision 17), then who reads
      the row ("read by rows 3C, 3E" / "No row reads this row").
    Done: 90d8188, checked 2026-12-10 (labels "Source" / "Dest."). T/F | DEC gap as in the Variables
    tab: b593a3f, checked.
19. **The monitor list and the actions as the mockup** (user, 2026-12-10): the MIDI monitor's lines
    sit in a sunken box on the darkest background (as the comment box, Decision 18), the status line
    and filters above it; the Selection panel's actions are framed buttons (`.ui-btn`) in a
    three-column grid, greyed ones framed too, Clear in the danger colour.
    Done: 9595a66, checked 2026-12-10.

20. **One set of symbols** (user, 2026-12-13): × comes in four looks (ClearButton, colour swatches,
    key help, toasts), folds use ▸▾ in five places, steppers ▴▾, plus ↓ → ✓. One symbol button with
    two sizes and one minimum hit area; dim, bright on hover, red only on an × that deletes; one
    symbol per meaning (close/clear, fold, step, download, confirm). Small inline SVGs (about 8, stroke
    as the text, colour from the theme) instead of text glyphs, which vary with the font. The value
    line's device `X` (skip mark) stays a letter. First nerd-ui inventories every symbol with
    screenshots; the user sees before/after; then it is built. Inventory:
    `.scratch/nerdseq-v303/symbols-inventory.md` (nerd-ui, 2026-12-13). The user's answers (2026-12-13):
    S1 one fold symbol everywhere, › folded, ⌄ open (the log's ▶ and the Variables panel's reversed
    ▾/▴ too); S2 every symbol button at least 20×20; S3 row steppers as on the device: up goes toward
    row 00 (the device's cursor UP), so ▴ lowers a row number as today, and the help and labels say
    "earlier row" / "later row" instead of "down" / "up"; S4 "First free row" loses its ↓, so ↓ means
    download only; S5 Lock becomes a simple padlock symbol on trial (back to the word if the user
    dislikes it; its help line still says Lock / Unlock). Built: 265e23e (SymbolIcon, SymbolButton,
    `.sym-btn`); checked 2026-12-13 (20×20 buttons, steppers say earlier/later row, folds ⌄, menu
    carets; shots `.scratch/nerdseq-v303/shots-0008-d20-24/`); the user's look at the padlock pending.
21. **Own drop-down list** (user, 2026-12-13): the native `<select>` (MIDI monitor input, the
    Selection panel's learn interface) opens the system's menu, which the page cannot style. One shared
    drop-down in the style of the File and Settings menus (dark, monospace, ✓ on the current entry,
    arrows, Enter, Esc) replaces both. Built: acdfc5d (DropDown.vue); checked 2026-12-13 (✓ on the current entry, Esc keeps focus).
22. **Comments in a mark** (user, 2026-12-13): with a mark the Selection panel shows a Comments section:
    one comment field per marked row (`04` · field), empty ones included, so every row's field is
    always there. A field is one line until it is focused, then it shows the whole text; leaving it
    is one undo step, as the cursor row's box; the mark stays. At most about 8 rows, then "n more".
    A one-row mark shows the normal comment box. Built: cfe8423 (MarkComments.vue); checked 2026-12-13 (empty fields shown; x and c typed
    in a field leave the mark; one undo step).
23. **Locked comments stay readable** (user, 2026-12-13): in a locked slot a comment field is dimmed
    and cannot be changed, but the whole text can be read (it grows or scrolls; read-only, not a
    dead disabled box); a try to type says "Slot is locked". Applies to the cursor row's box and the
    fields of Decision 22. Built: cfe8423; checked 2026-12-13 (text readable, typing says "Slot is locked").
    Hardened: 0e7ea7f (showHelpLocked, the cursor row's box speaks too), 19fbdbd (typing in a
    locked field is undone; Lock drops an unsaved draft, but a click on the padlock first saves it,
    since leaving the field saves); checked 2026-12-13: lock, type, unlock leaves no History entry.
24. **A locked slot shows at the table** (user, 2026-12-13): while the slot is locked, a dashed orange
    frame (a new theme name `--locked`, a clear orange such as #e8913a: `--warn` #e8c36a is too close to
    the mark's yellow) runs round the whole table and stays while scrolling; the mark's solid yellow
    frame stays distinct and both can show at once (a locked slot allows marking). A small label
    "Locked" with the padlock sits at the frame's top right; its help line says "Slot n is locked ·
    changes are refused · Unlock in the header". Orange means locked everywhere: the header padlock
    (not red, which means delete), this frame and the dimmed comment fields (Decision 23). Built: 4dd3272 (`--locked` #e8913a; the
    table gets 22px top room while locked); checked 2026-12-13 (frame, label, orange padlock, mark
    frame beside it). Refusals on the help line orange: 1411774, checked. A slot that could not be read (held like a
    locked one, 0005 Decision 34) shows the same frame, labelled "Unreadable", its help line the
    slotLock text (architect, 2026-12-13): dde277a, check pending.

## Steps

1. **Graphite on the names; the table and its popups** — nerd-ui · blocked by: none · the named
   colours and sizes in one style file, the Graphite values; the mapping table, field picker, field
   popups, help line and toasts read only the names; the green and Bootstrap styling leaves them.
   The page background, the logo and the header text switch to Graphite. Browser: the table area
   has no green left, contrast readable, every 0004 popup in the new look.
2. **Panels, header and dialogs** — nerd-ui · blocked by: 1, 0005 · the panels, Selection toolbar,
   Settings, monitors, import and preset dialogs on the names, their Bootstrap classes removed.
   Done: bb11d44, e737360, 4dcfa0a, cbdaca5, 7a3f017, f85485a (with step 4), browser-checked
   2026-12-10 (shots `.scratch/nerdseq-v303/shots-0008-step2/`).
3. **Theme setting and the xor.eu themes** — nerd-ui · blocked by: 1 · Settings → Theme (kept across
   reloads); xor.eu dark and light with values measured from the site; the help line names the theme.
4. **Bootstrap out** — nerd-ui · blocked by: 2, 3 · remove Bootstrap and the Lux theme; no class or
   colour left over; `docs/STYLING_GUIDE.md` rewritten to the names, or deleted. Done with step 2
   (f85485a: Lux link, global !important rules and old variable files out); the guide deleted.

## Out of scope

Layout changes (0005); device colour skins as themes (later); new components.
