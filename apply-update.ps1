# Shared update logic - called by tray.ps1's Update menu AND by
# update.bat directly. Kept in one place so there's a single source of
# truth for the backup/extract/install steps rather than two copies that
# could drift apart.
#
# Does NOT stop or restart the server itself, and does NOT check version
# ordering - the caller (tray.ps1 or update.bat) is responsible for that,
# since they each have different ways of talking to the person running
# it. This script just does the mechanical part safely:
#   1. Back up data/uploads (ALWAYS - before touching anything else)
#   2. Extract the new files, but never overwrite data/uploads/backups
#   3. npm install
#
# Exit code 0 = success, non-zero = something went wrong (data is still
# safe either way, since the backup happens first).
param(
  [Parameter(Mandatory = $true)][string]$ZipPath
)

$AppRoot = $PSScriptRoot
$ErrorActionPreference = "Stop"

function Fail($msg) {
  Write-Host "[ERROR] $msg"
  exit 1
}

if (-not (Test-Path $ZipPath)) {
  Fail "Update file not found: $ZipPath"
}

Add-Type -AssemblyName System.IO.Compression.FileSystem

$timestamp = Get-Date -Format "yyyy-MM-dd_HHmmss"

# ---------- 1. Back up current data first, no matter what ----------
$backupDir = Join-Path $AppRoot "backups\backup-$timestamp"
try {
  New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
  foreach ($folder in @("data", "uploads", "uploads-airdrop")) {
    $src = Join-Path $AppRoot $folder
    if (Test-Path $src) {
      Copy-Item -Path $src -Destination (Join-Path $backupDir $folder) -Recurse -Force
    }
  }
  # v1.0.5: AirDrop's save location is now user-configurable
  # (data/config.json's airdropSaveLocation, set via the website's
  # Settings page or the tray's Settings menu) and may point OUTSIDE
  # this project folder entirely - the loop above only backs up the
  # project's own uploads-airdrop/ folder, which would silently miss
  # anything sitting in a custom location. Back that up too, under its
  # own clearly-labeled subfolder, whenever one is configured and
  # actually exists. Non-fatal if this specific step fails (e.g. the
  # custom location is on a drive that's disconnected right now) -
  # the rest of the backup, and the update itself, still proceeds.
  try {
    $configPath = Join-Path $AppRoot "data\config.json"
    if (Test-Path $configPath) {
      $cfg = Get-Content $configPath -Raw | ConvertFrom-Json
      $customLoc = $cfg.airdropSaveLocation
      if ($customLoc -and (Test-Path $customLoc)) {
        Copy-Item -Path $customLoc -Destination (Join-Path $backupDir "uploads-airdrop-custom-location") -Recurse -Force
        Write-Host "[OK] Also backed up custom AirDrop save location: $customLoc"
      }
    }
  } catch {
    Write-Host "[WARNING] Could not back up the custom AirDrop save location (non-fatal - continuing): $_"
  }
  # v1.1.4: AirDrop's save location backup (above) already covers one
  # kind of data living outside the folders in $excludeFolders below.
  # Same idea here for the Landing Page's own saved site list
  # (landing-page/data/sites.json) - it lives INSIDE a folder
  # ("landing-page") that step 3 below wholesale-deletes-and-replaces
  # like any other top-level app folder, so back it up explicitly too.
  # (Step 3 also has its own preserve-and-restore for this - this is
  # belt-and-suspenders in case that step somehow fails partway through.)
  try {
    $landingPageDataPath = Join-Path $AppRoot "landing-page\data"
    if (Test-Path $landingPageDataPath) {
      Copy-Item -Path $landingPageDataPath -Destination (Join-Path $backupDir "landing-page-data") -Recurse -Force
      Write-Host "[OK] Also backed up landing-page/data (saved Landing Page site list)."
    }
  } catch {
    Write-Host "[WARNING] Could not back up landing-page/data (non-fatal - continuing): $_"
  }
  Write-Host "[OK] Backed up data/uploads to: $backupDir"
} catch {
  Fail "Could not back up existing data - stopping BEFORE touching any files, nothing was changed. Error: $_"
}

# ---------- 2. Extract the update to a temp staging folder ----------
$stagingDir = Join-Path $env:TEMP "dexlabs-update-staging-$timestamp"
try {
  if (Test-Path $stagingDir) { Remove-Item $stagingDir -Recurse -Force }
  [System.IO.Compression.ZipFile]::ExtractToDirectory($ZipPath, $stagingDir)
  Write-Host "[OK] Update extracted to staging area."
} catch {
  Fail "Could not extract the update zip. Your data backup is safe at $backupDir. Error: $_"
}

