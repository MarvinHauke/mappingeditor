# Working with the mattpocock skills

How the NerdSEQ Mapping Editor uses [mattpocock/skills](https://github.com/mattpocock/skills)
(plugin `mattpocock-skills`) together with the agent team (`CLAUDE.md`, "Agent team"). Adapted from
the UC4 Editor. Owned by the architect.

Two kinds of skills:
- **User-invoked** (marked **/**): only the user starts them, by typing the command in the
  **architect's pane**. The architect says when one is due.
- **Model-invoked**: agents call them themselves when the task fits.

Where things go (the "tracker" for every skill):

| Artifact | Place |
|---|---|
| Shared language | `docs/feature-plans/GLOSSARY.md` |
| Designs, decisions (dated, with who and why), specs | `docs/feature-plans/NNNN-*.md` |
| Plan index and dependency order | `docs/feature-plans/README.md` |
| Tickets | numbered **steps** in the plan, each with owner, blockers and checks |
| Working state, frontier, small items, backlog, ideas | `docs/feature-plans/STATUS.md` |
| Wayfinder maps (temporary) | `.scratch/<effort>/` (gitignored) |
| Device facts | `docs/references/` (gitignored vendor material) |
| Skill configuration | `docs/agents/` |

A skill that says "publish to the issue tracker" turns a feature into a plan draft and a small thing
into a STATUS line (`issue-tracker.md`). A skill that says "write an ADR" writes a dated decision with
its reason into the plan's "Decisions", and only for a decision that is hard to reverse, surprising
and a real trade-off.

## A feature, step by step

```
draft ─▶ grill ─▶ spec ─▶ steps ─▶ build ─▶ review ─▶ test ─▶ ship
 arch    /grill-   /to-    /to-     builder  reviewer  arch +   arch
         with-docs spec    tickets  (tdd)    (code-    user     (pr)
                                             review)
```

1. **Draft:** the architect writes `docs/feature-plans/NNNN-*.md` from `TEMPLATE.md` (stage *draft*):
   problem, proposed design, open questions with a recommended answer each.
2. **Grill:** **/grill-with-docs** (`grilling` + `domain-modeling`), or "grill me on 0002". Rounds of
   numbered questions; "yes" accepts the recommendation. Facts are looked up by the agent, only
   decisions go to the user. Terms land in the glossary as they settle; answers become dated
   decisions, `(user, 2026-12-02, grilling Q1–Q9)`. Done when no branch is open and the user confirms.
3. **Spec:** **/to-spec** rewrites the grilled plan into the spec shape and confirms the test seams.
   Stage *decided*.
4. **Steps:** **/to-tickets** cuts the plan into tracer-bullet steps: vertical slices through the core
   and the app, each demoable, each naming its blockers and owner. STATUS "In work" lists the frontier.
5. **Build:** the architect gives each frontier step to one builder (`nerd-core` or `nerd-ui`). The
   builder reads the plan, the glossary and the device facts, and works as `implement` does: `tdd` at
   the agreed seams, type-check and single test files often, the full suite at the end;
   `diagnosing-bugs` for hard failures, `codebase-design` for interfaces.
6. **Review:** `nerd-reviewer` runs `mattpocock-skills:code-review`: **Standards** = `CLAUDE.md` and
   the plans' decisions, **Spec** = the step and its plan, plus the `.MAP` format check. The builder
   fixes, commits by path and sends the architect a short overview with a browser test list. Every
   few steps of a long plan, and always before a PR, the architect asks for a **branch review**.
7. **Test:** the architect runs the browser test list (`browser-checks.md`); the user gets a short
   "try it yourself" list and what only they can check (the NerdSEQ itself). **A step is done** when
   its whole browser list has run; an item that couldn't run goes to STATUS as an open check.
8. **Ship:** when the user asks, the architect runs `scripts/pr-branch.sh` (it builds `marvin` from
   `dev` without the workflow paths), pushes `dev` and `marvin` to the fork (`origin`) and writes the
   PR body with `pr`. PRs to `XORElectronics/mappingeditor` come from the fork's `marvin`.

## Work that isn't a feature

| Situation | Skill |
|---|---|
| Too big or too unknown for one plan | **/wayfinder**: a map with decision tickets in `.scratch/<effort>/`; when resolved, the decisions move into plans and the folder is deleted |
| A question for someone else (e.g. XOR) | **/to-questionnaire** |
| Steps only the user can do | `wizard` (the architect generates a bash wizard) |
| Primary-source facts | `research` (cited file; for a wayfinder ticket under `.scratch/<effort>/research/`) |
| "What should this look like?" | `prototype` (throwaway, never committed) |
| New findings and bug reports | **/triage** (into STATUS "Small items" or "Backlog") |
| Ending a long session | **/handoff**, or the architect's `/compact` line |
| After a rough session | **/retro** |
| Architecture drift | **/improve-codebase-architecture** |

## Rules

- No code before a decided plan says what to build (except throwaway prototypes and hotfixes the user
  asks for).
- Decisions are dated and say who decided; a changed decision gets a new dated line.
- Use the glossary's words in plans, branches, commits, code and UI; a new word goes through
  `domain-modeling`.
- A contradiction with a decided plan is raised to the architect, never silently overridden.
