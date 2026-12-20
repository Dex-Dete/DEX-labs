# Only match the absolute script arguments supplied by this installation.
param([ValidateSet("All","Server","Landing","Tray","BothServers")][string]$Target = "All")
$targets = @()
if ($Target -in "All","Server","BothServers") { $targets += "server.js" }
if ($Target -in "All","Landing","BothServers") { $targets += "landing-page\server.js" }
if ($Target -in "All","Tray") { $targets = @("tray.ps1") + $targets }

foreach ($scriptPath in $targets) {
  $absolute = Join-Path $PSScriptRoot $scriptPath
  $exe = if ($scriptPath -eq "tray.ps1") { "powershell.exe" } else { "node.exe" }
  $suffix = if ($exe -eq "node.exe") { '^\s*(?:"[^"]+"|\S+)\s+' } else { '\s-File\s+' }
  $pattern = $suffix + '"?' + [regex]::Escape($absolute) + '"?\s*$'
  Get-CimInstance Win32_Process -Filter "Name='$exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -match $pattern } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
}
