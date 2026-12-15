# Feature plans

Design plans for the NerdSEQ Mapping Editor: the input to grilling and the record of its decisions
([skills workflow](../agents/skills-workflow.md)). The shared language is in [GLOSSARY.md](GLOSSARY.md),
the working state in [STATUS.md](STATUS.md); a new plan starts from [TEMPLATE.md](TEMPLATE.md). Owned by
the architect.

Stages: **draft** → **grilled** → **decided** (spec + steps) → **in work** → **built**.

## Index

| # | Plan | Stage | Owner |
|---|---|---|---|
| 0001 | [Architecture: the pure-TS core, layers, tests](0001-architecture.md) | built | architect, nerd-core |
| 0002 | [v3.03 parity: lookup tables generated from Appendix A](0002-v303-parity.md) | built | nerd-core, nerd-ui |
| 0003 | [Help line](0003-help-line.md) | built | nerd-ui |
| [0004](0004-field-display-picker.md) | Mapping fields as the device draws them; the field picker | done (2026-12-14, D60–62) | nerd-core, nerd-ui |
| 0005 | Layout: header, side columns, the table in the middle | built (2026-12-10); branch review | nerd-ui |
| [0006](0006-connections-midi-monitor.md) | Connections and the MIDI monitor | built: monitor steps 1–3; Assign later | nerd-core, nerd-ui |
| 0007 | [Simulation and debugger](0007-simulation-debugger.md) `[idea: not device-related]` | draft stub | nerd-core, nerd-ui |
| 0009 | Our JSON on XOR's project-JSON names (user, 2026-12-04, 0001 Decision 17) | not written; after 0001 | nerd-core |
| 0010 | [Block import merges variables](0010-variable-merge.md) | built | nerd-core, nerd-ui |
| 0011 | Partial mapping files (v3.03; 0001 Decision 19) | not written | nerd-core, nerd-ui |
| [0012](0012-mark-mode.md) | Mark mode: mark, copy, paste, insert, delete as on the NerdSEQ | steps 1–3 built; step 4 waits for the device checks | nerd-ui, nerd-core |
| [0014](0014-import-panel.md) | Import: replace first, a panel at the side | built (2026-12-09) | nerd-ui |
| [0015](0015-history-problems.md) | History and Problems: a simpler Log | built (2026-12-10) | nerd-ui |
| [0016](0016-publish-pages-docs.md) | Publish: GitHub Pages and the documentation | Pages live; documentation built, waits for a push | nerd-ui |
| [0017](0017-tour.md) | The tour and the welcome card | draft; after 0016 | nerd-ui |
| 0008 | [Themes: the prototype look, xor.eu, Bootstrap out](0008-style-consolidation.md) | in work: steps 1, 2, 4 done; step 3 (themes) open | nerd-ui |

The numbers are reserved by the wayfinder map `.scratch/nerdseq-v303/map.md` (charted 2026-12-02);
each plan is written when its ticket resolves. 0007 and 0008 are stubs from the old FEATURE_PLAN and
REFACTORING_PLAN (folded in by ticket 05; their open items are in STATUS). The old plan's MIDI "trace
mode" (5.1) is part of 0006, its draggable/dockable panels of 0005.

## Next, in dependency order

1. 0001 architecture, then 0002 v3.03 parity (the generated tables feed everything after).
2. 0003 help line, then 0004 field display and picker.
3. 0005 layout, then 0006 Connections and the monitor.
Later: the Assign flow, the project-JSON bridge, the agent bridge (MCP), 0008 style consolidation and
the xor.eu restyle, the user documentation site, 0007 simulation and debugger.
