#!/usr/bin/env bash
# The only route to main (ADR-0018). Lead-owned; the lead session runs it.
#
#   scripts/merge-green.sh [--gate pN]
#
# Pushes origin/integration to main, fast-forward only, if both hold:
#   (a) the latest `ci` run on integration succeeded, on exactly that commit;
#   (b) a phase gate passed on a commit that main doesn't contain yet.
# --gate pN runs `make gate-pN` in a clean checkout of that commit and records a pass in
# .git/gate-passes.log. A `make gate-pN` in the shared checkout doesn't count, because
# teammates' unfinished files can change its result. p9 doesn't count: it can pass empty.
#
# Exit: 0 merged, or nothing to merge · 1 refused · 2 a condition isn't met · 3 push failed.
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
cd "$ROOT" || exit 1
for var in $(git rev-parse --local-env-vars); do unset "$var"; done

refuse() { echo "merge-green: $*" >&2; exit 1; }
unmet() { echo "merge-green: $* main was not changed." >&2; exit 2; }

gate=''
while (($#)); do
  case "$1" in
    --gate) gate="${2:-}"; shift 2 || refuse "usage: scripts/merge-green.sh [--gate pN]" ;;
    *) refuse "unknown argument \"$1\". usage: scripts/merge-green.sh [--gate pN]" ;;
  esac
done
case "$gate" in
  '' | p[0-8] | p10) ;;
  *) refuse "--gate takes p0 to p8 or p10 (p9 can pass with no checks)." ;;
esac
command -v gh >/dev/null || refuse "gh is required."
command -v flock >/dev/null || refuse "flock is required."

common="$(git rev-parse --git-common-dir)"
ledger="$common/gate-passes.log"
exec 9>"$common/merge-green.lock"
flock -w 60 9 || refuse "another merge is running."

git fetch --quiet origin integration main 9>&- || refuse "couldn't fetch origin."
target="$(git rev-parse --verify 'refs/remotes/origin/integration^{commit}')" || refuse "origin/integration not found."
base="$(git rev-parse --verify 'refs/remotes/origin/main^{commit}')" || refuse "origin/main not found."
if [ "$target" = "$base" ]; then
  echo "merge-green: nothing to merge; main is already at ${target:0:7}."
  exit 0
fi
git merge-base --is-ancestor "$base" "$target" ||
  refuse "main has commits integration lacks, so this isn't a fast-forward. Tell Kaustav."

# (a) The latest CI run must be finished, green and for this exact commit.
runs="$(gh run list --branch integration --workflow ci --limit 1 --json headSha,status,conclusion 9>&-)" ||
  unmet "couldn't read CI status from GitHub."
verdict="$(RUNS="$runs" TARGET="$target" node -e '
  const [run] = JSON.parse(process.env.RUNS || "[]");
  const short = process.env.TARGET.slice(0, 7);
  if (!run) console.log("no run found");
  else if (run.headSha !== process.env.TARGET) console.log(`latest run is for ${run.headSha.slice(0, 7)}, not ${short}`);
  else if (run.status !== "completed") console.log(`run is ${run.status}`);
  else if (run.conclusion !== "success") console.log(`run ended ${run.conclusion}`);
  else console.log("green");
')"
[ "$verdict" = green ] || unmet "CI isn't green on integration: $verdict."

# (b) Optionally run a gate now, in a clean checkout of the commit being merged.
if [ -n "$gate" ]; then
  work="$(mktemp -d "${TMPDIR:-/tmp}/merge-green.XXXXXX")" || refuse "couldn't create a temporary folder."
  tree="$work/tree"
  trap 'git worktree remove --force "$tree" 2>/dev/null; rm -rf "$work"; git worktree prune 2>/dev/null' EXIT
  git worktree add --quiet --detach "$tree" "$target" 9>&- || refuse "couldn't create the gate checkout."
  [ -e node_modules ] && ln -s "$ROOT/node_modules" "$tree/node_modules"
  touch .e2e.lock && ln -sf "$ROOT/.e2e.lock" "$tree/.e2e.lock"
  echo "merge-green: running gate-$gate on ${target:0:7}"
  (cd "$tree" && UV_PROJECT_ENVIRONMENT="$ROOT/.venv" make --no-print-directory "gate-$gate") 9>&- ||
    unmet "gate-$gate failed on ${target:0:7}."
  echo "$gate $target $(date -u +%Y-%m-%dT%H:%M:%SZ)" >>"$ledger"
fi

passed=''
if [ -f "$ledger" ]; then
  while read -r phase sha _; do
    [ "$phase" != p9 ] || continue
    git merge-base --is-ancestor "$sha" "$target" 2>/dev/null || continue
    git merge-base --is-ancestor "$sha" "$base" 2>/dev/null && continue
    passed="$phase at ${sha:0:7}"
  done <"$ledger"
fi
[ -n "$passed" ] || unmet "no phase gate has passed since the last merge. Run with --gate pN."

# Fast-forward only: never forced, and never from the working tree.
git push --quiet origin "$target:refs/heads/main" 9>&- || {
  echo "merge-green: the push to main failed. Tell Kaustav; don't force anything." >&2
  exit 3
}
echo "merge-green: merged ${target:0:7} to main (CI green; gate $passed)."
