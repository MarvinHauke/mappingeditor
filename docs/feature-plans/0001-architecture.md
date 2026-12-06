# 0001 — Architecture: the pure-TS core, layers, tests

_Stage: built and closed (2026-12-04): steps 1–4 done; branch-review fixes 32f88df, 41e2538, 1bf33f2
checked in the browser. Open items live in STATUS._
_Owner: architect (core steps: nerd-core) · Depends on: none_

## Problem Statement

The editor's knowledge of the NerdSEQ (what a mapping is, how `.MAP` and JSON files are read and
written, the lookup lists, the Calc/Skip maths, the warning rules) is mixed into the screen code, in
places three times over with different answers. Nothing is tested automatically. A small mistake in
the `.MAP` writer could produce a file that misbehaves on the NerdSEQ, and nobody would notice until
it is loaded on the device. And the knowledge can't be used anywhere without the browser.

In plain words: today, loading one of your NerdSEQ files and saving it again does not give back the
same file, and there is no automatic check that would catch it.

## Solution

Put the NerdSEQ knowledge into one separate part of the code, the **core**, that knows nothing about
the screen. The Vue app (everything you see and click) uses the core, never the other way round.

Then test the core the simplest way possible: **put a file in, take a file out, compare.** Every one
of the 8 example files the NerdSEQ wrote must come out byte for byte the same after load and save.

Nothing visible changes in the editor. The two places where saving differs today get fixed: the
filename is padded as the NerdSEQ pads it, and new rows are written as the NerdSEQ writes
them.

What goes where (the test: _does it make sense without a screen?_):

| Core (knows the NerdSEQ) | Vue app (the screen and the browser) |
|---|---|
| The mapping (70 mapping rows, 16 variables, name) and its **Annotations** | Table, dropdowns, panels, layout |
| `.MAP` and JSON read/write, checking uploaded JSON, HTML/Markdown text export | File picker, the download itself, toasts |
| Lookup tables (generated, plan 0002), the operand decoder | Showing labels, the help line |
| One evaluator for Calc and Skip, warning rules, row references | Warning badge, log panel, monitors |
| Undo steps | Undo buttons, shortcuts, saving the history |
| Matching a MIDI message to mapping rows (0006) | Web MIDI access, the monitor panel |
| | Slots A/B in browser storage, the clipboard |

The first step moves only the mapping and the file formats; the rest moves later (Decision 4).

## User Stories

1. As a NerdSEQ user, I want a `.MAP` file I load and save without changes to be exactly the file I
   loaded, so that I can trust the editor not to alter my device's mapping behind my back.
2. As a NerdSEQ user, I want a new mapping saved by the editor to look like one the NerdSEQ saved
   (filename padded as the device pads it, reserved fields filled as the device fills them), so that the
   device reads it like its own.
3. As a NerdSEQ user, I want renaming a mapping to pad the new name as the device does, so that the name
   shows correctly on the device.
4. As a NerdSEQ user, I want a mapping saved as JSON and loaded again to give the same `.MAP` bytes,
   so that JSON is a safe way to keep and share mappings.
5. As a NerdSEQ user, I want my row comments, row colours and global comment to survive a JSON save
   and load, so that my notes are not lost.
6. As a NerdSEQ user, I want my row comments and colours never to end up in the `.MAP` file, so that
   the device gets only what it understands.
7. As a NerdSEQ user, I want a JSON file with fewer than 70 rows to load as a full 70-row mapping, so
   that the table is always complete.
8. As a NerdSEQ user, I want empty fields to be saved as the NerdSEQ's "empty" value, so that empty
   rows stay empty on the device.
9. As a NerdSEQ user, I want the skip flags a device file carries in each row to be kept as read, so
   that a load and save changes nothing.
10. As a NerdSEQ user, I want files with Skip sources (like BOUNCE1) to load without errors, so that
    old bugs do not come back.
11. As a NerdSEQ user, I want a broken or unknown file to fail with a message naming the field and
    value, so that I know what is wrong instead of getting a silent half-load.
12. As a NerdSEQ user, I want the editor to behave exactly as before after the move, so that the
    rework costs me nothing.
13. As a NerdSEQ user, I want the save button to still download a file as today, so that my workflow
    stays the same.
