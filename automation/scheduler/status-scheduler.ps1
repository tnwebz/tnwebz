$TaskName = "TNWebz SEO Autopilot"
$task = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
if (-not $task) {
  Write-Host "Task '$TaskName' is NOT installed."
  exit 0
}
$info = Get-ScheduledTaskInfo -TaskName $TaskName
[PSCustomObject]@{
  TaskName       = $task.TaskName
  State          = $task.State
  LastRunTime    = $info.LastRunTime
  LastTaskResult = $info.LastTaskResult
  NextRunTime    = $info.NextRunTime
  NumberOfMissedRuns = $info.NumberOfMissedRuns
} | Format-List
