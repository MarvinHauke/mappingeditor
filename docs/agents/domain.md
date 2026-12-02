# Domain docs

How the engineering skills use the editor's domain documentation. The repo has a single context.

## Before exploring, read these

- **`docs/feature-plans/GLOSSARY.md`:** the shared language, with the terms to use and to avoid.
- **The numbered plans** that touch the area (`docs/feature-plans/NNNN-*.md`), found through the index
  in `docs/feature-plans/README.md`. They are this repo's decision records; there is no `docs/adr/`.
- **The device facts:** `docs/references/nerdseq_mapping_coding.md` (gitignored, local). Appendix A is
  the authoritative lookup table for every base, function, extra and label (firmware v3.03).

## Use the glossary's vocabulary

When your output names a domain concept (a step, a refactor proposal, a test name, a UI text), use
the glossary's term and the device's label (`CALC`, `SETV`, `PLSE`). A missing term is a signal: you
are inventing language, or there is a real gap. Note a gap for `/domain-modeling`, which adds it to
the existing glossary.

## Flag plan conflicts

If your output contradicts a decision in a plan, say so openly:

> _Contradicts 0002 (v3.03 parity), but worth reopening because…_

## Where things go

New terms go into `docs/feature-plans/GLOSSARY.md`; decisions go into the plans (owned by the
architect).