14. As a builder agent, I want one front door to the core (`@/core`), so that I know where to look
    and the app cannot depend on core internals.
15. As a builder agent, I want a test that fails when core code imports Vue, browser types or app
    code, so that the separation can't be broken by accident.
16. As a builder agent, I want `npm test` to run every check in seconds, so that I can run it after
    every change.
17. As a builder agent, I want the tests to read the example files where they are, so that there is
    one copy of each fixture.
18. As a builder agent, I want the core to return warnings and errors instead of writing to the log,
    so that tests, the agent bridge and the app can each decide what to show.
19. As the reviewer, I want each moved file's behaviour to stay the same in the diff, so that a move
    can't hide a change.
20. As the architect, I want the old test scripts deleted once the new tests cover their checks, so
    that there is one test suite and no misleading notes.
21. As a future Ableton extension or agent bridge, I want to use the core without a browser, so that
    the same NerdSEQ knowledge works there.
22. As a maintainer on Linux CI, I want fixture file names to match their real case, so that the
    tests pass on case-sensitive file systems.

## Implementation Decisions

- **The core** is a folder inside the editor, reached only through one front door (`@/core`). It is
  plain TypeScript: no Vue, no browser types, no Web MIDI, no logging into the app. Its own
  TypeScript settings leave out the browser types, so a stray `window` or `Blob` fails the
  type-check (Decisions 1, 2, 9).
- **First move:** the mapping model (`MappingDocument`, `Row`, `Header`, `Variable` …), the `.MAP`
  reader and writer, the JSON reader and writer, the HTML/Markdown text export, and the check of
  uploaded JSON against its schema. Classes and names keep their shape; this is a move, not a
  redesign (Decisions 4, 9). The lookup tables move along only as far as the reader needs them; the
  generated tables replace them in plan 0002.
- **The front door** offers, in words: read `.MAP` bytes → mapping; write mapping → `.MAP` bytes;
  read JSON text → mapping + Annotations; write mapping + Annotations → JSON text; mapping → HTML or
  Markdown text. Exact names are the builder's choice and are reviewed.
- **Writing returns plain bytes** (`Uint8Array`); the app wraps them into the download. Today's
  writer builds a browser `Blob`, which the core may not use.
- **Unknown bytes are kept as read** (Decision 5): the 12 filename bytes as read (today the editor
  trims and re-pads with `00`), the 40 header bytes 30–69, row words 6–9. A new or renamed mapping:
  filename padded as the device pads it (the name, one `00`, then spaces), header bytes 30–69 `FF`, row words 6–8 `FFFF`, word 9 `0`.
- **Annotations** (row comments, row colours, global comment) are their own object next to the
  mapping, read and written by the JSON functions only (Decision 6). The JSON shape itself does not
  change in this plan.
- **Errors and warnings** come back as results or as an error naming field and value; the core never
  logs. The app puts them into the log as today (Decision 10).
- **Table generator** (Decision 7) is set up by plan 0002, not here.

## Testing Decisions

- **One seam: the front door.** Tests put a file in and compare what comes out; they never look at
  how the core works inside, so the inside can be rebuilt (plan 0002) without rewriting tests
  (user, 2026-12-03, `/to-spec`).
- **A good test** checks what a user would notice: the bytes of a saved file, the number of rows,
  what a field decodes to. Not private functions or class internals.
- **Fixtures:** the 8 device files in `examples/` (FIVE, FOUR, ONE, SIX, THREE, TWO, BOUNCE1,
  TURING1), read in place with their real file names; `examples/Marvs_Tests/ExportTest.json` for
  JSON loading. Edge cases are built in memory, not committed as files.
- **Tests in the first step:**
  1. Every example: load `.MAP` → save `.MAP` is byte-identical.
  2. Every example: `.MAP` → JSON → `.MAP` is byte-identical.
  3. Saved files are 1502 bytes; header text, version, filename and variables at their offsets.
  4. Empty fields read and write as `0xFFFF`; an all-empty row round-trips.
  5. A JSON file with fewer than 70 rows loads as 70 rows.
  6. Row counts: FIVE 21, FOUR 28, ONE 9, SIX 9, THREE 28, TWO 33, BOUNCE1 12, TURING1 46.
  7. BOUNCE1 rows 0, 4, 8, 9 (Skip functions 4, 8, 26, 18) load and decode to skip count and
     condition.
  8. A new mapping is written as the device writes one (spaces, `FF`, `FFFF`, `0`).
  9. Annotations survive a JSON round trip and never change the `.MAP` bytes.
  10. The layer guard: no core file imports Vue, app folders or anything outside the core.
