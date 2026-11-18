#!/usr/bin/env bash
# The only way an agent commits (ADR-0017). Lead-owned.
#
#   scripts/commit-green.sh --role <role> -m "<type>: <summary>" \
#     --verify "<runner> <tests>" [--verify ...] -- <explicit paths>
#
# --verify takes the task's Verify: lines (vitest, pytest, playwright, make, docs).
# Checks run in a throwaway checkout of HEAD plus exactly these paths, so a teammate's
# half-written file can neither fail this commit nor enter it. Only if the task's tests,
# lint and typecheck all pass does it commit those paths and push origin integration.
#
# Exit: 0 committed and pushed · 1 refused · 2 checks failed · 3 committed, not pushed.
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
cd "$ROOT" || exit 1
for var in $(git rev-parse --local-env-vars); do unset "$var"; done
export GIT_LITERAL_PATHSPECS=1

refuse() { echo "commit-green: $*" >&2; exit 1; }
failed() { echo "commit-green: $* Nothing was committed." >&2; exit 2; }
usage='usage: scripts/commit-green.sh --role <role> -m "<type>: <summary>" --verify "<runner> <tests>" -- <explicit paths>'

role='' message='' verify=() paths=()
while (($#)); do
  case "$1" in
    --role) role="${2:-}"; shift 2 || refuse "$usage" ;;
    -m) message="${2:-}"; shift 2 || refuse "$usage" ;;
    --verify) verify+=("${2:-}"); shift 2 || refuse "$usage" ;;
    --) shift; paths=("$@"); break ;;
    *) refuse "unknown argument \"$1\". $usage" ;;
  esac
