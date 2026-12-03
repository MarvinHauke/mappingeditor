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

### The editor

**Help line**:
The single line at the bottom of the editor that describes whatever the pointer or focus is on, in the
manner of the NerdSEQ's own bottom line.
_Avoid_: status bar, tooltip, hint

**Assign**:
Giving a mapping row a received MIDI message as its source (channel, type and number).
_Avoid_: map, learn (reserved for the NerdSEQ's own MIDI Learn interface)