- **Prior art:** none in this repo (no test runner today). Ticket 03's inventory of the old scripts
  is the checklist; the UC4 Editor's round-trip tests are the model for the style.
- **Browser check** (architect): open, save, JSON export/import and the A/B slots behave as before.

## Decisions

1. **The core is a folder, `editor/src/core/`**, imported as `@/core`; not a separate package
   (user, 2026-12-03, grilling Q1). Why: a workspace costs build work now for a reuse (Ableton) that
   is long-term; the layer rule keeps the folder liftable.
2. **The one-way rule is checked by tools, not by hand** (user, 2026-12-03, Q2): the core has its own
   `tsconfig.core.json` with `lib: ["ES2022"]` and no DOM types (`window`, `Blob` fail the
   type-check), plus one vitest test that fails if a core file imports `vue`, `../composables`,
   `../components` or anything outside `core/`. The core uses `Uint8Array`/`DataView`, never `Blob`.
3. **The line between core and app** is the table above; AJV validation of uploaded JSON moves into
   the core (user, 2026-12-03, Q3).
4. **Moved step by step** (user, 2026-12-03, Q4, option b): the first step sets up the folder, vitest
   and the model and formats with round-trip tests; everything else moves when a plan first touches
   it (operand decoder and evaluators with 0002, the analyzer with the help line or the audit), each
   move with its tests.
5. **Unknown bytes are kept as read** (user, 2026-12-03, Q5): a `.MAP` loaded and saved without edits
   is byte-identical, filename padding included. A new mapping is written as the device writes one:
   filename padded as the device pads it (the name, one `00`, then spaces) (corrected 2026-12-04, below), header bytes 30–32 = `FF` (complete mapping), 33–69 = `FF` (new-mapping header replaced by 0002 Decision 15: v3.03 form), row
   words 6–8 = `FFFF`, word 9 (`SPECIALS`) = `0`. Fact (Appendix A): word 9 holds runtime skip flags
   the device clears on load; the 3s and 5s in FIVE are those flags (TWO has `FFF8`; FOUR only `0`;
   corrected 2026-12-04, branch review). Header bytes 30–32 are the
   v3.03 partial-mapping flag and row range (a feature for a later plan).
6. **Annotations** (row comments, row colours, global comment) are a separate object in the core,
   next to the mapping; the `.MAP` writer ignores them, the JSON writer carries them (user,
   2026-12-03, Q6). Whether our JSON moves to XOR's field names stays open (map fog).
7. **The table generator** lives in `tools/gen-tables/` (Node + TS, `npm run gen:tables` from
   `editor/`): it reads the gitignored `docs/references/nerdseq_mapping_coding.md` and a committed
   corrections file and writes `editor/src/core/tables/generated/*.ts`, committed with a "generated,
   do not edit" header. Build and tests use only the committed output (user, 2026-12-03, Q7). The
   shape of the tables is plan 0002.
8. **Vitest in `editor/`** (`npm test`), tests next to the code (`core/**/*.test.ts`); fixtures read
   in place from `examples/` with their real file names (`BOUNCE1.map`, case-sensitive CI). First
   seams (user, 2026-12-03, Q8): load → save byte-identical for all 8 examples; `.MAP` → JSON →
   `.MAP` byte-identical; 1502 bytes with header and variables at their offsets; `0xFFFF` = empty;
   JSON always gives 70 rows; row counts per example (FIVE 21, FOUR 28, ONE 9, SIX 9, THREE 28,
   TWO 33, BOUNCE1 12, TURING1 46); SKIP encoding of BOUNCE1 rows 0/4/8/9. Per-type limit tests wait
   for the 0002 tables. Source: wayfinder ticket 03's keep list.
9. **One entry point** (user, 2026-12-03, Q9): the app imports only from `core/index.ts`, never deep
   paths. The move keeps today's classes (`MappingDocument`, `Row`, …) and their shape; reshaping is
   for 0002 or later, so the move's diff hides no behaviour change.
