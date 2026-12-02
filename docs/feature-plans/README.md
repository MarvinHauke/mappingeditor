# Feature plans

Design plans for the NerdSEQ Mapping Editor: the input to grilling and the record of its decisions
([skills workflow](../agents/skills-workflow.md)). The shared language is in [GLOSSARY.md](GLOSSARY.md),
the working state in [STATUS.md](STATUS.md); a new plan starts from [TEMPLATE.md](TEMPLATE.md). Owned by
the architect.

Stages: **draft** → **grilled** → **decided** (spec + steps) → **in work** → **built**.

## Index

| # | Plan | Stage | Owner |
|---|---|---|---|
| 0001 | Architecture: the pure-TS core, layers, tests | not written (wayfinder ticket 06) | architect |
| 0002 | v3.03 parity: lookup tables generated from Appendix A | not written (ticket 07) | nerd-core |
| 0003 | Help line | not written (ticket 08) | nerd-ui |
| 0004 | Mapping fields as the device draws them; the field picker | not written (ticket 09) | nerd-ui |
| 0005 | Layout: side columns and floating panels | not written (ticket 10) | nerd-ui |
| 0006 | Connections and the MIDI monitor | not written (ticket 11) | nerd-core, nerd-ui |

The numbers are reserved by the wayfinder map `.scratch/nerdseq-v303/map.md` (charted 2026-12-02);
each plan is written when its ticket resolves.

## Next, in dependency order

1. 0001 architecture, then 0002 v3.03 parity (the generated tables feed everything after).
2. 0003 help line, then 0004 field display and picker.
3. 0005 layout, then 0006 Connections and the monitor.
Later: the Assign flow, the project-JSON bridge, the agent bridge (MCP), the xor.eu restyle, the user
documentation site.
