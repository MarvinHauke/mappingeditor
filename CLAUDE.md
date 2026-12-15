# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Serena Setup

Serena is configured with `--context=claude-code --project-from-cwd` and auto-activates from `.serena/project.yml`. No manual `activate_project` call is needed.

## Project Overview

NerdSEQ Mapping Editor - A web-based editor for creating and managing NerdSEQ hardware mappings. The editor allows users to configure 70 mapping rows that route signals between sources (CV, MIDI, triggers, etc.) and destinations (CV outputs, MIDI, I2C, etc.) on the NerdSEQ sequencer.

## Development Commands

```bash
cd editor
npm install        # Install dependencies
npm run dev        # the editor (http://localhost:5173) and the docs dev server (5175, proxied at /documentation/)
npm run build      # Production build (runs type-check + build-only)
npm run type-check # TypeScript strict mode validation
npm run preview    # Preview production build
npm test           # Vitest (src/**/*.test.ts): the core and plain-TS app logic
npm run docs:dev   # the docs dev server alone (plan 0016)
npm run docs:build # documentation into dist/documentation/ (after npm run build)
npm run docs:preview # serve the built documentation
```

Tests cover the core and plain-TS app logic (plan 0005, Q41), never Vue components; they go in
through the front door (`@/core`, or the module's exported functions): input in, output out, compare.
Fixtures are the device's files in `examples/`, read in place with their real names
(`bounce/BOUNCE1.map`); edge cases are built in memory.

## Architecture

### Directory Structure

The user documentation is the top-level `documentation/` (VitePress; base `/documentation/` or `DOCS_BASE`, plan 0016 Decision 19), published with the editor on GitHub Pages.

```
editor/src/
├── core/                # The core: NerdSEQ knowledge, plain TypeScript (see "The core")
├── components/          # Vue components
├── composables/         # Vue 3 Composition API composables
├── commands/            # Undo commands (Set*, Move, Clear, Import, Batch); their snapshots and deserialisation
├── modules/             # App entry (main.ts) only
├── services/            # Business logic services
├── constants/           # Shared constants (colors, MIDI)
└── assets/              # Static assets (styles, images, fonts)
```

### Core Data Flow

```
.MAP/.JSON file → readMap/readJson → MappingDocument + Annotations → Vue UI → writeMap/writeJson/toHtml/toMarkdown → download
                              Vue UI → fieldHelp / usesOf → help line
```

### The core (`editor/src/core/`, plan 0001)

The NerdSEQ knowledge, separated from the screen: the test is _does it make sense without a screen?_
It moved in step by step (plan 0001, "Steps").

- **One front door**: the app imports only from `@/core` (`core/index.ts`), never from a core file.
  Reading a `.MAP` is `readMap(bytes)` → `{ document, warnings }`.
- **One-way**: components → composables → core. The core imports only from inside `core/`: no Vue,
  no DOM or browser types (`tsconfig.core.json` leaves them out), no Web MIDI. `layerGuard.test.ts`
  fails on a stray import.
- **The core reports, the app decides**: core code returns warnings or throws an error naming the
  field and value; the app writes them to the log (`useWarningLog`), a toast or the help line.
- **Unknown bytes are kept as read**; a new mapping is written as the device writes one (plan 0001,
  Decision 5).

### Key Modules (`editor/src/core/`)

- **core/documentModel.ts**: `MappingDocument` class containing 70 `Row` objects + 16 `Variable` objects (A-P). Each row has source/function/extra triplet and destination/function/extra triplet.

- **core/tables/generated/tables.ts**: the lookup tables (every base, function and extra with label, long name and effect), generated from Appendix A by `tools/gen-tables/` (`npm run gen:tables`). Read them through the front door: `describeRow`, `describeTriplet`, `choicesFor`, `operandOf`, `listFolds` (a long list's Appendix A ranges, plan 0004 Decision 56). **core/bases.ts** holds `SOURCE_BASE`, `DESTINATION_BASE`, `EMPTY_LABEL`; **core/fieldRules.ts** what an edit or a learn writes (`fitExtra`, `learnedExtra`, `rangeWord`; the number box: `numberBox`, `typedExtra`); **core/setField.ts** `setField`, what setting or clearing one field does to its half (plan 0004 Decision 51); **core/stepField.ts** `stepField`, one encoder step on a field (Decisions 39, 53); **core/sentence.ts** `halfSentence` (every base), `operandGroups`; **core/calcResult.ts** `calcResult`, a CALC's result from start values (Decision 24); **core/blocks.ts** `copyBlock`, `pasteBlock`, `emptyBlock`, `deleteRows`, a mark's cells and rows (plan 0012); **core/cellText.ts** `cellText`, a cell as the device draws it. **core/rowName.ts** `hexRow`, `RowName`: how the core names a row (callers pass the app's `rowNumber` for Row Index Format). **core/skip.ts** `skipOf`, `skipHolds`: what a SKIP half skips and when. **core/columns.ts** `columnOf`, `fieldOfColumn`: a mark's column (0–5) and its side and field; `tripletOf` reads a half's three words. **core/packedEdit.ts** `editPackedExtra` (one half of a two-value extra, Clear, MIDI CC level/event), `partBoxes`, `typedPart` (the I2C and MIDI CC boxes, plan 0004 step 4).

- **core/parsers.ts**: the `.MAP` reader behind `readMap` (internal `MappingDocumentParser`) for the 1502-byte binary .MAP format (70-byte header, 1400 bytes for 70 rows × 10 uint16 values each, 32 bytes for 16 variables). All values are Little Endian. `0xFFFF` (65535) represents empty/unused fields.

- **core/mapWriter.ts** / **core/mapLayout.ts**: `writeMap` (plain bytes; the app wraps them for the download) and the `.MAP` layout sizes, defined once.

- **core/jsonFormat.ts**: `readJson` → `{ document, annotations, warnings }` and `writeJson(document, annotations)`; the JSON shape lives in one place (`toJsonObject` / `fromJsonObject`); the schema check (Ajv) is in `core/jsonSchema.ts`. `Annotations` = row comments, row colours, global comment (plain records), never in a `.MAP`.

- **core/textExport.ts**: `toHtml(document, useBsStyles)` and `toMarkdown(document, annotations, useAbbreviations)`, plain strings; the app does the download.

- **core/importMapping.ts**: `importMapping` (whole-file or block import; the block's variables merge into free letters, `ImportResult.renames`, plan 0010), `isEmptyMapping`, `isRowInUse`.

- **core/references.ts**: the one reference list (every place a row names a variable or row): `referencesOf`, `moveRowReferences`; the variable rename stays internal.

- **core/fieldHelp.ts** / **core/uses.ts**: `fieldHelp(side, field, triplet, version, row?)`, the help-line text of a mapping field: the half's sentence, then the field's effect (plan 0004 Decision 43); `pickHelp` and `operandHelp`, the help line in an open picker (Decision 22); `scalingOf`, how a destination maps the value (guide §11); `usesOf(document)`, who reads and writes each variable and row (plan 0003).

- **core/listeningRows.ts**: `listeningRows(document, msg)`, the rows whose source half reacts to a MIDI message (type, channel, number; the port is not matched; plan 0006 Decision 4).
- **core/noteName.ts**: `noteName(note)`, a MIDI note as the device writes it (36 = `C-3`; null above 119).
- **core/manualLink.ts**: `manualLink(side, field, triplet, version)`, the field's place in XOR's web manual (base anchor plus a text fragment, plan 0004 Decision 60), from **core/tables/generated/manualLinks.ts**; regenerate by hand with `npm run gen:manual` (fetches the live manual), never in `npm test`.

### UI Components (`editor/src/components/`)

#### Main Application

- **EditorApp.vue**: the main component (~310 lines, wiring only): composes the composables and the shell template; the grid is in MappingTable.

#### Mapping table (plan 0004)

- **MappingTable.vue**: the 70 rows as the device draws them, the cursor and the popup that edits a field. No column headers: the help line names the field.
- **MappingRowLine.vue**: one row: number, source base/function/extra, run mark, destination base/function/extra; cell texts from the core's `cellText`.
- **FieldPicker.vue**: the field picker for base and function (the device's Mapping Selector): title and position, `----` first, typing filters, the walk base → function → extra.
- **FieldEditor.vue**: what opens at a cell: the field picker for base, function and a list extra, the number box for a number extra, PartBoxes for I2C and MIDI CC, the operand editor for CALC/SKIP.
- **NumberBox.vue**: the decimal number box of a number extra, with the ghost "64 → hex 40" (plan 0004 step 3).
- **PartBoxes.vue**: the two-value editor for I2C (address + port) and MIDI CC source (Level/Event, controller + value), side by side, Clear (plan 0004 step 4; core `partBoxes`, `typedPart`).

#### Frame and header (plan 0005)

- **AppShell.vue**: the frame: header, left side column, the table in its own scroll area, right side column, help line; in narrow windows a column folds to a strip that opens as a drawer (Esc, a click outside close it); sizes from `layoutRule.ts` (column states and widths, Variables form). **SplitHandle.vue**: a drag bar (Up/Down, double-click resets); **useRightColumn.ts**: the right column's split between Variables and History | Checks, kept across reloads (plan 0015 Decision 9).
- **LeftColumn.vue**: the left side column: tabs Selection | Connections, and Debug (**DebugLines.vue**: the debug lines, time · source · text; plan 0015; 0007 may grow it), Pin, the resizable split (**useLeftColumn.ts**, **leftTabs.ts**). **FoldTitle.vue**: a folded section's title line; a click opens it. **useFitSteps.ts**: folds and compacts the Selection panel by measured height so it never scrolls unpinned (plan 0005 Decision 22).
- **AppHeader.vue**: logo, mapping name, description preview (opens the full text), SlotSwitch, FileMenu, SettingsMenu.
- **SlotSwitch.vue**: slots 1 / 2, Lock (a padlock), Undo and Redo (plan 0005 Decision 37). A locked slot draws a dashed `--locked` orange frame with a "Locked" label round the table (AppShell `.as-tablebox`, plan 0008 Decision 24); orange always means locked. **HeaderMenu.vue**: the header's keyboard-driven menu; **FileMenu.vue** (open, preset library, the saves, Reset slot) and **SettingsMenu.vue** (row numbers, keys, auto-advance, panels, file info, Documentation ↗) use it.

#### Panels

- **PanelFrame.vue**: the frame of the Log and Connections panels (title line and body, theme colours).
- **GhostOverlay.vue**: the import preview: the incoming rows drawn in place of the table's rows, dimmed (all 70 for Replace, the landing rows for Add rows).
- **ImportPanel.vue**: the Import panel in the left column (plan 0014): File | Presets, "Replace slot N" (one undo step, saved at once), "Add rows instead…" with **ImportRangeForm.vue** (range, insert at, annotations); **useImportPanel.ts** its state, **importStart.ts** where added rows start (first free row, else row 0; plain TS).
- **MidiMonitor.vue**: the Connections tab (on by default): the MIDI monitor, one line per message (input, channel, type, number) whose value changes in place, an input drop-down, status line, filters, Clear (plan 0006); F (Follow) highlights the latest line and lights its rows (plan 0006 Decision 8); its lines from **monitorLines.ts** (plain TS).
- **VariablesPanel.vue**: variables A–P in the right column, tabs Values (one line per variable as on the device: T/F, decimal, hex, a thin bar) and Uses (WRITES and READS columns of row badges, the analyzer's `!`; pointing at one lights its rows in the table); two columns, then one line, when height is short (plan 0005 step 3); what it shows comes from **variableView.ts** (plain TS). A click on a value opens **VariableBox.vue**, the start value's number box (0–4095, one undo step; **variableEntry.ts**, plain TS).
- **RightColumn.vue**: the right side column: tabs Variables | History | Checks n (**rightTabs.ts**); Pin keeps History or Checks below Variables, with the split bar (plan 0005 Decision 36). **HistoryPanel.vue**: the active slot's edits (undone ones dim and struck through; a click goes back to that step and marks its rows, plan 0015 Decision 11) and notices (only what needs the user), ↓ download (history, notices, debug lines) and × (clears notices); **LogEntries.vue** draws it; texts from **logView.ts** / **historyView.ts** (plain TS). **ProblemsList.vue**: the Checks tab, the analyzer's current result (plan 0015 Decision 13), head ✓ · Row · Check, "All checks passed" when empty, seen marks, a click moves the cursor.
- **HelpLine.vue**: the help line at the bottom (plan 0003); elements speak through `data-help`, no `title` tooltips; its `?` button opens the key help.

#### UI Components

- **RowRefBadge.vue**: a row number badge (Row Index Format) that names a reading or writing row.
- **ConfirmEntry.vue**: a menu entry that asks for a second press (Reset slot).
- **DropDown.vue**: the app's own drop-down list (HeaderMenu style, ✓ on the current entry, keys as the menus), never a native `<select>`: the MIDI monitor's input, the learn interface (plan 0008 Decision 21).
- **SymbolIcon.vue** / **SymbolButton.vue**: the app's symbols as small inline SVGs (close, chevrons, download, check, cut, lock, lock-open) and the button around one (`.sym-btn`: at least 20×20, dim → bright, red only on an × that deletes; plan 0008 Decision 20). Never a text glyph for a button symbol.
- **ClearButton.vue**: the plain grey × that clears (red on hover; on a half it asks "Clear?" first).
- **KeyHelp.vue**: the `?` key help: every key from the key table, by area, in columns that become one in a narrow window (plan 0004 step 9).
- **ToastNotifications.vue**: Transient notification system for user feedback.
- **ValueRow.vue**: one value as the device draws it (T/F, decimal, hex, thin bar); the Variables lines and the Selection panel's value line.
- **SelectionPanel.vue**: the Selection panel (plan 0005 step 4): the mark, else the cursor row; **RowHalf.vue** (a half's three fields with long names, a click opens the field's editor, its value line, X clears after a second press), **RowCommentBox.vue** (one undo step on leaving the box; read-only and dimmed in a locked slot, still readable), **MarkComments.vue** (a mark of 2+ rows: one one-line comment field per marked row, empty ones too, at most 8, plan 0008 Decision 22), **ColorSwatches.vue**; what it shows from **selectionView.ts** (plain TS).
- **SelectionActions.vue**: its actions on the mark, else the cursor row (plan 0005 story 14); the table's block actions do the work.

#### Source/Destination Extra Components

- **OperandEditor.vue**: the CALC/SKIP operand editor: columns A and B, the half's sentence under them; each pick written at once (plan 0004 step 5).
- **OperandList.vue**: one column of it: operands by category (Variables, Rows, Nerd menu, Constants), folded but the current one; typing searches all.
- **LearnSection.vue**: MIDI learn in the Selection panel: interface, Start Learning, "Row 0D listening · n s" (plan 0005 step 6); the learn itself is **useMidiLearn.ts**, its texts **learnView.ts** (plain TS). A learn stays with its row when the cursor moves.

### Composables (`editor/src/composables/`)

- **useRowActions.ts**: row changes outside mark mode: clearing a row or a half, moving rows (undo commands).
- **useMarkMouse.ts**: marking with the mouse: drag, Shift+click, on cells or row numbers (plan 0012 Decision 4).
- **useTableStepping.ts**: the step keys on the cursor's value, the MIDI CC level/event switch (plan 0004 step 6).
- **blockStep.ts**: one step on a mark's extras through the core's `stepField` (bases and functions stay, plan 0012 Decision 18); empty and unknown stay. Plain TypeScript.
- **askAgain.ts**: the second-press rule (Reset slot, the X on a half): ask, then act within 4 s; Esc cancels. Plain TS.
- **slotGuard.ts**: a slot whose stored bytes cannot be read is kept as is and not saved over; it is held like a locked slot until Reset slot or an import (plan 0005 Decision 34). **slotLock.ts**: the one text every refusal reads ("Slot is locked", "Slot 2 could not be read; reset or import to use it"). Plain TS.
- **useMappingCache.ts**: A/B slot caching with IndexedDB persistence and lock state; a slot is saved 1 s after the last change, and a waiting save runs on page hide (**pendingSave.ts**).
- **useMidi.ts**: Web MIDI API integration, learn mode (10s timeout); NRPN assembly in **nrpnAssembler.ts** (plain TS: CC 6/38/98/99 outside an NRPN stay CCs; CC 38 adds the fine value).
- **useStaticAnalyzer.ts**: Logic validation and warning generation (unused vars, read-before-write, conflicts).
- **useWarningLog.ts**: the log: notices (info / warning / error, shown in History) and debug lines (Debug tab and the download only); toasts, slot restores and the like are debug lines.
- **keyTable.ts**: the one key table: the handlers dispatch from it, the `?` key help reads it (Vim keys only with the setting).
- **keyHelp.ts**: the key help's sections and lines from the key table. Plain TypeScript.
- **operandList.ts**: what an operand column lists (categories, folding, search) over the core's `operandGroups`. Plain TypeScript.
- **pickerList.ts**: what the field picker lists and says (title, filtered entries, position, entry help). Plain TypeScript.
- **numberEntry.ts**: what the number box says about what was typed (ghost text, refusal); stores through the core's `numberBox`, `typedExtra`. Plain TypeScript.
- **rowColorName.ts**: a row's stored colour as the theme's `--row-n`.
- **tableMark.ts**: the mark (plan 0012): what a rectangle of fields or whole rows covers, where a move takes its end, how it is said. Plain TypeScript.
- **useTableMark.ts**: mark mode in the table: the mark's state, its keys, its help-line text; the cursor is the mark's moving end.
- **useBlockActions.ts**: copy, paste over, empty, insert and delete rows of a mark through the core's `copyBlock` / `pasteBlock` / `emptyBlock` / `deleteRows` (plan 0012); one undo step each; the copied block stays across slots.
- **usePopupPlacement.ts**: where an editor opens at its cell: below, or above when there is no room below; chosen once so it does not jump.
- **useSkipAnalysis.ts**: `skippedBy`, the SKIP row that can skip a row (the X mark and its help line).
- **usePressOutside.ts**: closes a popup on a press outside it.
- **useKeyboardShortcuts.ts**: dispatches the table's keys from the key table.
- **stepKeys.ts** / **fieldChoices.ts**: which value a step key turns and by how much; the table's choices and picked labels from the core. Plain TypeScript.
- **useRowEditing.ts**: setting and stepping a field, what a MIDI learn writes, download helpers.
- **useActionHistory.ts**: per-slot undo/redo over the `commands/`, kept in IndexedDB and loaded back on reload and slot switch (park/activate); a stored history carries a `stateKey` of the slot it belongs to and is dropped with a Log line when it doesn't match. **historyStore.ts**: storing and rebuilding a history. Plain TS.
- **useDocumentSerialization.ts** (saving; the auto-save watches, the page-hide flush, restoring a slot) / **useMappingImport.ts** / **useImportRange.ts** / **usePresetImport.ts**: saving, importing (Replace or Add rows), the Import panel's row range, the preset library.
- **usePanelState.ts**: which panels show. **useSidePanels.ts**: the side columns' wiring. **useSelectionTarget.ts**: what the Selection panel and its actions act on (mark, else cursor row). **useAnalysisRun.ts**: runs the analyzer 300 ms after each change; its result feeds Checks and the Selection panel's warnings. **useImportPreview.ts**: the ghost rows of an import.
- **useVariableUsage.ts**: reads and writes per variable for the Variables panel (a candidate to fold into the core's `usesOf`).
- **tableCursor.ts**: where a cursor move lands (one stop per field plus the row number). Plain TypeScript.
- **focusZones.ts**: the three step sizes of moving (plan 0004 Decision 58): the table's groups (row number, source, destination; each half remembers its field) and the screen's areas. Plain TypeScript. **useAreaFocus.ts**: Ctrl/⌘+←/→ and F6 between the areas (`data-area`), each returning to its last focused item.
- **useSideNav.ts**: moving inside a side column: its groups (`data-group`, one Tab stop each, roving tabindex), arrows by position, Esc back to the table, a folded column's drawer.
- **useHelpLine.ts** / **helpLine.ts**: what the help line shows (mouse > focus > idle; notices: `showHelpError`, `showHelpResult`) and its texts (idle line, who reads/writes).

### Services (`editor/src/services/`)

- **rowReferenceService.ts**: Handles row reference tracking and analysis.
- **rowValues.ts**: the VAR and SETV values the Selection panel shows, from the core's references.
- **rowWords.ts**: `rowNumber` formats a row as Settings → Row Index Format says (`setRowNumberFormat`; hex unless the user chose decimal, plan 0005 Decision 35); `hexRow` for the device's own numbering.

### Constants (`editor/src/constants/`)

- **colors.ts**: Row background color definitions (drawn through the theme's `--row-n`).
- **midi.ts**: MIDI-related constants (interfaces, channels, learn mode).

### Theme (`editor/src/assets/styles/theme.css`, plan 0008)

Colours and a few sizes named by what they are for (`--bg`, `--surface`, `--fg`, `--dim`, …); Graphite's values. Components read these names and never write a colour value. Three text sizes only: `--text-size` 15, `--text-small` 13, `--text-tiny` 11. Shared controls in `controls.css` (`.ui-btn`, `.ui-input`, `.ui-check`), browser defaults in `reset.css`. No Bootstrap: never use its class names.

### Binary Format Reference

See `/docs/mapping_file_definition.txt` for the **pre-v3.03** .MAP spec the editor was built against.

### Local references (`/docs/references/`, gitignored — vendor material, never commit)

Authoritative for firmware **v3.03** (Nov 2026). Consult before implementing any mapping feature:

- `docs/references/nerdseq_mapping_coding.md` — XOR's official mapping programming guide. Appendix A (~line 1196) is the current .MAP definition + complete lookup tables (supersedes `docs/mapping_file_definition.txt`); §11 has per-destination value scaling; Appendix B is a reference writer.
- `docs/references/nerdseq-json-reference-revC/` — Project JSON (.NRD ↔ JSON, tools.xor.eu/jsonio) reference. `JSON_SCHEMA.md` §10 `projectExtra.sourceDestinationMapping` / `mappingVariable` hold the 70 mapping rows + variables A–P; `VALUE_REFERENCE.md` §10 is the mapping vocabulary.
- `docs/references/nerdseq-mapping-guide.pdf` — "The mapping field guide" (xor.eu/tutorials/mapping-guide/).
- `docs/references/nerdseq-manual-light.pdf`, `docs/references/nerdseq_manual_eng.odt` — full device manual.

## Important Constants

- **EMPTY_KEY**: `0xFFFF` (65535) - represents unused/empty field values.
- **Row count**: 70 mapping rows.
- **Variables**: 16 named variables (A-P), each 16-bit unsigned (0-4095).
- **MIDI interfaces**: TRS (channels 0-15), USB Host (16-31), USB Device (32-47), Learn (48).

## Key Features

### A/B Caching System

- Two independent mapping slots (A/B) with IndexedDB persistence.
- Lock function per slot to prevent accidental modifications.
- Auto-restore on page load.
- See `useMappingCache.ts`.

### Static Logic Analyzer

- Runs by itself after each change (300 ms, `useAnalysisRun.ts`); the result is the Checks tab's list, not log entries (plan 0015).
- Warning types: Variable Read Before Write, Destination Conflicts, Unused Variables.
- The count is on the Checks tab ("Checks 7"); the Variables `!` comes from the core's `usesOf` instead (plan 0015 Decision 7).
- See `useStaticAnalyzer.ts` and `useAnalysisRun.ts`.

### Mark, selection and row operations (plan 0012)

- **The mark** is a rectangle of fields or whole rows: Shift+M (Vim `v`/`V`), a drag, or Shift+click;
  copy, paste over, insert, clear and stepping work on it (`useTableMark`,
  `useBlockActions`). There is no Ctrl-click selection.
- **Row numbers**: a click marks that row (as `V`); Shift+click or a drag marks more. The cursor stops only on the six fields; there is no selected row (plan 0012 Decision 24).
- **A click beside the rows** (the table's empty area) ends the mark as Esc does (plan 0012 Decision 25; `besideRows.ts`).
- **Selection panel actions** (SelectionActions.vue) work on the mark, else the cursor row:
  Copy, Paste, Insert, Clear ("Clear rows 4–7": fields, and for whole rows comment and colour; no row moves; plan 0012 Decision 23), Move Up/Down, Colour (8 background colours). The mark ends with Esc or a click beside the rows (no End mark button, plan 0012 Decision 26).
- A locked slot allows marking and copying; changes are refused.

## Tech Stack

- Vue.js 3.5 with Composition API
- TypeScript 5.3 (strict mode)
- Vite 5.4
- AJV for JSON schema validation
- IndexedDB for client-side persistence
- VitePress 1.6 for the documentation (`documentation/`, `npm run docs:dev`; plan 0016)

## Plans and workflow

- **Plans:** `docs/feature-plans/`: numbered plans (the decision records), `README.md` (index and
  order), `STATUS.md` (working state, backlog, ideas), `GLOSSARY.md` (the shared language: use its
  words in plans, code and UI). No GitHub issues, no ADR folder.
- **How we work:** `docs/agents/skills-workflow.md`: the feature lifecycle draft → grill → spec → steps
  → build → review → test → ship with the `mattpocock-skills`, and which skill fits which situation.
  Read it before starting a feature.
- **Wayfinder maps:** `.scratch/<effort>/map.md` (gitignored); the current one is
  `.scratch/nerdseq-v303/map.md`.
- The old `docs/FEATURE_PLAN.md`, `docs/REFACTORING_PLAN.md` and `docs/EditorApp_modules.md` were
  folded into STATUS (backlog, feature audit) and the stubs 0007 / 0008 on 2026-12-02 and deleted;
  they are in the git history.

## Agent skills

- **Issue tracker:** the feature plans and STATUS. See `docs/agents/issue-tracker.md`.
- **Triage labels:** the five default roles plus `[idea: not device-related]`, written as a tag on a
  STATUS item. See `docs/agents/triage-labels.md`.
- **Domain docs:** single context, `docs/feature-plans/GLOSSARY.md`; the numbered plans are the
  decision records. See `docs/agents/domain.md`.

## Agent team

Peer Claude sessions that message each other (`SendMessage`), started by `scripts/agents.sh`
(`status`, `stop <name>`, `--resume <name>`, `DRY_RUN=1`; its header has the details):

| Name             | Agent file                     | Model  | Job                                                        |
| ---------------- | ------------------------------ | ------ | ---------------------------------------------------------- |
| `nerd-architect` | `.claude/agents/architect.md`  | opus   | lead; plans, tasks, contract decisions, browser checks     |
| `nerd-core`      | `.claude/agents/core.md`       | sonnet | pure-TS core: model, `.MAP`/JSON formats, tables, matching |
| `nerd-ui`        | `.claude/agents/ui.md`         | sonnet | the Vue app                                                |
| `nerd-reviewer`  | `.claude/agents/reviewer.md`   | opus   | read-only review, incl. the `.MAP` format check            |

- Flow: architect gives a plan step to a builder → builder → reviewer → builder commits → short
  overview with a browser test list to the architect → the architect runs it.
- **Code mode** (experimental) runs in core, ui and reviewer; the architect runs without it because
  Claude in Chrome is unavailable in code mode, so **only the architect runs browser checks**
  (`docs/agents/browser-checks.md`).
- **One agent per area.** Before editing a file, check `git diff <file>`; commit only your own files
  by path, `git commit -- <files>` (the index is shared).
- **Branches:** all work, the workflow included, is committed on **`dev`** (fork only). **`marvin`**
  is the PR branch for `XORElectronics/mappingeditor`, built from `dev` by `scripts/pr-branch.sh`,
  which leaves the workflow paths out (the list is in the script). So a commit touches either
  workflow paths or other paths, never both: the script stops at a mixed commit.
- Only the architect pushes or opens pull requests, and only when the user asks: push to the fork
  (`origin`) first; PRs come from the fork's `marvin`.
