# Status and next steps

The working state: what is in work, what waits for a check, and open questions. Maintained by the
architect. The order of features is in the [plan index](README.md#next-in-dependency-order); decisions
live in the numbered plans. Finished work is in the git history: when an item is done, delete it.

_Last updated: 2026-12-02 (scaffold from the UC4 Editor, wayfinder ticket 04)._

## In work

- **Wayfinder map `.scratch/nerdseq-v303/map.md`** (charted 2026-12-02): v3.03 parity, help line,
  device labels, layout, Connections + MIDI monitor. Frontier: ticket 05 (fold the old plans) and
  ticket 06 (plan 0001).

## On hold

- **Git housekeeping** (user, 2026-12-02), until the user says push: run `scripts/pr-branch.sh`,
  push `dev` and `marvin` to the fork, then delete `Marvin` on the fork (closes XOR PR #6, accepted)
  and on XOR. Local `main` has unpushed `1c87238`, not in `dev` or `marvin`.

## Small items

- [needs-triage] DUAL destination extras ≥68 were re-keyed in v3.03 (`Set Preset` 150 → 160); the
  editor writes the old keys. Decided in 0002.

## Backlog

_Filled from FEATURE_PLAN.md and REFACTORING_PLAN.md by wayfinder ticket 05._

## Ideas

- [idea: not device-related] Generated lookup tables also written as plain JSON, for Ableton remote
  scripts and the remote-script MCP references (wayfinder Q23).
- [idea: not device-related] The editor's core in an Ableton extension (Extensions SDK, TypeScript);
  the UI stays in the browser.