10. **The core reports, the app decides** (user, 2026-12-03, Q10): the core never logs; it returns
    results with warnings or throws an error naming field and value. The app writes them to the log,
    a toast or the help line. `commands/index.ts` stops calling `useWarningLog`.
11. **Old code** (user, 2026-12-03, Q11): once the suite covers ticket 03's checks, delete
    `ai_working_folder/` and `editor/src/tests/dataModelValidation.ts`. `viewers/` stays. Deleting
    the three dead components stays a STATUS small item.

12. **Opening a file keeps every byte of its rows** (architect, 2026-12-04, from nerd-reviewer's
    step 2 review). Files open through the import dialog, which pastes rows; it copied only words
    0–5, so the device's skip flags (word 9, 3 or 5 in FIVE) were lost and load → save was
    not byte-identical. Now an import copies all 10 words of each row (whole-file and block imports
    alike), with "slot name" also the 12 filename bytes as read, and slots A/B store header bytes
    30–69 and the filename bytes. Rejected: replacing the document on a whole-file import (two
    import behaviours to explain) and accepting "identical except word 9" (weakens Decision 5).
    Changes nothing on the device: it ignores words 6–8 and clears word 9 on load.
13. **Filename padding corrected** (architect, 2026-12-04, from the device files): the NerdSEQ
    writes the name, one `00`, then spaces up to 12 bytes (`RANDOM` + `00` + 5 spaces); Decision 5's
    "padded with spaces" meant this. Appendix B's writer pads with `00` only; the device files win.
    Changed (user, 2026-12-04, plan 0002 Decision 15): those files came from older firmware; a new
    mapping is now written as v3.03 writes one (`EMPTY303.MAP`): version `03 03`, the name, `00` up
    to byte 27, two spaces, header byte 30 = `00`, 31–69 = `FF`.

14. **A whole-file import takes all 70 rows** (architect, 2026-12-04, step 2 browser check). The
    import dialog capped its range at the file's last used row, so the empty rows after it never
    came from the file; device files fill those rows differently by firmware (word 9 `0`, `5` or
    `FFFF`), and only TWO.MAP came back identical. Now the range reaches row 69, and when the slot is
    empty the dialog starts at rows 0–69 into row 0. A block import still picks its rows by hand.

15. **Slots A/B keep the `.MAP` bytes** (user, 2026-12-04, from nerd-ui and nerd-reviewer in step 2).
    A slot stores the bytes `writeMap` gives plus the Annotations, and comes back through `readMap`:
    one reader, so nothing extra has to keep unknown values a second time. Old slots are not converted
    (the user backed up the files they need): a slot in the old form comes back empty, with one debug
    line in the log. Warnings from reading a slot back go to the debug log only; they were shown when
    the file was opened. The lock state survives a reload; undo works for edits made after a reload
    (the undo stacks were never kept across a reload, `useActionHistory.ts`; corrected 2026-12-04).

16. **Import becomes a core function, in step 4** (user, 2026-12-04, from nerd-ui in step 2): "import
    rows and header into a document" in the core, so a test covers import → `writeMap` for every
    example file. Waits for the two questions under "Open questions"; its options are part of the
    core's front door and go to the user before nerd-core builds it.

17. **JSON in the core** (user, 2026-12-04, nerd-core's step 3 proposal): the front door gets
    `Annotations { rowComments, rowColors, globalComment }` (plain records, no `Map`),
    `readJson(text)` → `{ document, annotations, warnings }` (throws an error naming the field on bad
    JSON or a failed schema check) and `writeJson(document, annotations)` in today's shape;
    `MappingDocumentParser` leaves the front door. The global comment moves into the Annotations and
    off `MappingDocument` within step 3. Reading JSON keeps unknown values with a warning, through the
    same row decoder as `readMap` (Decision 5). No JSON field for the 12 filename bytes: a name not
    padded as the device pads it comes back device-padded after `.MAP` → JSON → `.MAP`. The user
    prefers moving our JSON to XOR's project-JSON names (`sourceBase` … `specials`,
    `mappingVariable`) over fields of our own; keeping JSON from older editor versions readable is
    not needed. That move is its own plan; the core keeps the JSON shape in one place for it.

