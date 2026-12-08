# Status and next steps

The working state: what is in work, what waits for a check, and open questions. Maintained by the
architect. The order of features is in the [plan index](README.md#next-in-dependency-order); decisions
live in the numbered plans. Finished work is in the git history: when an item is done, delete it.

_Last updated: 2026-12-08 (team restarted)._

## In work

- **2026-12-08 (team restarted).** Done and browser-checked: 0008 step 1 Graphite (10dd273), Vim
  keys default (ad3b90a), 0004 step 3 app (1f2bddd, all 10 checks on a build of HEAD). Core done:
  0004 step 4 (1ab68ec `partBoxes`, `typedPart`), step 7 (ceb5f57 `listFolds`, Decision 56),
  numberBox `hex` (debc553). 0012 step 1 app (082fe75), Ctrl/⌘+X (1b661ea, Decision 14), number
  box `hex` in the app (5f20b96): browser-checked, all pass; error toast checked. 0004 step 4 app
  (0e8009d, d440eab): checked, all pass. 0004 step 8 core done (dc2c82f, ba48d27). In work: nerd-ui
  0004 step 9 (? key help, clean-up), then 0012 step 3 (mouse, stepping a mark, the mark replaces
  the row selection); nerd-core: insert/delete warnings name rows per Row Index Format. 0012 step 4
  waits for the user's device checks. Done and checked:
  0004 step 5 app (8ead7ea), row long names per setting (2238d9f, Decision 21 addendum).
  0004 step 7 app (4f5a177) checked; editors open above their cell near the window bottom and
  the highlight scrolls in after typing (495690b) checked. 0004 step 8 app (40762ce) checked. 0012 step 2 app (f365cb3) checked, mark help fits at 1000px. 0012 step 2 core done
  (69c99a5: insert, `deleteRows`, annotations move in the core; Decision 15). nerd-core stopped
  (nothing specified for it: 0005, 0006, 0009, 0011 need writing and a grill first). Dev server: pane `dev-server`,
  port 5174; it hot-reloads while nerd-ui saves, so check keyboard flows on a build of HEAD.

- **0004 field display and picker, 0012 mark mode: in work** (2026-12-07; 0004 Decisions 1–50, 9
  steps; 0012 Decisions 1–12, 4 steps). Step 1 (cells and cursor): core committed (3e3a27b), app
  committed 539b4b1, CLAUDE.md updated. Step 2 (field picker): done, core 7096adf, app 01300bb. Step 6 (stepping): done, core 7ec3a6e, app 013f887, undo fix 632aa4d (browser-checked on a build). Step 3 core 0f8c486; step 5 core with nerd-core. 0012 step 1 core 85da409. nerd-ui: 0008 step 1 (Graphite). 0012 step 1 (mark, copy, paste over, empty): core part with nerd-core. Design answered (Q42–Q45, plan 0008: Graphite default, xor.eu dark/light themes, green style and Bootstrap out); 0008 step 1 next for nerd-ui. Q41 (vitest for plain-TS app logic) still open.
  Notes for later steps: step 8, `fieldHelp` uses `cellText(...).text` (help line says `VA64`,
  `31|01`; the cells `VA|64`, `3101`); the import-preview ghost still draws old text and its
  outline spans the page width (redraw as device cells); an open Logs panel covers the top rows'
  destination half (0005); step 5, the CALC/SKIP comparison long names repeat the label (`IF <` reads "IF <") and should read as the device's sentence ("If A < B", Decision 45). Prototype done (8 passes); handover note
  `.scratch/nerdseq-v303/prototype-0004/NOTES.md`.
  Prototype up (nerd-ui, 2026-12-07): `.scratch/nerdseq-v303/prototype-0004/`, own Vite on
  http://localhost:5175/ (restart: `cd editor && node_modules/.bin/vite --config
  ../.scratch/nerdseq-v303/prototype-0004/vite.config.mjs`). Architect-checked, no console errors.
  Core gaps found
  (for the steps): effect sentences with Y/Z (guide §4), run mark `>`/`X`, operand group names,
  next/previous value for stepping, picker-entry help wording, list ranges from Appendix A for
  folding, destination scaling (§11), the two halves of a packed cell.
- **Wayfinder map `.scratch/nerdseq-v303/map.md`** (charted 2026-12-02): v3.03 parity, help line,
  device labels, layout, Connections + MIDI monitor. Frontier: ticket 10 (plan 0005, layout) once 0004 is built; ticket 09 closed 2026-12-07.
- **0003 help line: built (2026-12-06).** All nine steps browser-checked; user checks below
  (Reduce motion). Not yet pushed.
- **0010 variable merge: built (2026-12-06).** Not yet pushed.
- **0002 v3.03 parity: built and closed (2026-12-05).** All steps, including 5c (80a062f) from the
  final branch review, done and browser-checked. Waiting on the user: the device checks below, then
  the PR from the fork's `marvin` (pushed 2026-12-05 with `dev`; the `Marvin` branches on the fork
  and on XOR are deleted, PRs come from `marvin` from now on).
  Browser checks: dev server pane `dev-server` runs on port 5174; load files as in
  `docs/agents/browser-checks.md` ("Load a file"); compare saves in the page, nothing downloaded.

## On hold

- **Local `main`** has the unpushed `1c87238` (title commit of the old XOR PR #6, closed
  2026-12-05), not in `dev` or `marvin`. Keep or drop: the user's call.

## Small items

- [ready-for-agent] The core's insert/delete warnings name rows in hex under DEC ("Deleted row 11
  · Row 0B reads row 0B …"): give them a `rowName` parameter like `pickHelp` (nerd-core, small;
  0012 step 2 check).
- [idea] The device's SHIFT+UP+DELETE deletes the cursor row without a mark; the editor deletes
  only a mark (0012) and hints "Mark the rows to delete first". Revisit if users miss it.

- [needs-triage] Every base in the field picker gives the help line "no description from XOR"
  (`pickHelp` falls back when there is no effect text and never repeats the name), while the list
  shows a short text beside each base. Correct per Decision 57 but reads odd; maybe say what
  picking the base leads to (nerd-core, small; 0004 step 8 check).

- [needs-info] On the device (EDTEST mark check, 0012 Decision 15): after inserting or deleting rows
  inside a SKIP n / CTRL block, does the device adjust the count? Do inserted rows' own row
  references change? If not, consider a help-line warning when an insert/delete spans such a block.

- [needs-triage] After a mark paste puts function/extra words under another base (F?/E?, or SKIP
  reading MCC words differently), the help line could add "N fields read differently under this
  base" (reviewer's idea, 0012 Decision 13). Decide after the EDTEST mark check on the device.

- [needs-triage] Fold names in the field picker are Appendix A's line text and differ between lists
  ("Variable A - P" / "Variable A-P", "Mapping rows 00 - 45h" / "ROW 0-69"). Normalise? (0004
  Decision 56.)

- [needs-triage] A file longer than 1502 bytes is read with warnings, not refused (a PNG renamed
  BAD.map opened the import dialog with 140 warnings); `parsers.ts` refuses only shorter files.
  Refuse anything not 1502 bytes, or name the size in the warning? nerd-core, small.

- [needs-info] For the user (0003 step 3): with macOS "Reduce motion" on (Accessibility → Display),
  a long help-line text stands still and ends in "…"; switching it with the page open switches the
  line. The architect could only simulate it.

- [needs-info] On the device: a MIDI source row (base MIDI) with a per-note extra, e.g. note on/off C3,
  then LRN and play E3: does the extra become note on/off E3? And with extra `GATE`, does only the
  channel change? (0002 Decision 33.)

- [needs-info] For the user / release notes: mappings saved by older editor versions with a MIDI CC
  destination NRPN number are read by the NerdSEQ one lower than the old editor showed (it wrote
  127 + n, the device reads 128 + n; 0002 Decision 29). The editor now shows what the device reads.

- [needs-triage] The generated tables add about 265 kB to the bundle (+40 kB gzip). If it matters,
  the generator can emit ranges as rules instead of entries (nerd-core, 0002 step 9). Low.

- [needs-info] NRPN source extras: 1000–9999 settled by the photos (the device draws `1234`, no `#`;
  0004 Decision 36). Small numbers still to check on the device (EDTEST.md: does 5 read `#  5`?).

