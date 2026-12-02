# Issue tracker: feature plans and STATUS

Work is tracked in the feature plans and in `docs/feature-plans/STATUS.md`, not in GitHub Issues
(the upstream `XORElectronics/mappingeditor` is public; plans stay in the repo).

## Conventions

- **Spec:** a numbered plan, `docs/feature-plans/NNNN-<slug>.md`; the next number comes from the index
  in `docs/feature-plans/README.md`. The architect (`nerd-architect`) writes and owns the plans; other
  agents propose.
- **Ticket:** a step in the plan's "Steps", plus one line in `STATUS.md`: under "In work" while it is
  in work, under "Small items" or "Backlog" otherwise.
- **Handing a ticket to a builder:** the architect sends it by `SendMessage`, naming the files the
  builder may touch.
- **Triage state:** a tag at the start of the STATUS line, e.g. `[ready-for-agent]` (`triage-labels.md`).
- **Comments and open points:** the plan's "Open questions".

## When a skill says "publish to the issue tracker"

A small thing becomes a proposed STATUS line; a feature becomes a plan draft. Either way, send it to
the architect, who files it. Only the architect edits `docs/feature-plans/`.

## When a skill says "fetch the relevant ticket"

Read the plan the user or the architect names, and its line in `STATUS.md`.

## Wayfinding operations

Used by `/wayfinder`. The files are temporary and gitignored:

- **Map:** `.scratch/<effort>/map.md`.
- **Tickets:** `.scratch/<effort>/tickets/NN-<slug>.md`, front matter `type` (research | prototype |
  grilling | task), `status` (open | closed), `assignee` (the claim), `blocked_by` (ticket numbers).
- **Frontier:** open, unassigned, every `blocked_by` ticket closed.
- **Resolution:** a `## Resolution (date)` section in the ticket, `status: closed`, one line under the
  map's "Tickets resolved". Research output goes to `.scratch/<effort>/research/`.

When the effort is resolved, its decisions move into the plans and the `.scratch/<effort>/` folder is
deleted.
