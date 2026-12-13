# 0007 — Simulation and debugger

_Stage: draft (stub from the old FEATURE_PLAN phases 2, 3, 6; wayfinder ticket 05). Long-term,
`[idea: not device-related]`; not on the v3.03 map._
_Owner: nerd-core (engine), nerd-ui (controls) · Depends on: 0001, 0002_

## Problem

A mapping runs on the NerdSEQ once per cycle (1 kHz). Today the editor can only analyse it statically:
the user can't watch the 70 rows run, step through them, or see what a Skip or Calc chain does with
real values before loading the file onto the device.

## Design

Proposed in the old plan, to be grilled:

- An engine in the pure-TS core (0001) that runs the rows in order: variables, Calc, Skip, SetVar,
  MIDI CC first; external sources from a mock input provider (constant, ramp, random, sine).
- Transport: play, pause, stop, step row, step cycle, continue to breakpoint; speed 1 Hz–1 kHz on a
  log scale; a BPM clock at 6 ticks per step.
- A running light on the row number (no row expansion); skipped rows flash grey.
- Breakpoints on the status column (backlog item): unconditional, conditional, hit count.
- The Variable monitor's disabled "Debugging" mode shows the engine's values.
- Execution history: a ring buffer of the last 100 cycles, scrubber, diff between cycles.
- Labelled "approximate": it validates logic; the device has the last word.

Long-term host: the same engine behind the agent bridge and an Ableton extension (map Q14, Q24).

## Decisions

1. **Its name is not "Debug"** (user, 2026-12-13, plan 0015 Decision 13): the simulation is a tool
   the user starts and steers, shown as Simulation or Run; the hidden Debug tab stays the developer's
   log, and Checks stays the analyzer's feedback.

## Open questions

1. Can the NerdSEQ send execution state back (SysEx telemetry)? A question to XOR.
2. Is it 6 ticks per step on every firmware?
3. Do variables keep their values across power cycles? Check the v3.03 references first.
4. Where do the Calc and Skip evaluators live, so the analyzer, the monitors and the engine share one
   (STATUS feature audit)?

## Steps

Not written.

## Out of scope

Exact firmware timing; hardware-in-the-loop testing.

- From 0004 (2026-12-07): the device's top line `MAPPING Hex:000 Dec:0000 Bool:0` (the cursor row's
  value) and the live red `X` on rows a SKIP skips belong here.
- Shift+Enter is kept free for the device's `SHIFT+OK`, executing the cursor row once (0004 Decision 49).
