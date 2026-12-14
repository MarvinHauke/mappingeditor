# 0016 — Publish: GitHub Pages and the documentation

_Stage: step 1 (Pages workflow) live since 2026-12-14; the documentation (/documentation/) is a draft, to be grilled._
_Owner: nerd-ui · Depends on: none_

## Problem

The editor runs only on a developer's machine (`npm run dev`). A NerdSEQ user cannot open it in a
browser, and there is no user documentation: the plans are written for us, not for users.

## Design

A GitHub Actions workflow builds the editor and publishes it on the fork's GitHub Pages
(`marvinhauke.github.io/mappingeditor/`). Later a static documentation site sits beside it under
`/documentation/` (draft, see Open questions).

## Decisions

1. **The fork publishes from `dev`** (user, 2026-12-14): every push of `dev` to the fork, plus a run
   by hand (`workflow_dispatch`). The workflow file `.github/workflows/pages.yml` is a workflow path
   (`scripts/pr-branch.sh`), so it stays out of `marvin` and the PR to XOR; XOR decides later whether
   it wants a page. Rejected: deploying from `marvin` (puts the file into the PR), by hand only.
2. **Relative base `./`** (user, 2026-12-14): one build works at the fork's address, a later XOR
   page and `npm run preview`. The two fetches of `/examples/` (`usePresetImport.ts`) go through
   `import.meta.env.BASE_URL`. Rejected: a fixed `/mappingeditor/` (tied to the repo name).
3. **Tests and build gate the page** (user, 2026-12-14): `npm ci`, `npm test`, `npm run build` (with
   the strict type-check) in `editor/`; if one fails, the old page stays. Node 24 (as local).
4. **Pages source** (architect, 2026-12-14): the repo's Settings → Pages → Source "GitHub Actions" is
   set by the user (a repo setting). Deploy with the official `actions/configure-pages`,
   `actions/upload-pages-artifact` (`editor/dist`), `actions/deploy-pages`; one run at a time
   (`concurrency: pages`, the running deploy finishes).
6. **The fork's default branch becomes `dev`** (user, 2026-12-14, nerd-reviewer's finding): the
   fork's default branch was `main`; the `github-pages` environment deploys only from the default
   branch and "Run workflow" shows only for a file on it. Set by the user (Settings → General →
   Default branch), with Decision 4's Pages source, before the first push. PRs to XOR still come
   from `marvin`. Rejected: keeping `main` and allowing `dev` under Environments (no run by hand).
5. **No PR yet** (user, 2026-12-14): the PR to XOR waits; this plan does not touch `marvin`.

User, 2026-12-15, grilling round 1 (documentation):

7. **For NerdSEQ users only** (Q1): no developer documentation for now; README and `docs/` serve
   developers.
8. **The editor, not the device** (Q2): the pages explain the editor; what the NerdSEQ does (bases,
   functions, CALC, SKIP) is linked to XOR's manual, as the help line does.
9. **English** (Q3).
10. **VitePress** (Q4) in a top-level `documentation/` folder, built into `editor/dist/documentation/`
    in the same Pages run.
11. **First version: the nine pages** (Q5): getting started; the table; editing a field; mark mode;
    slots, undo and history; import and export; MIDI; help line, checks and variables; keys
    (generated from `keyTable.ts`, which imports nothing). Plus (user's remark) **a basic
    introduction: which panels there are and what they do.**
12. **Few screenshots** (Q6), only where they help.
13. **Linked from Settings only** (Q7): "Documentation ↗" in the Settings menu; a tour (below) will
    link to it later.
14. **A tour through the editor, as in the UC4 Editor** (user's remark): it shows a new user the
    basic use. UC4's tour (its plan 0012): the editor dims, one area at a time is lit with its number,
    a card beside it (title, two or three sentences, "n of N", Back / Next / Skip, Esc, ← →); a
    welcome card on first open decides (Take the tour / … / Not now); Settings → Tour starts it again;
    "seen" kept in this browser; the area texts are data shared by the tour and the guide page, with a
    test that they agree. Details: round 2.

## Open questions

Round 2 (asked 2026-12-15): the introduction page and the tour.

## Steps

1. **Pages workflow** — nerd-ui · blocked by: none · `.github/workflows/pages.yml`; `base: './'` in
   `vite.config.ts`; the `/examples/` fetches through `BASE_URL`; `.github` added to the workflow paths
   in `scripts/pr-branch.sh`. Checks: `npm run build` then `npm run preview`: the editor loads, the
   preset library lists and opens ONE.MAP; served from a sub-path (`vite preview --base` or a copy
   under a folder) the same holds. After the user's push: the Actions run is green and the page works.
   Done: 74ef484 (workflow, pr-branch.sh), 6567732 (base, examples fetch); preview browser-checked
   2026-12-14 (assets 200, preset library lists ONE/TWO/THREE, ONE replaces slot 1, Undo). Live
   2026-12-14: first run 49316332785 green (push of dev, fcb56d9), https://marvinhauke.github.io/mappingeditor/
   loads with its assets and the presets' manifest. README links the editor and the documentation (1294c25).
2. **Documentation site** — after the grill.

## Out of scope

A custom domain; publishing on XOR's repository; the PR.
