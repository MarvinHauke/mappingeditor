# 0008 — Style consolidation and the xor.eu look

_Stage: draft (stub from the old REFACTORING_PLAN phase 7; wayfinder ticket 05). After the v3.03 map._
_Owner: nerd-ui · Depends on: 0005_

## Problem

The app's look is spread over 23 components: about 160 hard-coded colours and 75 spacings, buttons
styled two ways, panel headers, list items and scrollbars written several times. Every visual change
touches many files, and the planned restyle to the xor.eu look would have to touch all of them.

## Design

Two passes, the first with the appearance unchanged:

1. Consolidate: semantic CSS variables in `assets/styles/variables.css` (colours, success / warning /
   danger, spacing), a few utility classes, components moved onto them one by one.
2. Restyle to the xor.eu website look by changing the variables (out of scope of the v3.03 map;
   layout decisions there stay style-neutral).

## Decisions

None yet.

## Open questions

1. Does pass 1 wait for the layout (0005), so it isn't done twice on panels that change?
2. Does `docs/STYLING_GUIDE.md` become part of this plan?

## Steps

Not written.

## Out of scope

New components or layout changes (0005).