- [needs-triage] Word 9 of a row is `SPECIALS` (runtime skip flags, Appendix A); the editor's
  `unused4` should say so. Settled by 0001 Decision 5 (kept as read, 0 for new rows).
- Decided (architect, 2026-12-04): ordinary copy/paste, clear and move keep carrying words 0–5 only;
  they are edits, not file loads, and the device ignores words 6–8 and clears word 9 on load.
- [needs-info] Name length settled: at most 10 characters (user's device check, 0002 Decision 22);
  the field allows 11 today. Which characters does the NerdSEQ allow in a mapping name? The writer encodes UTF-8
  and cuts at 11 bytes, so "MÜLL" can split a character. Proposal (nerd-reviewer): allow only
  `0x20`–`0x7E`, throw an error naming the character; the user can check the device's name editor.
  The name field takes at most 11 characters (e5abd21), but counts characters, not bytes; a name
  arriving another way (JSON `filename`, local import) isn't limited and shows whole until a reload
  cuts it. Idea (nerd-reviewer): one core helper `fitFileName(name)` used by the field and the
  loaders, once the allowed characters are known.
- [needs-triage] Opening a `.MAP` through the import dialog keeps the previous global comment, even
  with "Global comment" ticked (`EditorApp.vue:610` takes it only when the file has one). Settle
  with step 4's import questions.
- [needs-triage] `useFileHandling.readFile` is never called (files open only through the import
  dialog), so its JSON branch, nerd-core's "a JSON load replaces comments" included, is dead code.
  Delete in 0001 step 4.
- [needs-triage] After a slot switch the comment panel stays open on the row number that was open
  in the other slot (seen in the step 3 check). Low.
- [needs-triage] Undo history (nerd-reviewer, 0001 step 4): commands sit in a deep `ref`, so every
  command runs proxied (`ImportMappingCommand` holds two whole mappings): `markRaw` or a
  `shallowRef` for `slotHistories`. The history is written to IndexedDB after every command but
  never read back since 5bd0eb4 (2026-02, `initialize()` starts empty on purpose:
  `loadHistoryFromIndexedDB` is dead code): restore it or stop writing it (idea below).
- [needs-triage] `toHtml` keeps the old odd markup (`<table>` inside `<tr>`, an unopened `</tbody>`,
  Bootstrap class names); a `|` in a row comment, header text or filename breaks the Markdown table
  (nerd-core, 0001 step 4).
- [needs-info] Row colours should be the NerdSEQ's 16 pattern colours (user, 2026-12-04): red, light
  red, orange, yellow, light green, strong green, cyan green, light blue, deep blue, dark blue,
  magenta, brown, light grey, dark grey, white, black (JSON reference, VALUE_REFERENCE "Sequencer
  cell colour"). The editor has 8 and saves `rgba(…)` strings in the JSON. Needed: the device's
  actual RGB values (a screenshot of the device or XOR); proposal: save the colour number 0–15
  instead of a CSS string, with plan 0009 (JSON shape).
- [needs-triage] "Paste Available" (toolbar, rows copied, nothing selected) does nothing without a
  selection (old behaviour). Paste at row 00, at the first free row, or hide it? (nerd-reviewer,
  0003 step 4.)
- [needs-triage] `isRowInUse` lives in importMapping.ts and uses.ts imports it from there; move
  it next to the document model (nerd-reviewer, 0003 step 6).
- [needs-triage] Row numbers in messages follow the Row Index Format (as the help line does,
  0003 Decision 16): the analyzer's warnings say decimal ("set in Row 4"), rowReferenceService's
  move warnings and the core's parser warnings say hex, whatever the setting; the import dialogs'
  Start / To / Insert at take decimal numbers while their toast and undo text follow the setting;
  four more copies of the app's formatter (LogMonitor, VariableMonitor, useStaticAnalyzer,
  RowRefBadge) go to `rowNumber`/`hexRow`; the core has four hex-row
  helpers (parsers, importMapping, mapWriter, textExport), one exported from mapLayout
  (nerd-reviewer, 0001 step 4, 0002 final review, 0010+0003 branch review).
- [needs-triage] Two who-uses-what sources in VariableMonitor: the old useVariableUsage /
  buildRowReadersMap (Writers/Readers buttons, classes) and the core's usesOf (help text, 0003
  step 6). Move the panel onto usesOf and retire the old ones. The "variable in use" rule also
  lives in the idle line and importMapping's planRenames: one core helper (nerd-reviewer).
