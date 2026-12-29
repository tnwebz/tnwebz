param(
  [string]$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
)

$TaskName = "TNWebz SEO Autopilot"
$NodeExe = (Get-Command node -ErrorAction Stop).Source
$CliPath = Join-Path $ProjectRoot "automation\cli.ts"

if (-not (Test-Path $ProjectRoot)) {
  Write-Error "Project drive or path is unavailable: $ProjectRoot"
  exit 1
}
if (-not (Test-Path $CliPath)) {
  Write-Error "Autopilot CLI not found: $CliPath"
  exit 1
}

$Arguments = "--no-warnings --experimental-strip-types `"$CliPath`" due-check"
$Action = New-ScheduledTaskAction -Execute $NodeExe -Argument $Arguments -WorkingDirectory $ProjectRoot

$LogonTrigger = New-ScheduledTaskTrigger -AtLogOn
$RepeatTrigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(5) -RepetitionInterval (New-TimeSpan -Minutes 30)

$Settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -StartWhenAvailable `
  -MultipleInstances IgnoreNew `
  -ExecutionTimeLimit (New-TimeSpan -Minutes 30)

$Principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited

Register-ScheduledTask `
  -TaskName $TaskName `
  -Action $Action `
  -Trigger @($LogonTrigger, $RepeatTrigger) `
  -Settings $Settings `
  -Principal $Principal `
  -Description "TNWebz SEO Autopilot lightweight due-checker (executes full 72h cycle only when due)." `
  -Force | Out-Null

Write-Host "Registered scheduled task '$TaskName' for user $env:USERNAME."
Write-Host "WorkingDirectory: $ProjectRoot"