18. **What a block import takes** (user, 2026-12-04, the two questions of Decision 16): a block
    import takes the rows, never the file's name or version. An import is one step you can undo
    (no longer clears the undo history). The file's variables are *merged*: a variable the imported
    rows use that is already in use in the mapping moves to a free letter, and the imported rows
    are changed to match. The merge needs every place a row refers to a variable or a row
    (Appendix A); it is its own plan, 0010.

19. **Partial files** (user, 2026-12-04): a file flagged partial (Appendix A byte 30 = `01`) is kept
    as read (Decision 5), and `readMap` warns when it reads one: "This file is partial: on the
    NerdSEQ it only replaces rows X–Y, without variables or name." Opening a partial file as a block
    import of its rows, and saving rows as a partial file, is plan 0011. When byte 31 or 32 is not a
    row (above 69), the warning says the range is not 00–45 instead (architect, 2026-12-04).

20. **Empty slot** (user, 2026-12-04, branch review): a slot is empty when no row is in use (any of
    words 0–5 not `FFFF`) **and** every variable is 0, as plan 0010 Decision 1 counts "in use". A
    slot with hand-set variables gets a block import, so its variables stay.

## Open questions

The test seam was confirmed in `/to-spec` (user, 2026-12-03): one seam, the core's front door.
Open: the variable merge (Decision 18) is planned in 0010; its questions are there.

## Steps

Cut by `/to-tickets` (user, 2026-12-03): a straight line, each step checked in the browser by the
architect. Decision 10's "commands stop logging" lands with the later move of the undo commands, not
here.

1. **The core exists and reads files** — nerd-core · blocked by: none · Delivers: the core folder
   with its own TypeScript settings (no browser types), vitest (`npm test`), the layer guard test;
   the mapping model and the `.MAP` reader moved into the core behind `@/core`; the app loads files
   through it. Checks: tests 6, 7, 10 of "Testing Decisions" (row counts, BOUNCE1 Skip rows, layer
   guard); type-check and build pass. Browser: open each example file, rows and variables show as
   before; A/B slots restore. Done: 7e1ff53, browser check passed 2026-12-04 (8 files, row counts,
   BOUNCE1 Skip rows, preset library, JSON import, both slots restore, no console errors).
2. **Saving gives back the same file** — nerd-core · blocked by: step 1 · Delivers: the `.MAP` writer
   in the core, returning plain bytes; the app wraps them for the download; filename bytes kept as
   read, new or renamed mappings padded as the device pads it (the name, one `00`, then spaces); new rows written as the device writes them.
   App part (nerd-ui, Decision 12): an import copies all 10 words of each row and, with "slot
   name", the filename bytes; slots A/B keep header bytes 30–69 and the filename bytes.
   Checks: tests 1, 3, 4, 8. Browser: open FIVE.MAP, save, the saved file is byte-identical to the
   original (`cmp`); rename and save, name padded as the device pads it. Done: 45769d7 (core), 68b6283 + a48ac49
   (app, Decisions 12 and 14); browser check passed 2026-12-04: all 8 example files byte-identical
   after import → save, after a reload and after a slot switch; redo; block import copies all
   10 words; 11-character name; new mapping as the device writes one.
3. **JSON and Annotations** — nerd-core · blocked by: step 2 · First, as its own commit, from the
   branch review of steps 1–2 (2026-12-04): the `.MAP` layout sizes (header 70, filename 12, header
   bytes 30–69, row 20 bytes) in one place in the core; one word in warnings, "base" (GLOSSARY);
   words 6–9 read in one place in `parsers.ts`; test 4 also reads a device empty row (words 0–5
   `FFFF`, word 9 `0`, e.g. FOUR). Then delivers: JSON reader and writer, the
   schema check of uploaded JSON and the Annotations (row comments, row colours, global comment)
   in the core; the JSON shape is unchanged. Checks: tests 2, 5, 9. Browser: add a comment and a
   colour, export JSON, import it, both kept; export `.MAP`, unchanged by them.
   App part (nerd-ui, Decision 15): slots A/B store `.MAP` bytes + Annotations and restore through
   `readMap`; the restore half of `useDocumentSerialization.ts` goes. Browser: every example file
   byte-identical after a reload and a slot switch, comments and colours kept, undo works after a
   reload, an old-form slot comes back empty without errors. Done: 15c1756 + 7744519 (core),
   9bca1f3 (app); browser check passed 2026-12-04: all 8 example files byte-identical after a reload
   and after a slot switch; comments (480 characters, umlauts, line breaks), colours and global
   comment kept across reload, slot switch and JSON export → import, `.MAP` unchanged by them;
   ExportTest.json loads; TWO, THREE, TURING1 `.MAP` → JSON → `.MAP` identical; a broken JSON names
   `/mappings/0/sourceType`; Markdown has "## Description"; undo/redo after a reload; lock kept;
   an old-form slot comes back empty, no alert, no console errors.