- [needs-triage] The A–P letter helper exists in about 8 places (nerd-reviewer, 0010 step 2): one core
  `variableLetter` used everywhere.
- [needs-triage] A core `cloneMapping` instead of copying through `importMapping` (nerd-reviewer,
  0001 step 4).
- [needs-triage] `services/rowValues.ts` `ShownValue.title` is now only used as `data-help`
  (RowCommentSection, VariableSourceExtra): rename it `help` (nerd-reviewer, 0003 branch review).
- [needs-triage] The header text ("NerdSEQ Mapping") is written as text + `00`, not from the bytes as
  read; all 8 examples come out the same. Strictly kept bytes would need `headerTextBytes`. Low.
- [needs-info] Switching a Variable source between a fader value and "From Row/Var" may leave a stale
  extra that the NerdSEQ didn't read after export (old FEATURE_PLAN 0.13; the user's own note says the
  description is unclear). Needs a repro with a device file.
- [needs-triage] Log source `'reference'` is declared and has an "R" filter in LogMonitor, but nothing
  logs with it: wire `rowReferenceService` warnings through `useWarningLog`, or drop source and button.

- [needs-triage] Move our JSON to XOR's project-JSON names: plan 0009, after 0001 (user,
  2026-12-04, Decision 17 of 0001); JSON from older editor versions need not stay readable. XOR's rows have no words 6–8, no filename
  or header bytes 30–69 and no Annotations: where those go needs a grill. Own plan or 0002.

