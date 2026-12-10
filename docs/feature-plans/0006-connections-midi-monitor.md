# 0006 — Connections and the MIDI monitor

_Stage: built (steps 1–3); Assign and outputs later._
_Owner: nerd-ui, nerd-core · Depends on: 0005_

## Problem

The MIDI monitor adds a new line for every message, so a turning knob floods the list and the
current value of a controller is hard to find. It cannot pick an input, shows no state, and does not
say which mapping rows a message reaches.

## Design

The monitor in the Connections tab, after the UC4 editor's live view (map Q3–Q4, 2026-12-02):

- **One line per message**: interface (browser input), channel, type and number (e.g. CC 74 on
  channel 1). A new value changes the line in place, with its time, and the line flashes. Lines stay
  in order of first arrival.
- **Input drop-down**: "All inputs" and each input; the choice is kept across reloads; an unplugged
  input stays listed as "not connected" until another is picked.
- **MIDI clock** and other realtime messages are hidden.
- **Status line**: which input, listening or not, how many lines. **Clear** empties the lines.
- **NRPN** shows as one line (number and value), not as its CC parts.
- **Listening rows**: each line names the mapping rows that react to it (row badges); a click jumps
  to the row, pointing at or focusing the line lights the rows in the table. Open mapping only, in
  row order.

## Decisions

1. **Scope before the PR** (user, 2026-12-09, Q1): everything in Design; the Assign flow (replacing
   the 10 s learn, map Q5–Q6) comes after the PR in its own grilling round.
2. **Input drop-down** (user, 2026-12-09, Q2): as in Design.
3. **One line per message** (user, 2026-12-09): a line is interface, channel, type and number; the
   value and time change in place and flash; lines in order of first arrival.
4. **Which rows listen** (architect, 2026-12-09): a row listens when its source half reads that
   message type, channel and number (MCC: CC number; MIDI note: the note or "any"; NRPN: number;
   pitch bend, aftertouch by channel). The browser cannot tell which NerdSEQ port (TRS, USB host,
   USB device) a message would arrive on, so the port is not matched: a row on any port with the
   same channel counts. Revisit with Assign. The core gets one function for it (step 2).
5. **MCC event rows** (architect, 2026-12-09): a row that fires on one CC value is named for any value
   of its controller; the badge does not change with the value (no flicker). Revisit if it misleads.
6. **Monitor details** (architect, 2026-12-09, from the step 1 review): every message flashes its
   line, a repeated value too (it shows activity); at most 200 lines; notes are named as the device
   names them (`C-3` = note 36), through a core `noteName` (calcResult's, exported; nerd-ui moves it
   with nerd-reviewer's OK, as nerd-core is stopped).
7. **NRPN parts** (user, 2026-12-10): CC 6, 38, 98, 99 outside an NRPN are plain CCs; an NRPN is
   shown on CC 6 and updated in place when CC 38 adds the fine value. Done: d789434, checked.
8. **Follow** (user, 2026-12-10): a toggle in the monitor's filter row; while on, the line of the
   latest message is highlighted (the focus look of a line, not the flash) and kept in view, and its
   listening rows light in the table as when pointing at it; off, nothing moves. Kept across reloads. Done: e9a5730, checked
   2026-12-10 (CC 35/38 alternating: the dashed outline on the latest line, row 03 lit).
9. **MIDI outputs** in Connections, to test a mapping without the NerdSEQ (user, 2026-12-09), are
   later: STATUS ideas, with the simulator (0007).

## Steps

1. **Monitor lines** — nerd-ui · blocked by: none · one line per message, in place, flash, order of
   first arrival; input drop-down (kept, unplugged marked); clock hidden; status line; Clear; NRPN
   one line. What the lines hold in a plain-TS module with tests. Browser test list with a fake MIDI
   input. Done: 4d7734f, 6236ef5 (core `noteName`), checked with two fake inputs (in place, first
   arrival, own line per input, C-3 / C-5, NRPN one line, clock hidden, Pad kept and "not
   connected", toggles, Clear, groups input · filters · list).
2. **Listening rows in the core** — nerd-core · blocked by: none · one core function: the rows whose
   source half reacts to a message (Decision 4), through the front door; tests on EDTEST and edge
   cases built in memory. Done: dfda0af (`listeningRows(document, msg)`, 28 tests).
3. **Rows on the lines** — nerd-ui · blocked by: 1, 2 · each line names its rows (RowRefBadge), click
   jumps, pointing or focus lights them; the lines are items of the Connections list group
   (plan 0004 Decision 58). Done: 9061bd2, checked (CC 35 ch 1 → 0, CC 19 ch 2 → 29, CC 120 "no row
   reads it", pointing lights the row, Enter scrolls to it). Fix asked: the value and time columns
   shift on lines with badges; the badge cell gets a fixed width. Done: f781305, checked.

## Out of scope

Assign (after the PR), MIDI outputs and test injection (ideas), virtual ports, the live trace of
what a message does through the mapping (0007).
