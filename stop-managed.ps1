# Only match the absolute script arguments supplied by this installation.
param([ValidateSet("All","Server","Landing","Tray","BothServers")][string]$Target = "All")
$targets = @()
if ($Target -in "All","Server","BothServers") { $targets += "server.js" }
if ($Target -in "All","Landing","BothServers") { $targets += "landing-page\server.js" }
if ($Target -in "All","Tray") { $targets = @("tray.ps1") + $targets }

foreach ($scriptPath in $targets) {
  $absolute = Join-Path $PSScriptRoot $scriptPath
  $exe = if ($scriptPath -eq "tray.ps1") { "powershell.exe" } else { "node.exe" }
  $pattern = if ($exe -eq "node.exe") {
    '^\s*(?:"[^"]+"|\S+)\s+"?([^"]+?\.js)"?\s*$'
  } else {
    '\s-File\s+"?([^"]+?\.ps1)"?\s*$'
  }
  foreach ($item in (Get-CimInstance Win32_Process -Filter "Name='$exe'")) {
    if ($item.ProcessId -eq $PID -or $item.CommandLine -notmatch $pattern) { continue }
    $argument = $Matches[1]
    if (-not [System.IO.Path]::IsPathRooted($argument)) { continue }
    # Normalize short Windows paths and long paths before comparing.
    $candidate = Get-Item -LiteralPath $argument -ErrorAction SilentlyContinue
    if ($candidate -and $candidate.FullName -eq (Get-Item -LiteralPath $absolute).FullName) {
      Stop-Process -Id $item.ProcessId -Force -ErrorAction SilentlyContinue
    }
  }
}