# Overlay files individually. Never replace the directory containing saved sites.
foreach ($required in "server.js", "tray.ps1", "package.json", "package-lock.json", "stop-managed.ps1") {
  if (-not (Test-Path -LiteralPath (Join-Path $stagingDir $required) -PathType Leaf)) {
    Fail "Incomplete Windows update. Missing $required"
  }
}
& (Join-Path $AppRoot "stop-managed.ps1") -Target BothServers
try {
  Get-ChildItem -LiteralPath $stagingDir -Recurse -File | ForEach-Object {
    $relative = $_.FullName.Substring($stagingDir.Length + 1)
    $parts = $relative.Split([char]92)
    if ($parts[0] -in "data","uploads","uploads-airdrop","downloads-youtube","backups","node_modules",".git",".run") { return }
    if ($parts[0] -eq "landing-page" -and $parts[1] -eq "data") { return }
    if ($_.Name -eq "logs.txt" -or $_.Name -like ".env*") { return }
    $dest = Join-Path $AppRoot $relative
    [void][System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($dest))
    [System.IO.File]::Copy($_.FullName, $dest, $true)
  }
} catch {
  Fail "Update stopped. Your data snapshot is in $backupDir. Error: $_"
}

# ---------- 3.6. Clean up v1.1.3's separate Landing Page auto-start (v1.1.4) ----------
# v1.1.3 shipped the Landing Page as a fully standalone program with its
# own install-landing.bat, which wrote its OWN Startup-folder .vbs
# (independent of tray.ps1) to auto-launch landing-page/server.js
# directly on login. v1.1.4 folds that lifecycle into tray.ps1 itself
# (Start-DexLandingPage/Stop-DexLandingPage) - leaving the old standalone
# Startup shortcut in place would mean TWO separate things trying to
# start the same port-80 process on every login, racing each other and
# meaning the tray's watchdog/enable-toggle can't actually control the
# one that's not started by starts through it. Safe no-op if this was
# never created (fresh installs, or anyone who's already been through
# this cleanup on a previous update to v1.1.4+).
try {
  $oldLandingStartup = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\Startup\DexLabsLandingPage.vbs"
  if (Test-Path $oldLandingStartup) {
    Remove-Item $oldLandingStartup -Force
    Write-Host "[OK] Removed the old separate Landing Page auto-start entry from v1.1.3 (the tray now manages this itself)."
  }
} catch {
  Write-Host "[WARNING] Could not remove the old v1.1.3 Landing Page Startup shortcut - not critical (worst case, two things briefly race to start the same port on next login), but you can safely delete '$oldLandingStartup' by hand."
}

# ---------- 4. Install any new/changed dependencies ----------
Write-Host "Installing locked dependencies..."
Push-Location $AppRoot
try {
  npm.cmd ci --omit=dev --ignore-scripts --no-audit --no-fund
  if ($LASTEXITCODE -ne 0) { Fail "Dependencies failed to install. Snapshot: $backupDir" }
} finally {
  Pop-Location
}

# ---------- 5. Refresh the tray icon and Desktop/Start Menu shortcuts ----------
# This was a real gap fixed here: previously only install.bat created
# these, so anyone who updated via the tray's Update menu (or update.bat)
# instead of re-running install.bat never got them. Doing it here, as
# part of the shared update logic, means it happens every time regardless
# of which path was used to update.
try {
  $iconScript = Join-Path $AppRoot "generate-icon.ps1"
  if (Test-Path $iconScript) {
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $iconScript
  }
  $shortcutScript = Join-Path $AppRoot "create-shortcuts.ps1"
  if (Test-Path $shortcutScript) {
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $shortcutScript
  }
  Write-Host "[OK] Tray icon and shortcuts refreshed."
} catch {
  Write-Host "[WARNING] Could not refresh the icon/shortcuts - not critical, the app itself still works. Error: $_"
}

# ---------- 5.5. Repair the auto-start entry (v1.3.0) ----------
# This is the actual fix for "auto-start stops working after updates":
# before v1.3.0, the Startup-folder entry was only ever CREATED by
# install.bat and nothing afterwards ever verified or repaired it -
# including this script, despite this being what actually runs on every
# update via the tray or update.bat. See DEXLABS.bat's own header
# comment for the full story. Needs no elevation (current-user Startup
# folder is always user-writable), so this can run unconditionally,
# silently, on every single update with no prompt.
try {
  $repairScript = Join-Path $AppRoot "DEXLABS.bat"
  if (Test-Path $repairScript) {
    Push-Location $AppRoot
    & cmd.exe /c "DEXLABS.bat" /silent
    Pop-Location
    Write-Host "[OK] Auto-start entry checked/repaired."
  }
} catch {
  Write-Host "[WARNING] Could not check/repair the auto-start entry - not critical, the app itself still works. Run DEXLABS.bat by hand if auto-start seems to have stopped working. Error: $_"
}

# ---------- 6. Clean up staging ----------
try { Remove-Item $stagingDir -Recurse -Force -ErrorAction SilentlyContinue } catch {}

Write-Host "=== Update complete. Backup kept at: $backupDir ==="
exit 0
