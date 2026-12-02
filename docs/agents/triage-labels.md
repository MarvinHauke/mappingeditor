# Triage labels

The skills' five triage roles, written as a bracketed tag at the start of a STATUS item
(`- [ready-for-agent] the operand picker stops at constant 8…`). The tracker is
`docs/feature-plans/STATUS.md` (`issue-tracker.md`).

| Label             | Meaning                                  |
| ----------------- | ---------------------------------------- |
| `needs-triage`    | Maintainer needs to evaluate this item   |
| `needs-info`      | Waiting on the reporter for information  |
| `ready-for-agent` | Fully specified, ready for an AFK agent  |
| `ready-for-human` | Requires human implementation            |
| `wontfix`         | Will not be actioned                     |

One extra tag marks scope, not triage: `[idea: not device-related]` — an idea that serves future
tooling (Ableton, MCP, other hosts) rather than the NerdSEQ device itself.
