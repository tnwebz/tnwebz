param(
  [string]$EnvPath = (Join-Path (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path ".env.autopilot")
)

$ErrorActionPreference = "Stop"

$key = $null

try {
  Add-Type -AssemblyName System.Windows.Forms
  Add-Type -AssemblyName System.Drawing

  $form = New-Object System.Windows.Forms.Form
  $form.Text = "TNWebz SEO Autopilot - Bing Webmaster API Key"
  $form.Size = New-Object System.Drawing.Size(460, 190)
  $form.StartPosition = "CenterScreen"
  $form.TopMost = $true
  $form.FormBorderStyle = "FixedDialog"
  $form.MaximizeBox = $false
  $form.MinimizeBox = $false

  $label = New-Object System.Windows.Forms.Label
  $label.Location = New-Object System.Drawing.Point(16, 16)
  $label.Size = New-Object System.Drawing.Size(415, 36)
  $label.Text = "Paste your Bing Webmaster Tools API key below. Input is masked and saved directly to .env.autopilot as BING_WEBMASTER_API_KEY."
  $form.Controls.Add($label)

  $textBox = New-Object System.Windows.Forms.TextBox
  $textBox.Location = New-Object System.Drawing.Point(16, 62)
  $textBox.Size = New-Object System.Drawing.Size(412, 24)
  $textBox.UseSystemPasswordChar = $true
  $form.Controls.Add($textBox)

  $okBtn = New-Object System.Windows.Forms.Button
  $okBtn.Location = New-Object System.Drawing.Point(268, 104)
  $okBtn.Size = New-Object System.Drawing.Size(75, 28)
  $okBtn.Text = "Save"
  $okBtn.DialogResult = [System.Windows.Forms.DialogResult]::OK
  $form.AcceptButton = $okBtn
  $form.Controls.Add($okBtn)

  $cancelBtn = New-Object System.Windows.Forms.Button
  $cancelBtn.Location = New-Object System.Drawing.Point(353, 104)
  $cancelBtn.Size = New-Object System.Drawing.Size(75, 28)
  $cancelBtn.Text = "Cancel"
  $cancelBtn.DialogResult = [System.Windows.Forms.DialogResult]::Cancel
  $form.CancelButton = $cancelBtn
  $form.Controls.Add($cancelBtn)

  $form.Add_Shown({ $textBox.Select() })
  $dialogResult = $form.ShowDialog()
  if ($dialogResult -eq [System.Windows.Forms.DialogResult]::OK) {
    $key = $textBox.Text
  }
  $textBox.Text = ""
  $form.Dispose()
} catch {
  $sec = Read-Host "Paste your Bing Webmaster API key and press Enter" -AsSecureString
  $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
  $key = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
  [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  Clear-Variable sec, bstr
}

if ([string]::IsNullOrWhiteSpace($key)) {
  Write-Error "No API key entered or dialog cancelled. .env.autopilot was not modified."
  exit 1
}
$key = $key.Trim()

$existing = @()
if (Test-Path $EnvPath) {
  $existing = Get-Content -Path $EnvPath -Encoding UTF8 | Where-Object {
    $_ -notmatch '^\s*#?\s*BING_WEBMASTER_API_KEY\s*='
  }
}

$updated = @($existing) + @("BING_WEBMASTER_API_KEY=$key")
Clear-Variable key

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllLines($EnvPath, $updated, $utf8NoBom)

Write-Host "Saved BING_WEBMASTER_API_KEY to .env.autopilot (duplicates/comments removed)." -ForegroundColor Green
