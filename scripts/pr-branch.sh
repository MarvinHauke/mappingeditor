#!/usr/bin/env bash
# Builds the PR branch `marvin` from the work branch `dev`, leaving the local agent workflow out
# (user, 2026-12-02): pull requests to XORElectronics/mappingeditor come from `marvin`, which must not
# carry CLAUDE.md, agent files, plans or other workflow material.
# - Commits on `dev` that `marvin` doesn't have yet (by patch id, `git cherry`) are copied in order.
# - A commit touching only workflow paths is skipped; a commit touching only other paths is copied;
#   a commit touching both stops the script before anything changes: split it on `dev` first.
# - Workflow files already on `marvin` are removed in one commit the first time.
# - Works in a temporary worktree, so the current checkout (and a running dev server) is untouched.
# - Never pushes.
# Usage: scripts/pr-branch.sh             build marvin
#        DRY_RUN=1 scripts/pr-branch.sh   print the plan only
#        SRC=dev DST=marvin               the branches (defaults shown)
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=${SRC:-dev}
DST=${DST:-marvin}

# The workflow: paths (files or folders) that stay on `dev` and the fork only.
WORKFLOW=(
    CLAUDE.md
    .claude
    .github
    .serena
    docs/agents
    docs/feature-plans
    docs/FEATURE_PLAN.md
    docs/REFACTORING_PLAN.md
    docs/EditorApp_modules.md
    scripts/agents.sh
    scripts/pr-branch.sh
)

is_workflow() {
    local p
    for p in "${WORKFLOW[@]}"; do
        [[ "$1" == "$p" || "$1" == "$p"/* ]] && return 0
    done
    return 1
}

# classify <commit>: workflow | code | mixed | empty
classify() {
    local f w=0 c=0
    while IFS= read -r f; do
        [ -z "$f" ] && continue
        if is_workflow "$f"; then w=1; else c=1; fi
    done < <(git diff-tree --no-commit-id --name-only -r "$1")
    if [ $w = 1 ] && [ $c = 1 ]; then echo mixed
    elif [ $w = 1 ]; then echo workflow
    elif [ $c = 1 ]; then echo code
    else echo empty; fi
}

git rev-parse --verify -q "$SRC" >/dev/null || { echo "no branch $SRC"; exit 1; }
git rev-parse --verify -q "$DST" >/dev/null || { echo "no branch $DST"; exit 1; }

PICK=()
MIXED=()
while read -r sign sha; do
    [ "$sign" = "+" ] || continue
    if [ "$(git rev-list --parents -n 1 "$sha" | wc -w)" -gt 2 ]; then
        MIXED+=("$sha (merge commit)")
        continue
    fi
    case $(classify "$sha") in
        code) PICK+=("$sha") ;;
        mixed) MIXED+=("$sha") ;;
        *) ;;
    esac
done < <(git cherry "$DST" "$SRC")

if [ ${#MIXED[@]} -gt 0 ]; then
    echo "These commits on $SRC touch workflow and other files together (or are merges); split them first:"
    for m in "${MIXED[@]}"; do
        note=""
        [[ "$m" == *" "* ]] && note=" ${m#* }"
        echo "  $(git log -1 --format='%h %s' "${m%% *}")$note"
    done
    exit 1
fi

LEFTOVER=$(git ls-tree -r --name-only "$DST" -- "${WORKFLOW[@]}")

if [ "${DRY_RUN:-}" != "" ]; then
    [ -n "$LEFTOVER" ] && echo "[remove from $DST] $(echo "$LEFTOVER" | wc -l | tr -d ' ') workflow files"
    for s in ${PICK[@]+"${PICK[@]}"}; do echo "[pick] $(git log -1 --format='%h %s' "$s")"; done
    [ -z "$LEFTOVER" ] && [ ${#PICK[@]} -eq 0 ] && echo "$DST is up to date with $SRC"
    exit 0
fi

if [ -z "$LEFTOVER" ] && [ ${#PICK[@]} -eq 0 ]; then
    echo "$DST is up to date with $SRC"
    exit 0
fi

TMP=$(mktemp -d)
cleanup() { git worktree remove --force "$TMP" >/dev/null 2>&1 || true; rm -rf "$TMP"; }
trap cleanup EXIT
git worktree add -q "$TMP" "$DST" || { echo "can't check out $DST in a worktree (is it checked out somewhere?)"; exit 1; }

if [ -n "$LEFTOVER" ]; then
    git -C "$TMP" rm -r -q --ignore-unmatch -- "${WORKFLOW[@]}"
    git -C "$TMP" commit -q -m "Remove local agent workflow from the upstream branch

The agent workflow (CLAUDE.md, agent files, feature plans, planning notes)
lives on the fork's dev branch only; scripts/pr-branch.sh keeps it out of
the branch pull requests are opened from."
    echo "removed $(echo "$LEFTOVER" | wc -l | tr -d ' ') workflow files from $DST"
fi

for s in ${PICK[@]+"${PICK[@]}"}; do
    if ! git -C "$TMP" cherry-pick --allow-empty-message "$s" >/dev/null 2>&1; then
        if git -C "$TMP" diff --cached --quiet && git -C "$TMP" diff --quiet; then
            git -C "$TMP" cherry-pick --skip >/dev/null 2>&1   # already applied in another form
            echo "[skip] $(git log -1 --format='%h %s' "$s") (already on $DST)"
            continue
        fi
        git -C "$TMP" cherry-pick --abort >/dev/null 2>&1 || true
        echo "conflict picking $(git log -1 --format='%h %s' "$s"); $DST keeps the commits picked so far"
        exit 1
    fi
    echo "[pick] $(git log -1 --format='%h %s' "$s")"
done
echo "$DST is at $(git log -1 --format='%h %s' "$DST")"