4. **Text exports and cleaning up** — nerd-core · blocked by: step 3 · Delivers: HTML and Markdown
   export in the core (the app does the download); `ai_working_folder/` and
   `editor/src/tests/dataModelValidation.ts` deleted after checking every check from ticket 03 is
   covered. Import as a core function (Decision 16), the dialogs call it (nerd-ui); with it, from
   the branch review: the range logic shared by `LocalImportModal` and `PresetLibraryModal` (no
   hard-coded `69`), "empty slot" means no row in use (not only no source), a file named `DEFAULT`
   brings its filename bytes too (Decision 12), the header copied by one core helper instead of
   field by field in `EditorApp.vue`. Decision 18: a block import takes rows only (never name or
   version), is one undo step, and until 0010 leaves the variables alone with a warning when the
   imported rows use variables (0010 Decision 6; replaced by the variable merge, 0010 step 1,
   `c83d3e9`); a whole-file import into an empty slot takes all
   70 rows and the 16 variables. The dead `useFileHandling.readFile` goes. Checks: a test
   per export on one example file; import → `writeMap` byte-identical for every example file.
   Browser: HTML and Markdown export as before; the import dialogs as in step 2's check.
   Progress: 27d53f2 (exports in the core, cleanup; browser check passed 2026-12-04: BOUNCE1
   Markdown with comment and "## Description", 70 rows, hex rows and labels with abbreviations; HTML
   renders, Skip rows whole, hover labels; no console errors). Ticket 03: checks 1–7, 9, 10 covered; 8 waits
   for the 0002 tables; 11 dropped (112 labels break the 4-character rule, Appendix A labels vary).
   Import (user, 2026-12-04, nerd-core's proposal): `importMapping(into, from, choice)` →
   `{ document, annotations, rows, cut, warnings }` on `MappingWithAnnotations` pairs, a new
   document (the app makes one undo step), `isEmptyMapping` (no row with any of words 0–5 in use);
   a whole-file import always takes the name (the "Slot name" checkbox goes); row comments and row
   colours each have their own checkbox; a block import also warns about row references (not
   shifted until 0010). Core part: ea9bdce (`importMapping`, `isEmptyMapping`, internal
   `core/references.ts`: every place Appendix A stores a variable or row, for 0010). Done: 27d53f2,
   ea9bdce, bb5d188 (core), 22e77cd, 6ff61f1, 32e3504 (app); browser check passed 2026-12-04: all 8
   files whole-file → `.MAP` identical; one undo step per import, redo; DEFAULT name bytes; partial
   warning visible (toast + log); block import keeps name, version, variables and warns about
   variables and row references; comment/colour/global checkboxes on and off; preset library whole
   and block; locked slot; copy/paste/move/colour with undo; exports; no console errors after
   32e3504. "Insert at" clamps so a block always fits (no cut from the dialog).

## Out of Scope

In plain words: this plan builds the foundation and the safety net, not new features.

- A separate npm package for the core; the Ableton extension; the agent bridge (map fog).
- Reshaping the document model or the JSON shape (0002, map fog).
- Partial mappings (map fog).
- Moving the analyzer, evaluators and commands in the first step (they move with the plan that
  touches them).
- Fixing anything the tests turn up beyond the filename padding and new-row defaults: it goes to
  STATUS as a small item.

## Further Notes

- `word 9` is today called `unused4` in the model; renaming it `SPECIALS` is a STATUS small item,
  not part of the move.
- Source for the checks: wayfinder ticket 03 (`.scratch/nerdseq-v303/research/03-old-test-inventory.md`).
