#!/usr/bin/env bash
# Stage runner behind the Makefile (ROADMAP §14.3, §15; ADR-0013). Lead-owned.
#
#   scripts/ci.sh ci              all stages in CI order; stop at the first failure
#   scripts/ci.sh <stage> [args]  one stage: lint unit pack completeness size e2e api openapi report
#   scripts/ci.sh gate <pN>       run every suite (keep going), the gate's extra checks, then the row check
#   scripts/ci.sh release         make ci, then tools/release_check, then row 21
#
# A stage whose entry point isn't built yet prints SKIP and names the gate that needs it.
# Gates never accept a SKIP for a stage they require (scripts/rows-lib.mjs PHASES).
set -uo pipefail
cd "$(dirname "$0")/.."

RAW=metrics/.raw
KEEP_GOING=${KEEP_GOING:-0}
NPX="npx --no-install"
UV="uv run --locked"

fresh_raw() { rm -rf "$RAW"; mkdir -p "$RAW"; }
mark() { mkdir -p "$RAW"; echo "$2" >> "$RAW/$1-stages.txt"; }
skip() { mark skipped "$1"; echo "SKIP  $1: $2"; }

# run <stage-name> <command...>
run() {
  local name=$1; shift
  echo "── $name"
  if "$@"; then mark passed "$name"; return 0; fi
  mark failed "$name"
  if [ "$KEEP_GOING" = 1 ]; then echo "!! $name failed (gate mode: the row check decides)"; return 0; fi
  echo "!! $name failed"
  exit 1
}

vitest_json() { # vitest_json <out-name> <path filters...>
  local out=$1; shift
  $NPX vitest run "$@" --passWithNoTests --reporter=default --reporter=json --outputFile.json="$RAW/$out.json"
}

pytest_junit() { # pytest_junit <out-name> <paths...>; "no tests collected" (exit 5) is not a failure here
  local out=$1 rc=0
  shift
  $UV pytest "$@" --junitxml="$RAW/$out.xml" || rc=$?
  if [ "$rc" -eq 5 ]; then rm -f "$RAW/$out.xml"; echo "      (no Python tests in $* yet)"; return 0; fi
  return "$rc"
}

e2e_run() {
  local lock=()
  command -v flock >/dev/null 2>&1 && lock=(flock .e2e.lock)
  "${lock[@]}" $NPX playwright test --pass-with-no-tests "$@"
}

stage_lint() {
  run eslint $NPX eslint .
  run typecheck $NPX tsc --noEmit -p tsconfig.json
  run ruff $UV ruff check .
}

stage_unit() {
  run vitest-unit vitest_json vitest-unit app/ tests/acceptance/ tests/tooling/
  run pytest-unit pytest_junit pytest-unit tools server
}

stage_pack() {
  if [ -f tools/build_pack/__main__.py ]; then
    run build-pack $UV python -m tools.build_pack
    run vitest-data vitest_json vitest-data tests/data/
    run pytest-data pytest_junit pytest-data tests/data
  else
    skip build-pack "pack build + personas: tools/build_pack not built yet (core-tools; gate-p1 requires it)"
  fi
}

stage_completeness() {
  if [ -f tools/completeness_report/__main__.py ]; then
    run completeness $UV python -m tools.completeness_report
  else
    skip completeness "tools/completeness_report not built yet (core-tools; gate-p3 requires it)"
  fi
}

stage_size() {
  run build npm run --silent build
  run size-budget node scripts/size-budget.mjs
}

stage_e2e() { run e2e e2e_run "$@"; }

stage_api() { run pytest-api pytest_junit pytest-api tests/api; }

stage_openapi() {
  if [ -f server/openapi_check.py ]; then
    run openapi-check $UV python -m server.openapi_check
  else
    skip openapi-check "server/openapi_check.py not built yet (server; gate-p5 requires it)"
  fi
}

stage_report() { node scripts/engine-perf.mjs; node scripts/cold-open-perf.mjs; node scripts/rows.mjs report; }

check_urls() {
  if [ -z "${APP_URL:-}" ] || [ -z "${API_URL:-}" ]; then
    echo "      set APP_URL and API_URL to the deployed URLs: make gate-p0 APP_URL=https://… API_URL=https://…"
    return 1
  fi
  curl -fsS --max-time 15 -o /dev/null "$APP_URL" && curl -fsS --max-time 15 -o /dev/null "${API_URL%/}/health" &&
    node scripts/smoke-live.mjs "$APP_URL"
}

coverage_core() {
  $NPX vitest run app/core/ --coverage --coverage.thresholds.lines=90
}

field_test_present() { [ -f metrics/field-test.json ]; }

gate() {
  local phase=$1
  KEEP_GOING=1
  fresh_raw
  stage_unit
  stage_pack
  stage_completeness
  stage_size
  stage_e2e
  stage_api
  stage_openapi
  case "$phase" in
    p0) run urls check_urls ;;
    p1) run coverage coverage_core ;;
    p7) run size-budget-enforced env SIZE_BUDGET_ENFORCE=1 node scripts/size-budget.mjs
        release_tool ;;
    p10) release_tool ;;
  esac
  stage_report
  node scripts/rows.mjs gate "$phase"
}

release_tool() {
  if [ -f tools/release_check/__main__.py ]; then
    run release-check $UV python -m tools.release_check
  else
    skip release-check "tools/release_check not built yet (core-tools, P7)"
  fi
}

case "${1:-}" in
  ci)
    fresh_raw
    for s in lint unit pack completeness size e2e api openapi report; do "stage_$s"; done
    echo "make ci: PASS (any SKIP lines above are stages not built yet)"
    ;;
  lint|unit|pack|completeness|size|api|openapi|report)
    mkdir -p "$RAW"; "stage_$1"
    ;;
  e2e)
    mkdir -p "$RAW"; shift; stage_e2e "$@"
    ;;
  gate)
    [ -n "${2:-}" ] || { echo "usage: scripts/ci.sh gate <p0..p10|v3a..v3d|v3>"; exit 2; }
    gate "$2"
    ;;
  release)
    "$0" ci || exit 1
    release_tool
    node scripts/rows.mjs gate release
    ;;
  *)
    echo "usage: scripts/ci.sh ci | lint | unit | pack | completeness | size | e2e [args] | api | openapi | report | gate <pN|v3x> | release"
    exit 2
    ;;
esac
