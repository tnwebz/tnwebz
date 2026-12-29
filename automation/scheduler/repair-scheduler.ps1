param(
  [string]$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
)

& (Join-Path $PSScriptRoot "remove-scheduler.ps1")
& (Join-Path $PSScriptRoot "install-scheduler.ps1") -ProjectRoot $ProjectRoot
Write-Host "Repaired scheduled task 'TNWebz SEO Autopilot'."
