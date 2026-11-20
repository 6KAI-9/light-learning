# Light Learning: build, test and gate targets (ROADMAP §1.3, §14.3, §15; ADR-0013).
# Lead-owned shared file. Teammates never edit it; message the lead.
# The stage logic lives in scripts/ci.sh; gate logic in scripts/rows-lib.mjs.

SHELL := /bin/bash
.DEFAULT_GOAL := help
.NOTPARALLEL:

CI := scripts/ci.sh
GATES := $(addprefix gate-p,0 1 2 3 4 5 6 7 8 9 10)
V3_GATES := gate-v3 $(addprefix gate-v3,a b c d)
ARGS ?=
APP_URL ?=
API_URL ?=
export APP_URL API_URL

.PHONY: help install ci lint typecheck test-unit pack completeness size e2e test-api \
	openapi-check rows-report release-check smoke-live build preview clean $(GATES) $(V3_GATES)

help: ## List targets
	@grep -E '^[a-z0-9%-]+:.*## ' $(MAKEFILE_LIST) | sed 's/:.*## /\t/' | expand -t 18
	@printf '%-18s%s\n' 'gate-p0..gate-p10' 'Phase machine gate (ROADMAP §15), e.g. make gate-p1'
	@printf '%-18s%s\n' 'gate-v3a..d, v3' 'v3 overhaul gates (ADR-0034): one per phase A-D; gate-v3 = all R2-MUST rows'

install: ## npm ci, uv sync, Playwright Chromium
	npm ci
	uv sync --locked
	npx --no-install playwright install chromium

ci: ## Full regression in ROADMAP §14.3 order (SKIP = stage not built yet)
	@$(CI) ci

lint: ## ESLint (incl. the §7 boundary rules), tsc --noEmit, ruff
	@$(CI) lint

typecheck: ## tsc --noEmit only
	npx --no-install tsc --noEmit -p tsconfig.json

test-unit: ## Vitest unit/acceptance/tooling + pytest under tools/ and server/
	@$(CI) unit

smoke-live: ## Check a deployed APP_URL serves the shell, worker and frozen packs
	@test -n "$(APP_URL)" || { echo 'usage: make smoke-live APP_URL=https://…'; exit 1; }
	node scripts/smoke-live.mjs "$(APP_URL)"

pack: ## Build the data pack and run persona and pack data tests
	@$(CI) pack

completeness: ## Language completeness report (metrics/languages.json)
	@$(CI) completeness

size: ## Production build + app code size budget (metrics/perf.json)
	@$(CI) size

e2e: ## Playwright against the production build (ARGS=<spec> for one file)
	@$(CI) e2e $(ARGS)

test-api: ## pytest tests/api
	@$(CI) api

openapi-check: ## OpenAPI docs match the running API (row 18)
	@$(CI) openapi

rows-report: ## Write metrics/tests.json from the last run's results
	@$(CI) report

release-check: ## make ci + tools/release_check + row 21
	@$(CI) release

$(GATES): gate-p%:
	@$(CI) gate p$*

$(V3_GATES): gate-%:
	@$(CI) gate $*

build: ## Production build into dist/
	npm run build

preview: ## Serve the production build on :4173
	npm run preview

clean: ## Remove build and test output
	rm -rf dist coverage test-results playwright-report metrics/.raw
