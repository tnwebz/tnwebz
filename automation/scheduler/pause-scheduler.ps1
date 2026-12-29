$TaskName = "TNWebz SEO Autopilot"
Disable-ScheduledTask -TaskName $TaskName -ErrorAction Stop | Out-Null
Write-Host "Paused (disabled) scheduled task '$TaskName'."
