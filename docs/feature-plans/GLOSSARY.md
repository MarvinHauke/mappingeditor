# NerdSEQ Mapping Editor

A browser editor for NerdSEQ mappings: the 70-row source → destination program of the NerdSEQ
sequencer, kept as `.MAP` files. Device words are spelled as the NerdSEQ displays them
(`docs/references/nerdseq_mapping_coding.md`, Appendix A, is the source for every label).

## Language

### The mapping

**Mapping**:
The whole program: 70 mapping rows plus the 16 variables and a name, as one `.MAP` file holds it.
_Avoid_: map (as a noun for the file), preset, patch

**Mapping row**:
One of the 70 lines of a mapping, a source triplet and a destination triplet, numbered `00`–`45` in hex.
_Avoid_: slot, entry, line

**Variable**:
One of the 16 named values `A`–`P` (0–`FFF`) that mapping rows read and write.
_Avoid_: register, parameter

**Annotations**:
What the editor keeps about a mapping that the NerdSEQ does not: row comments, row colours and the
global comment. Saved in the editor's JSON, never in a `.MAP` file.
_Avoid_: metadata, notes, editor data

**Label**:
The short name the NerdSEQ shows for a base, function or extra (`CALC`, `SETV`, `PLSE`), as listed in
Appendix A.
_Avoid_: abbreviation, short name, code

**Base**:
The first field of a row's source or destination half: what kind of source or destination it is
(`CV`, `CALC`, `GLOB` …). XOR's word (Appendix A `SOURCE_BASE`, project JSON `sourceBase`).
_Avoid_: type, source type, destination type

**Function**:
The second field: which one within the base (`CV` input 3, `CALC` operation `ADD`).
_Avoid_: subtype

**Extra**:
The third field; what it means depends on base and function (a value, a row count, two operands).
_Avoid_: parameter, option

**Operand**:
One of the two values a CALC or SKIP extra names, **A** (left) and **B** (right), as Appendix A
and the operand editor call them. XOR's web manual calls them Y and Z; manual text on the help line
is rewritten to A and B (plan 0004 Decision 61).
_Avoid_: Y, Z, parameter

**Lookup table**:
The list of every base, function and extra the NerdSEQ knows, with its label, long name and
effect text, as Appendix A gives them.
_Avoid_: data model, dictionary

**Unknown value**:
A base, function or extra the lookup tables do not contain. It is kept and saved as read and shown
as `F?9` / `E?9`, never cleared.
_Avoid_: invalid value, error value

**Reference**:
A place in a mapping row that names a variable or another mapping row (a Variable source, SetVar, a
CALC or SKIP operand, "selected by variable", "From Row/Var"), as Appendix A lists them.
_Avoid_: link, pointer

### The editor

**Check**:
One finding of the static analyzer (unused variable, read before write, two rows writing one
destination), listed on the Checks tab; most are hints, not errors. A user may mark it seen.
_Avoid_: problem, error (for the tab or the list), debug

**Empty slot**:
A slot with no mapping row in use (any of words 0–5 not `FFFF`) and every variable at 0. Opening a
file into it is a whole-file import; any other slot gets a block import.
_Avoid_: blank slot, new slot

**Whole-file import**:
Opening a file into an empty slot: all 70 rows and the 16 variables come in unchanged.
_Avoid_: load (for the dialog), open preset

**Block import**:
Taking chosen rows of a file into the current mapping at a chosen row; never the file's name or
version; one undo step. Its variables come in by the variable merge.
_Avoid_: paste, append

**Variable merge**:
What a block import does with the file's variables: a variable the imported rows use that is already
in use moves to a free letter, its start value with it, and the imported rows' references change to
match.
_Avoid_: variable remap, renumbering

**Help line**:
The single line at the bottom of the editor that describes whatever the pointer or focus is on, in the
manner of the NerdSEQ's own bottom line.
_Avoid_: status bar, tooltip, hint

**Help text**:
What an element tells the help line. For a mapping field, the device's words from Appendix A (label,
long name, effect); for the editor's own controls, what it does and the most common way to use it.
_Avoid_: tooltip, description

**Notice**:
An error or a result shown on the help line in place of the help text, until the pointer moves to
another element. A result names the action just done ("Done: Clear row 0C").
_Avoid_: status message, toast (toasts are separate)

**Field picker**:
The list that opens on a base, function or extra of a mapping row and offers what that field can
hold, label and long name per entry, in the manner of the NerdSEQ's Mapping Selector.
_Avoid_: dropdown, select, menu; "Mapping Selector" (the device's own screen)

**Mark**:
A rectangle of cells chosen in mark mode, to copy, paste, insert or clear, as on the
NerdSEQ. A **row mark** takes whole rows.
_Avoid_: selection, highlight

**Idle line**:
What the help line shows when nothing is under the pointer or in focus: a short summary of the
mapping.
_Avoid_: default text, placeholder

**Header**:
The one line at the top of the editor: logo, mapping name and description, slot switch, File and
Settings menus (plan 0005).
_Avoid_: toolbar, title bar

**Side column**:
A column of panels beside the mapping table. It pushes the table aside and never covers a mapping
field; its panels are grouped as tabs (plan 0005).
_Avoid_: sidebar, drawer, floating panel

**Area**:
One of the five parts of the editor's screen: header, left side column, mapping table, right side
column, help line. The documentation's introduction and the tour explain the editor area by area
(plan 0016).
_Avoid_: region, section, pane

**Tour**:
A guided walk through the areas in the editor itself: the screen dims, one area at a time is lit
with a card that explains it (plan 0017).
_Avoid_: walkthrough, onboarding wizard, tutorial

**Welcome card**:
The card a first-time visitor sees, offering the tour, a preset or "Not now" (plan 0017).
_Avoid_: splash screen, intro dialog

**Documentation**:
The user pages beside the editor at `/documentation/`; they explain the editor and link to XOR's
manual for what the NerdSEQ does (plan 0016).
_Avoid_: guide, wiki, help pages

**Assign**:
Giving a mapping row a received MIDI message as its source (channel, type and number).
_Avoid_: map, learn (reserved for the NerdSEQ's own MIDI Learn interface)

**Clear**:
Empty the fields of a mark or the cursor row; whole rows lose comment and colour too.
Rows never move. _Avoid_: empty, delete (kept for command mode's delete-and-close-the-gap).

**Listening rows**:
The rows whose source half reacts to a MIDI message (type, channel, number; the port is not matched,
plan 0006 Decision 4). The MIDI monitor names them on each line. _Avoid_: listeners, matches.