## Backlog

- [needs-triage] The row detail's Source value shows the source extra as a value for sources whose
  value is only known while running (a CV input row: `65535 0xFFFF TRUE`). Like a row reference
  (0002 step 5c), it should read "?" until the simulator (0007).

- **Undo history across a reload.** It is saved to IndexedDB but never read back (5bd0eb4 left it
  out: commands restored at startup would point at the empty start document). Needs a design:
  restore after the slot's document, with commands bound to the live document.

- The static analyzer's rules (read before write, definition order after a row move, destination
  conflicts) into the core, on referencesOf / operandOf, with front-door tests (from plan 0002
  step 5b, 2026-12-04: they stay app-side there). Includes (0002 final review): the analyzers' own
  CALC||SKIP base lists (useStaticAnalyzer, useVariableUsage); the SKIP function rule ((N−1)·6 +
  condition, `/6` `%6`) decoded in useSkipAnalysis, useStaticAnalyzer and EditorApp, where the
  skip-active flag `Math.floor(fn / 6) + 1 > 0` is always true; rowWords' constantOperands /
  operandVariables wrappers to the front door.
- [needs-triage] `'----'` literals left in the app (VariableMonitor's
  `=== '----' || === 'EMPTY'`, 'EMPTY' dead): EMPTY_LABEL or test the key; fieldChoices' MCON
  controller list 0–127 from rangeLimits('mcon','controller') (0002 final review).
- [needs-triage] importMapping.test leaves out EMPTY303, TEST303 and the device-tests files (the 3.03
  header path); add them (0002 final review).

