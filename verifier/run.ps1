# Streak-tracker verifier runner (Windows PowerShell).
# Staged execution = regression by construction: round 1 cases are rerun
# after round 2 exists, and all earlier-round cases are rerun in the final
# full pass. The server under test must already be running (see README).

$ErrorActionPreference = "Continue"
Set-Location $PSScriptRoot
$py = if ($env:PYTHON) { $env:PYTHON } else { "python" }

Write-Host "== stage 1: round 1 cases =="
& $py -m pytest -m round1 -v
$rc1 = $LASTEXITCODE

Write-Host "== stage 2: round 1 + round 2 cases (round 1 rerun after round 2) =="
& $py -m pytest -m "round1 or round2" -v
$rc2 = $LASTEXITCODE

Write-Host "== stage 3: full suite (all earlier-round cases rerun) =="
& $py -m pytest -v
$rc3 = $LASTEXITCODE

Write-Host "== stage 4: browser-level interaction cases (Playwright) =="
& $py -m pytest e2e -v
$rc4 = $LASTEXITCODE

Write-Host "== stage exit codes: stage1=$rc1 stage2=$rc2 stage3=$rc3 stage4(playwright)=$rc4 =="
exit ($rc1 + $rc2 + $rc3 + $rc4)
