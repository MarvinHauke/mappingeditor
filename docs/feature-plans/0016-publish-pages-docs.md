# 0016 — Publish: GitHub Pages and the documentation

_Stage: step 1 (Pages workflow) live since 2026-12-14; documentation built 2026-12-15 (steps 2–4), waits for a push; the tour is plan 0017._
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

User, 2026-12-15, grilling round 2:

15. **"The editor at a glance"** (Q8): the introduction page after Getting started: one screenshot
    with numbered markers on the five areas (GLOSSARY: Area), two or three sentences each. Kept
    light, since parts of the UI may still change (user).
16. **The area texts are data** (Q9), written once in the editor and read by the introduction page
    now and the tour later; a test fails when the page and the data drift apart. Groundwork for the
    tour (user).
17. **The tour is plan 0017** (Q10), after the documentation's first version; it reuses Decision 16's
    texts. Agreed for 0017 (Q11–Q13): as in the UC4 Editor (dim, one lit area with its number, a card
    with title, sentences, "n of 6", Back / Next / Skip, Esc, ← →), five area steps and a closing
    step; a welcome card on first open (both slots empty, not seen): "Welcome to the NerdSEQ Mapping
    Editor", Take the tour / Load a preset / Not now, "seen" kept in this browser, Esc = Not now; the
    closing step "Load your own mapping" opens the Import panel and links the documentation;
    Settings → Tour starts it again.
18. **The architect takes the screenshots** (Q14) by hand in the browser, with a preset loaded, and
    saves them beside their pages.

Settled by the architect (2026-12-15; facts from vitepress.dev): **VitePress 1.6** (the stable line;
2.0 is alpha), ~~base `'./'`~~ an absolute base (below), source in the top-level `documentation/`, `outDir`
`../editor/dist/documentation`, scripts `docs:dev` / `docs:build` in `editor/package.json`, the Pages
run builds the editor and then the documentation. Default theme, dark, accent from the editor's
`--accent`. The key page imports `editor/src/composables/keyTable.ts`. `documentation/` is a product
path (it goes into the PR, unlike the workflow paths). The text: nerd-ui writes the pages from the
plans and the key help, the architect reads them against the app.

19. **The documentation's base is absolute** (architect, 2026-12-15, nerd-reviewer verified in
    VitePress 1.6.4's client: `pathToFile` slices `location.pathname` by the base's length, so `'./'`
    gives 404 pages): `base = DOCS_BASE || '/documentation/'`; the Pages run sets `DOCS_BASE` from
    `configure-pages`' base path + `/documentation/`. Each Pages run builds the documentation for its own
    address; the editor keeps `'./'`.
20. **One `node_modules`** (architect, 2026-12-15): VitePress is a devDependency of `editor/`; it lifts
    Vue 3.4 → 3.5 and Vite 5.0 → 5.4 (inside their `^` ranges); the editor gets a browser smoke run.
    Rejected: a separate `documentation/package.json` (a second install and lockfile).

21. **The documentation on the dev server** (architect, 2026-12-15, the user could not reach it
    locally): `npm run dev` served the editor itself at `/documentation/` (Vite's fallback).
    `npm run dev` now starts the VitePress dev server beside Vite, and Vite proxies `/documentation/`
    to it (WebSocket too, for its reload), so Settings → Documentation works on the dev server as
    on Pages. Step 5.

## Open questions

None.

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
2. **VitePress skeleton** — nerd-ui · blocked by: 1 · `documentation/` with the start page, the
   sidebar of Decision 11, empty pages with their titles; `docs:dev`, `docs:build`; the Pages workflow
   builds it into `dist/documentation/`; Settings → "Documentation ↗" (new tab). Checks: `docs:build`;
   preview: `/documentation/` loads, sidebar, search, dark; from a sub-path too; the Settings entry.
   Done: 920d4fc, a633fa4; browser-checked 2026-12-15 (editor smoke on Vue 3.5 / Vite 5.4 without
   warnings; Settings → Documentation opens a new tab; served from /x/mappingeditor/: sidebar, deep
   reload, search "mark", Open the editor).
3. **Area texts and "The editor at a glance"** — nerd-ui · blocked by: 2 · the five area texts as
   data (Decision 16) and the page drawn from them, with the drift test; the architect's overview
   screenshot with numbered markers. Checks: test; the page reads right beside the app.
   Done: 53d2628 (`composables/areas.ts`, `editor-at-a-glance.md`, drift test); browser-checked
   2026-12-15 (markers and outlines on the five areas, marker → section, "On this page"; the texts
   match the app). To redo in step 4: the overview shot shows the mouse pointer.
4. **The pages** — nerd-ui · blocked by: 2 · Getting started, the table, editing a field, mark mode,
   slots/undo/history, import and export, MIDI, help line/checks/variables (short, linking XOR's
   manual for the device), and the key page generated from `keyTable.ts`. The architect reads each
   against the app and adds the few screenshots. Checks: every key in the key help is on the key page;
   links work; `docs:build` without dead-link warnings.
   Done: 0c21842 (pages, key page from `keyTable.ts`, docs:dev fix); screenshots by the architect
   c8740c5 (seven pages; MIDI without, no input here); table.md's X sentence corrected; checked
   2026-12-15 (pages and keys page in the preview, key facts against `keyTable.ts`). The overview
   retaken without the pointer in the table: 510087a, checked.
5. **Documentation on the dev server** — nerd-ui · blocked by: 2 · Decision 21. Checks: `npm run
   dev` starts both; Settings → Documentation opens the docs on the dev server's port; editing a page
   reloads it; search works; `npm run build` / Pages unchanged.
   Done: 2036214; checked 2026-12-15 on the dev server (port 5174): Settings → Documentation, a deep
   page, search, Open the editor, a page edit reloads in place.

## Out of scope

A custom domain; publishing on XOR's repository; the PR.