Open items from the old `docs/FEATURE_PLAN.md`, `docs/REFACTORING_PLAN.md` and
`docs/EditorApp_modules.md` (deleted 2026-12-02; read them in git history before `dev`'s fold commit).
Items a reserved plan will settle name it.

**Mapping table**

- [needs-triage] Resizable Source/Destination type, function and extra columns (old 0.11). Goes into
  0004 (fields as the device draws them) or 0005 (layout).
- [needs-triage] Status column between source and destination: `>` runs, `X` skip type, from static
  analysis first (old 0.11, 3.1); later the breakpoint column of 0007.
- [needs-triage] Drag-and-drop to move a single row, plus Alt+Up/Down (old 4.4).
- [needs-triage] Merge the global comment window with the filename field; shortcut to switch windows
  (old 0.12). Goes into 0005.

**Analyzer, monitors, references**

- [needs-triage] Warnings with several references fold out (old 1.2).
- [needs-triage] References: count per row/variable, click to jump from the Row and Variable monitors
  (old "search for references"; `RowRefBadge` covers part of it).
- [needs-triage] Variable monitor: Reads column, last-write time, precedence when a fader and a SetVar
  write the same variable, Calc chains deeper than one level (old 1.2.2, 3.3).
- [needs-triage] Row readers: circular-reference warnings, reference chains, most/least referenced
  (old 3.4 future list).
- [needs-triage] Global documentation (old 1.6, "revision needed"): author, version, changelog fields;
  JSON only. Waits for the "JSON on XOR's names" question (map fog).

**Import**

- [ready-for-agent] The import dialog appends by default ("Insert at" = first empty row), so a
  file that doesn't fit after the existing rows can't be imported until "Insert at" is set to 0 by
  hand (user, 2026-12-04: there is no row after 69). Improvement: when the selected rows don't fit,
  start at row 0, or offer "replace the whole mapping"; say why "Import Block" can't run. nerd-ui.

- [needs-triage] Reloading within about a second of an import loses the import: the slot is saved
  to the browser a moment later. Closing the tab right after an import would lose it too.

**Undo and presets**

- [needs-triage] Undo history UI: history panel or timeline, export/import of the history; variable
  initial values through undo (`SetVariableValueCommand`) (old 6.4 future list).
- [needs-triage] Preset library: more presets, metadata (description, tags, author), preview (old 7).

**Code health** (old REFACTORING_PLAN; the core split in 0001 decides where the pure parts go)

- [needs-triage] `VariableMonitor.vue` (≈1,250 lines): Calc evaluator out to the core, the two resize
  handlers into one composable, value formatting shared, rows section as its own component.
- [needs-triage] `LogMonitor.vue` template: `LogEntryRow.vue`, `UndoHistoryView.vue`.
- [needs-triage] `EditorApp.vue` (≈1,630 lines): row metadata (colours, comments) and import/preview
  logic still inside.
- [needs-triage] Style consolidation: ≈160 hard-coded colours and ≈75 spacings across 23 components
  into CSS variables and a few utility classes, appearance unchanged (old Phase 7). See 0008.

### From the branch review of 0001 (2026-12-04)

- [needs-triage] "↓ First free row" with the last row (45) in use lands on a used row; better a
  toast "No free row after the last row in use" and stay put. Title "Jump to first empty row" →
  "Jump to the row after the last row in use". nerd-ui.

- [needs-triage] The 10 row words are listed by hand in 6 places (`parsers.ts`, `mapWriter.ts`,
  `jsonFormat.ts` ×2, `importMapping.ts` ×2), the new-row defaults in 3; one `rowWords` /
  `rowFromWords` and one NEW_ROW constant, then the `unused1..4` → SPECIALS rename. nerd-core.
- [needs-triage] Annotations built from live state 4×, applied back 2×, picker type lists rebuilt
  2× (`useMappingImport`, `useDocumentSerialization`, `useRowEditing`): one composable. nerd-ui.
- [needs-triage] `usePresetImport.ts` does three jobs; ghost rows and used count are pure and
  untested (core, with tests); the range controls are in both dialog templates (one
  `ImportRangeControls.vue`); `LoadedFileResult` spreads the Annotations (return
  `{ document, annotations, warnings }`). nerd-ui / nerd-core.
- [needs-triage] Slot naming: messages say "Slot 1/2", `useActionHistory` "Slot A"; `=== 'A' ? '1'
  : '2'` 9×. One `slotLabel(slot)` and a glossary word. The toast-type union written 6×.
- [needs-triage] `toMarkdown(…, useAbbreviations)`: GLOSSARY avoids "abbreviation"; rename with
  0002. Core file style mixed (`.js` extensions, semicolons).
- Decision 10's "commands stop logging" (`commands/index.ts:57,62`) is deferred by the plan.

### From the branch review of 0001 steps 1–2 (2026-12-04)

Findings planned into steps 3 and 4 are in the plan; these are left, all judgement calls.

- [needs-triage] `unused1..unused4` (`snapshotHelpers.ts`, `RowWords`) name words that are now kept
  on purpose; word 9 is `SPECIALS`. Rename with the glossary.
- [needs-triage] The app logs the reader's warnings in two places: `useFileHandling.ts` and
  `usePresetImport.ts` (`readMapLogged`). One helper.
- [needs-triage] Leftovers of the import rename: several `@/core` import lines per file.
- [needs-triage] Core tests import `./index`, not `@/core` (the layer guard forbids `@/` in
  `core/`); CLAUDE.md's "through `@/core`" should say "through the front door".

### Feature audit: doubled and dead code (wayfinder Q17, collected as found)

- **Two evaluators.** Calc in `VariableMonitor.vue`, Skip conditions in `useSkipAnalysis.ts`; the
  simulator (0007) would be a third. One pure module in the core.
- **Two row-value displays.** RowCommentSection's value monitor and VariableMonitor's Rows section.
- **The empty source/destination triplet** is built by hand in `RowParser` and the commands.
- **Dead code** removed in 0001 step 4 (6ff61f1): `OpenFileModal.vue`, `MultiSelectionToolbar.vue`,
  `GlobalDocumentationPanel.vue`, `useFileHandling.ts`, `modules/formatters.ts`, `pastePresetBlock`,
  `importRowSnapshot`.

## Ideas

- [idea: not device-related] Command mode as in vim (`:`), e.g. commands on registers (user,
  2026-12-07, 0004 Decision 34).
- [idea: not device-related] Simulation and debugger: engine, transport, running light, breakpoints,
  mock inputs, execution history. Draft stub 0007.
- [idea: not device-related] Virtual MIDI ports (editor ⇄ DAW) and MIDI test injection (old 5.2, 5.3).
- [idea: not device-related] Dependency graph of the mapping, exportable as SVG/PNG (old 6.2).
- [idea: not device-related] Per-row cost profiler in the simulator (old 6.3).
- [idea: not device-related] Community-contributed analyzer rules (old open question 5).

- [idea: not device-related] Generated lookup tables also written as plain JSON, for Ableton remote
  scripts and the remote-script MCP references (wayfinder Q23).
- [idea: not device-related] The editor's core in an Ableton extension (Extensions SDK, TypeScript);
  the UI stays in the browser.