done
[ -n "$role" ] || refuse "$usage"
((${#verify[@]})) || refuse "name the task's tests with --verify. $usage"
((${#paths[@]})) || refuse "list explicit paths after --. $usage"
[[ "$message" != *$'\n'* && "$message" =~ ^(feat|fix|test|docs|perf|refactor|chore|ci)(\([a-z0-9._-]+\))?!?:\ [^[:space:]] ]] ||
  refuse "the message must be one conventional-commit line, e.g. \"feat: add timing states\"."
for line in "${verify[@]}"; do [[ -n "$line" && "$line" != *$'\n'* ]] || refuse "each --verify must be one line."; done

for i in "${!paths[@]}"; do
  p="${paths[$i]%/}"
  [[ "$p" =~ ^[A-Za-z0-9._@+/-]+$ && "$p" != -* && "$p" != /* && "/$p/" != */./* && "/$p/" != */../* && "/$p/" != *//* ]] ||
    refuse "\"${paths[$i]}\" isn't an explicit repo-relative path (no ., .., -A, globs or absolute paths)."
  paths[i]="$p"
done

branch="$(git symbolic-ref --quiet --short HEAD)" || refuse "HEAD is detached; switch to integration."
[ "$branch" != main ] || refuse "refuses to run on main. Kaustav merges integration into main at the slots."
[ "$branch" = integration ] || refuse "commits go on integration, not \"$branch\"."
git rev-parse --verify --quiet HEAD >/dev/null || refuse "integration has no commits yet."
command -v flock >/dev/null || refuse "flock is required."

# One commit at a time: HEAD can't move between checking and committing.
exec 9>"$(git rev-parse --git-dir)/commit-green.lock"
flock -w "${COMMIT_GREEN_LOCK_WAIT:-300}" 9 || refuse "another commit is still running; try again."
base="$(git rev-parse HEAD)"

work="$(mktemp -d "${TMPDIR:-/tmp}/commit-green.XXXXXX")" || refuse "couldn't create a temporary folder."
tree="$work/tree"
cleanup() { git worktree remove --force "$tree" 2>/dev/null; rm -rf "$work"; git worktree prune 2>/dev/null; }
trap cleanup EXIT

changed() { { git diff --name-only -z HEAD -- "$@"; git ls-files --others --exclude-standard -z -- "$@"; } | sort -zu; }
files=()
for p in "${paths[@]}"; do
  found=()
  mapfile -d '' found < <(changed "$p")
  ((${#found[@]})) || refuse "no changes under \"$p\"."
done
mapfile -d '' files < <(changed "${paths[@]}")

git show HEAD:CLAUDE.md >"$work/CLAUDE.md" 2>/dev/null || refuse "CLAUDE.md isn't committed."
printf '%s\0' "${files[@]}" | node scripts/ownership.mjs "$role" "$work/CLAUDE.md" ||
  refuse "role \"$role\" doesn't own the files above (CLAUDE.md, Ownership). Message the lead."

git worktree add --quiet --detach "$tree" "$base" 9>&- || refuse "couldn't create the verification checkout."
copy() { mkdir -p "$tree/$(dirname "$1")" && cp -P --preserve=mode "$1" "$tree/$1"; }
fingerprint() { if [ -e "$1" ] || [ -L "$1" ]; then git hash-object --no-filters -- "$1"; else echo deleted; fi; }

declare -A commit_set=() seen=()
for f in "${files[@]}"; do
  commit_set["$f"]=1
  seen["$f"]="$(fingerprint "$f")"
  if [ "${seen[$f]}" = deleted ]; then rm -f "$tree/$f"; else copy "$f" || refuse "couldn't copy $f."; fi
done

# Tests the reviewer hasn't committed yet: a test named by --verify, plus support files from
# its own folder and tests/fixtures, are used for checking only. They never enter this commit,
# and uncommitted files in any other test folder stay out of the checkout.
named=()
for line in "${verify[@]}"; do
  read -ra words <<<"$line"
  for arg in "${words[@]:1}"; do arg="${arg%%::*}"; named+=("${arg%%:[0-9]*}"); done
done
is_named() { local n; for n in "${named[@]}"; do [[ "$1" == "$n" || "$1" == "${n%/}/"* ]] && return 0; done; return 1; }
test_folder() { local a b _; IFS=/ read -r a b _ <<<"$1"; echo "$a/$b"; }
is_test() { case "$(basename "$1")" in *.test.* | *.spec.* | test_*.py) return 0 ;; *) return 1 ;; esac; }
pending=()
mapfile -d '' pending < <(git ls-files --modified --others --exclude-standard -z -- tests)
declare -A support=()
for f in "${pending[@]}"; do
  [[ -z "${commit_set[$f]:-}" && -f "$f" ]] && is_test "$f" && is_named "$f" || continue
  copy "$f"
  support["$(test_folder "$f")"]=1
  support[tests/fixtures]=1
done
for f in "${pending[@]}"; do
  [[ -z "${commit_set[$f]:-}" && -f "$f" ]] || continue
  is_test "$f" && continue
  [ -n "${support[$(test_folder "$f")]:-}" ] && copy "$f"
done

[ -e node_modules ] && ln -s "$ROOT/node_modules" "$tree/node_modules"
touch .e2e.lock && ln -sf "$ROOT/.e2e.lock" "$tree/.e2e.lock"
export UV_PROJECT_ENVIRONMENT="$ROOT/.venv"

# 1. The task's own tests, through the same runner as the TaskCompleted hook.
echo "commit-green: running the task's tests"
SUBJECT="$message" DESCRIPTION="$(printf 'Verify: %s\n' "${verify[@]}")" \
  node -e 'process.stdout.write(JSON.stringify({task_subject:process.env.SUBJECT,task_description:process.env.DESCRIPTION}))' |
  CLAUDE_PROJECT_DIR="$tree" node "$tree/.claude/hooks/task-completed.mjs" 9>&- || failed "the task's tests failed."

# 2. Lint and typecheck for these paths.
js=() py=() types=0
for f in "${files[@]}"; do
  case "$f" in
    *.ts | *.tsx) types=1 ;;&
    tsconfig.json) types=1 ;;
    *.ts | *.tsx | *.js | *.mjs | *.cjs) [ "${seen[$f]}" = deleted ] || js+=("$f") ;;
    *.py) [ "${seen[$f]}" = deleted ] || py+=("$f") ;;
  esac
done
if ((${#js[@]})); then
  echo "commit-green: eslint (${#js[@]} files)"
  (cd "$tree" && npx --no-install eslint --no-warn-ignored -- "${js[@]}") 9>&- || failed "eslint failed."
fi
if ((${#py[@]})); then
  echo "commit-green: ruff (${#py[@]} files)"
  (cd "$tree" && uv run --locked ruff check -- "${py[@]}") 9>&- || failed "ruff failed."
fi
if ((types)); then
  echo "commit-green: typecheck"
  (cd "$tree" && npx --no-install tsc --noEmit -p tsconfig.json) 9>&- || failed "the typecheck failed."
fi

# 3. Commit exactly what was checked.
[ "$(git rev-parse HEAD)" = "$base" ] || refuse "HEAD moved during verification; run this again."
for f in "${files[@]}"; do
  [ "$(fingerprint "$f")" = "${seen[$f]}" ] || refuse "$f changed during verification; run this again."
done
git add -- "${files[@]}" || refuse "git add failed."
if ! git commit --quiet --only -m "$message" \
  -m "Task-Role: $role
Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- "${files[@]}"; then
  git reset --quiet -- "${files[@]}"
  refuse "git commit failed; nothing was committed."
fi
sha="$(git rev-parse --short HEAD)"

# 4. Push integration. Never forced, and never any other branch.
if ! git push --quiet origin HEAD:refs/heads/integration 9>&-; then
  echo "commit-green: committed $sha locally but it was not pushed. Tell the lead; don't force anything." >&2
  exit 3
fi
echo "commit-green: committed and pushed $sha to origin/integration (${#files[@]} files)"
