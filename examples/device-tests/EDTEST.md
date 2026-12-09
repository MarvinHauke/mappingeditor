# EDTEST.MAP: device check for the editor's v3.03 values

Written by the editor's core (plan 0002), not on the device. Copy `EDTEST.MAP` into the `projects`
folder of the SD card and load it with Mapping screen → `SHIFT+NERD` → *Import Mapping*. It replaces
the current mapping; load your own mapping again afterwards.

Mapping name `EDTEST`, variable A = 5. Rows 06–09 have no source, so they never run: they are only
there to check how the device draws them. No row sends MIDI or I2C.

For each row, check that the device shows what the editor shows:

| Row | Source | Destination | What it checks |
|---|---|---|---|
| 00 | `CALC ADD  VA|64` | `SETV V B SRC` | operand B is the constant 100, drawn **inverted** as `64`. Running: variable B = 069 (5 + 100) |
| 01 | `CALC IF > 00TH` | `----` | a row operand and the threshold |
| 02 | `CALC INC  VC=0` | `----` | only operand A was picked; B is stored as `=0` |
| 03 | `SKIP 02<= 01=1` | `----` | SKIP with operands |
| 04 | `MCC TC 1  14|7F` | `SETV V C INC^` | MIDI CC **event** mode: controller 20 (14), value 127 (7F). Send CC 20 = 127 on channel 1 (from the UC4): variable C goes up by 1 each time |
| 05 | `MCC TC 1  # 21` | `SETV V D SRC` | MIDI CC **level** mode, controller 21: variable D follows CC 21 |
| 06 | `----` | `I2C A CV  31\|01` | I2C address 31, port 1 |
| 07 | `----` | `I2C AESC  41\|05` | I2C disting ES.CO, address 41, port 5 |
| 08 | `----` | `DUAL NSA1 PSET` | Dualchord "Set Preset" |
| 09 | `----` | `MCON TC16 N300` | MIDI CC destination NRPN 300 (stored as 128 + 300) |
| 0A | `NRPN TC16 1234` | `----` | NRPN source number above 999: the device draws `1234` (photo, 2026-12-07) |
| 0B | `CV IN 1 VAL` | `CALC CLMP =0|VA` | v3.03 CALC as a destination: CV in 1 held to 0…5 |
| 0C | `VAR RW0B SRC` | `----` | VAR reading a row |
| 0D | `MIDI TC16 C-3N` | `----` | MIDI learn test (plan 0002 Decision 33): set the source function to `LRN`, play **E3** on channel 16. Does the extra become `E-3N`? |
| 0E | `MIDI TC16 GATE` | `----` | the same with `GATE`: does only the channel change? |

Divider (answered by the photos, 2026-12-07): `|` for CALC/SKIP and MIDI CC event, none for I2C.

Still to check: set row 0A's NRPN number to 5 with the encoder. Does the device draw `#  5`, `   5`
or something else? (The editor infers `#  5` for small numbers.)

Stepping (plan 0004 Decision 53):
- On row 05's extra (`# 21`), SHIFT+DOWN (large step down): what happens? And SHIFT+RIGHT on row
  04's extra at value `7F`: does it stop or wrap to `00`?
- On row 00's source base, step past the last base with SHIFT+RIGHT: does it stop or wrap?

CALC PASS (plan 0004 Decision 55): XOR's texts disagree ("Pass A if B is true" against "pass B
while A > 0"). Set a row to `CALC PASS` with two variables: which one is passed on, and when?

Mark mode (plan 0012), after the checks above:
- Delete row 00 with `SHIFT+UP+DELETE`. Row 01 (`IF >` reading row 00) and row 03 (SKIP reading
  row 01): what do their operands show afterwards?
- Mark only the source fields of two rows and insert or delete them: do only the source columns
  move, or the whole rows?

Photos for plan 0004 (rows, cursor, dividers, selectors, a long list and a number field done 2026-12-07); still missing:
1. Row 00's extra (`VA|64`) after `OK` in edit mode: the Mapping Selector's operand editor.
2. Mark mode: start a mark on row 01's source function, move right and down: a block of fields or
   whole rows?

Also note which characters the device's name editor offers (for the name field's rule).

Report back: the rows that differ, with what the device shows.
