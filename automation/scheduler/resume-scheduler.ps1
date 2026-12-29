$TaskName = "TNWebz SEO Autopilot"
Enable-ScheduledTask -TaskName $TaskName -ErrorAction Stop | Out-Null
Write-Host "Resumed (enabled) scheduled task '$TaskName'."
