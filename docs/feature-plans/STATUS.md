# Status and next steps

The working state: what is in work, what waits for a check, and open questions. Maintained by the
architect. The order of features is in the [plan index](README.md#next-in-dependency-order); decisions
live in the numbered plans. Finished work is in the git history: when an item is done, delete it.

_Last updated: 2026-12-14 (0004 Decision 60 done)._

## In work

- **2026-12-14: plan 0016 (publish)**: the editor is live at https://marvinhauke.github.io/mappingeditor/
  (Pages from the fork's `dev`, the default branch; every push of `dev` publishes). `dev` pushed
  (1294c25). Documentation built and checked 2026-12-15 (steps 2–4, last 510087a), waits for the user's push; the tour is plan 0017 (draft). Open: a MIDI page screenshot (needs a MIDI input). No PR yet (user).
- **2026-12-14: plan 0004 Decision 60 done** (manual link on the help line; 2e1ab87, 228da68,
  0e5c17f; browser-checked). Step 12 (only the yellow link clicks, the table quiet under a picker; 1139f13, 3669dea, e826dce) checked. Decision 61 (the manual's short text, ≤ 80 chars; 2a97c80) and 62 (one-line picker footer, `(clear)`; 739983b) checked. Waiting on the user's own try.
- [idea] Decision 61 follow-up: manual entries written as ranges (`CV1 .. CV6`, `TR1..TR6`) could give their text and link to each label in the range. `npm run gen:manual` after XOR edits
  the manual. Not pushed.
- **2026-12-13: built and browser-checked**: 0012 D26, 0015 D13, 0008 D20–24 (shots
  `.scratch/nerdseq-v303/shots-0008-d20-24/`). Open: the user's verdict on the padlock and the orange;
  the help line's lock refusals are orange (1411774, 0e7ea7f, 19fbdbd, checked). Not yet clicked through: the
  unreadable-slot frame, toast ×, ghost cut symbol, log fold chevrons. Next: branch review, push, PR.
- **2026-12-08.** Plan 0004 is done (last step 3a3ebab). 0012 step 3 (mouse marking, stepping a mark,
  the mark replaces the row selection, Decision 16) committed d48b83f, browser-checked, all pass
  (shots `.scratch/nerdseq-v303/shots-0012-step3/`). 0012 step 4 waits for the user's device checks
  (EDTEST.md). nerd-ui's queue is empty; nerd-core stopped. Plan 0005 (layout) grilled 2026-12-09 (Decisions 1–26, prototype on port 5176); in work, steps 1–4 done (e242303, 6fa2984, 2bfa22e, 2c1ab72, a4adb2d, 100c7ac, 89a978c + adc96ac, b201d4a, 074a407, all checked); branch reviewed, fix round done (5eb42c1, 3e0c8df, 7fd81f5, 3ddf9a8); PR waits: the user wants the design finished first (0008 step 2);
  0006, 0009, 0011 are unwritten. Before a PR: nerd-reviewer reviews
  the whole `dev` branch. Dev server: pane `dev-server`, port 5174.

- **0004 field display and picker: done (2026-12-08); 0012 mark mode: steps 1–3 done, 4 waits for the device.**
  Left over from 0004, not yet checked as fixed: the import-preview ghost may still draw old text with
  an outline across the page width (redraw as device cells); an open Logs panel covers the top rows'
  destination half (0005). Q41 settled: Vitest also runs plain-TS app logic (user, 2026-12-09, plan 0005 step 1). Prototype handover note:
  `.scratch/nerdseq-v303/prototype-0004/NOTES.md`.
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

## Branch review fix round (2026-12-09)

From nerd-reviewer's branch review and the `/code-review` (Standards, Spec) of origin/dev..dev. The
user chose a fix round before grilling 0005.

- **nerd-core: done** (C1 bfd7b07, C2 326846c, C3 ba1a12d; reviewed, 671 tests).
  - C1 `skipOf(triplet)` (rows, condition, operands; `skipHolds` for the constants-only rule) from the
    core, so the app stops decoding SKIP (EditorApp.vue:794, useSkipAnalysis.ts).
  - C2 export `hexRow` and one `tripletOf` (now in blocks.ts, references.ts, rowWords.ts, a test) and
    one column ↔ (side, field) mapping (blocks.ts `COLUMNS`, blockStep, tableCursor, tableMark).
  - C3 `importMapping`'s "not imported" warning takes `rowName`, as the block warnings do.
- **nerd-ui: done** (6e6c857, 0590609 with 0012 Decision 19 `dd`/`yy`, 04b80db), browser-checked
  (A–I, K pass; shots `.scratch/nerdseq-v303/shots-fix-round/`). Then 1baef17 (active slot label on
  hover, locked slot closes the colour picker, the row detail shows `skipHolds` TRUE / FALSE / "?"),
  checked.
- [ready-for-agent] The row detail shows an empty half as `65535 0xFFFF 0b1111… TRUE`; it should
  show `----` and no TRUE/FALSE (older than the branch; nerd-reviewer, 2026-12-09). nerd-ui. With it,
  the "?" help wording: "?: depends on values while the mapping runs; only two constants are known
  here" (reviewer's proposal).
- **Bug fixed (user, 2026-12-09): after a MIDI learn the function stayed `LRN`.** nerd-ui d73f35f,
  browser-checked with a fake MIDI input (learn → TC1 / HC2 / TC3, undo, auto-advance ignores the
  note off, a second learn ends the first one's countdown, timeout text). Three causes, unknown
  which one the user hit: only the MIDI Monitor opened the inputs (a learn now turns MIDI on), the
  last learned message was refused forever, an earlier countdown ended a later learn. Not checked:
  the MCON destination learn (no such row in EDTEST).
  - [needs-triage] A row with both halves on LRN auto-starts only the destination.
  - [needs-triage] An MCC source learn of CC 6/38/98/99 is read as NRPN and not taken.
- **Later:** rowWords `operandsOf` repeats the core's `operandPair` (not exported).
- 0012 Decisions 20–21: core done (nerd-core 540011c, reviewed; D20 was already so, tests only).
  Delete texts fixed (nerd-ui 8ab4126), browser-checked: row 00 emptied, nothing moved, warning
  "Row 1 reads row 0, which was deleted", one undo restores it.
- EDTEST.MAP / EDTEST.md are test files (nerd-core b338b4e): every row's cells and a byte-for-byte
  round trip; 697 tests. EDTEST.md's table is loose about dividers (rows 01–03, 06–07) and spacing
  (`V  B`); the core follows the file's own divider line. The user's file, left unchanged.
- **No push or PR until the new UI (plan 0005) is done** (user, 2026-12-09).
- **Kept, decided by the architect:** PasteRow/Source/DestinationCommand stay so saved undo histories
  still replay; drop them with a history format version later.
- EditorApp and SelectionToolbar split: done with plan 0005 step 9 (074a407).
- [needs-triage] JSON → .MAP turns the filename's zero padding into spaces
  (OLDV22, OLDV30; header bytes 25–27); older than this branch; a format question for the user.

## Small items

- [needs-info] EVRY: XOR's web manual says "Create a pulse every x milliseconds", Appendix A says "1
  on one execution out of every B". Which is right on the device (v3.03)? The help line keeps
  Appendix A's text (0004 Decision 61, an exclusion in `tools/gen-manual-links/`); maybe tell XOR.

- [idea] The device's SHIFT+UP+DELETE deletes the cursor row without a mark; the editor deletes
  only a mark (0012) and hints "Mark the rows to delete first". Revisit if users miss it.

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
- Done (plan 0014, 13b5bef): a `.MAP` Replace drops the old global comment.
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
  RowRefBadge) go to `rowNumber`/`hexRow`; the core's copies are one `core/rowName.ts` since
  5cf0fcb, and the mark's block warnings follow the setting since 521b91c (nerd-reviewer, 0001 step 4, 0002 final review, 0010+0003 branch review).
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

- [idea] A setting for a larger table text size (plan 0005 Decision 25).

- [needs-triage] Resizable Source/Destination type, function and extra columns (old 0.11). Goes into
  0004 (fields as the device draws them) or 0005 (layout).
- [needs-triage] Status column between source and destination: `>` runs, `X` skip type, from static
  analysis first (old 0.11, 3.1); later the breakpoint column of 0007.
- [needs-triage] Drag-and-drop to move a single row, plus Alt+Up/Down (old 4.4).

**Analyzer, monitors, references**

- [ready-for-agent] LogMonitor (13 places) and MidiMonitor still hard-code #34cc99 / #F1F700; the new
  PanelFrame uses the theme. Plan 0008 (theme). nerd-ui.
- [needs-triage] Two open tabs on one slot overwrite each other's work (each saves its whole
  document); a "slot changed elsewhere" notice (storage / BroadcastChannel) would show it.

- Slot 1 lost row 00 (2026-12-09/10): closed. Cause: the one-click X on the Source title (now asks
  twice, 0005 Decision 33). Not restored: slot 1 is a working copy; `examples/EDTEST.MAP` is intact (user).
- Fixed (nerd-ui adc96ac, 2026-12-09): a reload or tab close within 1 s of the last change lost it
  (the slot is saved 1 s after the last change); a waiting save now runs on page hide. A second open
  tab of the app (the architect's test frames) also writes the same slot.
- Plan 0008 step 2 done (bb11d44 … f85485a, Bootstrap out, checked 2026-12-10). The 0005 prototype
  still runs for reference: http://localhost:5176/?w=1440&h=900 (pane `prototype-0005`; how in
  `.scratch/nerdseq-v303/prototype-0005/NOTES.md`).
- Plan 0008 step 2b (Decision 8: Variables Values | Uses like the device, flat Selection panel and
  side panels, one filter toggle style): done (da04f03 … 860e7b7), checked. dev ready for the PR when
  the user says.
- Variables' start values editable in the Variables panel: done (719c6a3; key help chips ff2d6f3),
  browser-checked 2026-12-10: 64 → hex 040, History entry, undo; ↑ / Shift+↑ steps; 4096 refused
  with the help-line reason. Not run: values above 4095 from a file, locked slot, narrow form.
- Undo comes back after a reload: done, e9a9190 (user, 2026-12-10), browser-checked: three edits,
  reload, redo/undo all three, table identical. Not run: imports, slot switching, stale marker.
- [ready-for-agent] The History list names a colour as "rgba(220, 53, 69, 0.35)"; say "red". With
  0008 step 2.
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

- Imports overhaul and the MIDI monitor lines: decided (user, 2026-12-09), plans 0014 and 0006.

- [ready-for-agent] No selected row, no row-number stop: plan 0012 Decision 24 (user, 2026-12-10). nerd-ui.
- [needs-triage] Core import style: ~60 core imports end in `.js`, others are bare; settle one
  style in one place (code review 2026-12-11). nerd-core.
- [ready-for-agent] One shared tab style and one column model (code review 2026-12-11): `.lc-tab`,
  `.rc-tab`, `.vp-tab`, `.ip-tab` are copies → one `.ui-tab` in controls.css; useLeftColumn /
  useRightColumn and leftTabs / rightTabs share one shape → one `useColumnTabs`. nerd-ui.

- [needs-triage] Two variable rule sets: the Variables `!` comes from the core's `usesOf` (read but
  never written / set but never read), the analyzer's 'variable-read-before-write' and 'unused-variable'
  use their own rules and words, so Checks and `!` can disagree. Put the analyzer's variable checks
  on `usesOf` (plan 0015 Decision 7). nerd-core, nerd-ui.

- Done (68d0332, checked with a fake input): the monitor shows poly aftertouch ("Poly 60 C-5", under
  A) and program change ("Program", its own toggle G). [needs-info] Device check: is PGMC's program
  number 0-based, as the editor assumes?
- Done (user, 2026-12-10; d789434, nrpnAssembler.ts, checked with a fake input): plain CC 6, 38, 98
  and RPN's CC 6 show as CCs; an NRPN shows 7-bit on CC 6 and updates in place to 14-bit on CC 38
  (16 → 2053); CC 99/98 selecting an NRPN show no line; two channels stay apart.
- [needs-info] Device check: does the NerdSEQ read NRPN values as 7 or 14 bits? Does a row on CC 6 or
  38 react to a plain CC 6 / 38? The editor waits 100 ms for an NRPN's parts; a slow controller that
  sends CC 99/98 once and then only CC 6 shows CC 6 lines. A lone CC 99 shows nothing.

- Done (plan 0014, 13b5bef): Add rows starts at row 0 when the block doesn't fit; an import is saved
  at once, so a reload right after keeps it.

- Done (cbd9704, checked in decimal; hex covered by tests): the Import panel's row numbers follow
  Row Index Format.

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

- [needs-triage] Command mode as in vim (`:`), its own plan (0013) after the PR (user, 2026-12-10):
  on the mark or the cursor row, e.g. `:color red` / `:color #3` to colour the marked rows; also
  panels (`:show log`), exports (`:save json`), register commands (0004 Decision 34), the
  delete-and-close-gap action (0012 Decision 21); completion per command and per argument.
- [idea: not device-related] Simulation and debugger: engine, transport, running light, breakpoints,
  mock inputs, execution history. Draft stub 0007.
- [idea: not device-related] Virtual MIDI ports (editor ⇄ DAW) and MIDI test injection (old 5.2, 5.3).
- [idea: not device-related] MIDI outputs in Connections, to test a mapping from the browser without
  the NerdSEQ (user, 2026-12-09; with the simulator, 0007).
- [idea: not device-related] Dependency graph of the mapping, exportable as SVG/PNG (old 6.2).
- [idea: not device-related] Per-row cost profiler in the simulator (old 6.3).
- [idea: not device-related] Community-contributed analyzer rules (old open question 5).

- [idea: not device-related] Generated lookup tables also written as plain JSON, for Ableton remote
  scripts and the remote-script MCP references (wayfinder Q23).
- [idea: not device-related] The editor's core in an Ableton extension (Extensions SDK, TypeScript);
  the UI stays in the browser.
