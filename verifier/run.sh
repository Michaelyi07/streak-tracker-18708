#!/usr/bin/env bash
# Streak-tracker verifier runner.
#
# Staged execution = regression by construction: round 1 cases are rerun
# after round 2 exists, and all earlier-round cases are rerun in the final
# full pass. The server under test must already be running (see README).
set -u

cd "$(dirname "$0")"
PY="${PYTHON:-python}"

echo "== stage 1: round 1 cases =="
$PY -m pytest -m round1 -v
rc1=$?

echo "== stage 2: round 1 + round 2 cases (round 1 rerun after round 2) =="
$PY -m pytest -m "round1 or round2" -v
rc2=$?

echo "== stage 3: full suite (all earlier-round cases rerun) =="
$PY -m pytest -v
rc3=$?

echo "== stage 4: browser-level interaction cases (Playwright) =="
$PY -m pytest e2e -v
rc4=$?

echo "== stage exit codes: stage1=$rc1 stage2=$rc2 stage3=$rc3 stage4(playwright)=$rc4 =="
exit $(( rc1 + rc2 + rc3 + rc4 ))
