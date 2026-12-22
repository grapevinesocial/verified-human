#!/usr/bin/env bash
# The mirror's run (task 359), as .github/workflows/mirror.yml calls it from a checkout of main:
#
#   1. take the `records` branch as it is on the remote, in a folder of its own (a worktree); when
#      the remote has no such branch yet, start it empty (the first run);
#   2. run tools/mirror.js on that folder: it writes each day both chains vouch for, oldest first;
#   3. commit what it wrote, and push it to the records branch ONLY, as a fast-forward (never forced);
#   4. end with the mirror's own exit code: 0 done, 1 a file refused, 2 could not finish. A push that
#      fails turns a 0 into a 2. Days written before a refusal are still committed and pushed.
#
# Environment (all optional):
#   MIRROR_ENV         the environment mirrored, default prd
#   MIRROR_REMOTE      the remote, default origin
#   MIRROR_NODE_ARGS   extra arguments for tools/mirror.js (the tests: the replayed pins, chains, files)
#
# No credential is read here: the push uses whatever the checkout configured (in GitHub, the
# workflow's own token, allowed to write by the workflow's `permissions: contents: write`).
set -u

ENV_NAME="${MIRROR_ENV:-prd}"
REMOTE="${MIRROR_REMOTE:-origin}"
BRANCH=records
HERE="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"
OUT="$WORK/records-branch"

say() { printf '%s\n' "$*"; }

cd "$HERE" || exit 2

git ls-remote --exit-code --heads "$REMOTE" "$BRANCH" >/dev/null 2>&1
LS=$?
if [ "$LS" -eq 0 ]; then
  git fetch --quiet --no-tags --depth=1 "$REMOTE" "+refs/heads/$BRANCH:refs/remotes/$REMOTE/$BRANCH" || { say "INCOMPLETE: the records branch could not be fetched"; exit 2; }
  git worktree add --quiet --detach "$OUT" "refs/remotes/$REMOTE/$BRANCH" || { say "INCOMPLETE: the records branch could not be checked out"; exit 2; }
elif [ "$LS" -eq 2 ]; then
  # The remote answered, and it has no records branch: the first run starts it, holding records/ only.
  say "the remote has no $BRANCH branch yet: starting it"
  git worktree add --quiet --detach "$OUT" HEAD || { say "INCOMPLETE: no folder for the records branch"; exit 2; }
  git -C "$OUT" checkout --quiet --orphan "mirror-$BRANCH-$$" || exit 2
  git -C "$OUT" rm -r --quiet --cached . >/dev/null 2>&1
  find "$OUT" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
else
  # Not "no such branch": the remote could not be asked. Starting a branch now could only collide.
  say "INCOMPLETE: the remote could not be asked about the $BRANCH branch (git ls-remote exit $LS)"
  exit 2
fi

# shellcheck disable=SC2086  # MIRROR_NODE_ARGS is a list of arguments, split on purpose
node "$HERE/tools/mirror.js" --out "$OUT" --env "$ENV_NAME" ${MIRROR_NODE_ARGS:-}
RC=$?

cd "$OUT" || exit 2
git add -A -- records 2>/dev/null
if git diff --cached --quiet; then
  say "nothing new to commit"
else
  ADDED="$(git diff --cached --name-only --diff-filter=A -- records | sed -n 's#^records/\([0-9-]*\)\.json$#\1#p' | sort)"
  COUNT="$(printf '%s\n' "$ADDED" | grep -c .)"
  FIRST="$(printf '%s\n' "$ADDED" | head -n 1)"
  LAST="$(printf '%s\n' "$ADDED" | tail -n 1)"
  if [ "$COUNT" -le 1 ]; then MESSAGE="records: $FIRST"; else MESSAGE="records: $FIRST to $LAST ($COUNT days)"; fi
  if ! git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' commit --quiet -m "$MESSAGE"; then
    say "INCOMPLETE: the commit failed"
    exit 2
  fi
  if git push --quiet "$REMOTE" "HEAD:refs/heads/$BRANCH"; then
    say "PUSHED: $MESSAGE"
  else
    say "INCOMPLETE: the push to the $BRANCH branch failed"
    [ "$RC" -eq 0 ] && RC=2
  fi
fi
exit "$RC"
