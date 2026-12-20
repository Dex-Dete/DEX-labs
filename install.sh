#!/bin/bash
# DEX Labs - Installer (Linux / Fedora + XFCE target, but written to
# degrade sensibly on any systemd-based desktop Linux).
#
# Does everything install.bat + register-admin-autostart.ps1 +
# create-shortcuts.ps1 + generate-icon.ps1 did together on Windows:
# checks/installs Node.js, installs dependencies, sets a default port,
# creates Desktop/app-menu shortcuts, sets up
# auto-start on login, and starts DEX Labs right away. Safe to re-run
# any time (e.g. if auto-start ever stops working) - every step here is
# idempotent, same as DEXLABS.bat was on Windows.
set -u
cd "$(dirname "${BASH_SOURCE[0]}")"
APP_ROOT="$(pwd)"
# shellcheck source=linux/common.sh
source "$APP_ROOT/linux/common.sh"

echo "============================================"
echo "  DEX Labs - Installer"
echo "============================================"
echo

# ---------- sudo helper ----------
# Elevation is limited to installing missing system packages.
SUDO=""
CAN_SUDO=0
if [ "$(id -u)" = "0" ]; then
  echo "Run install.sh as your normal desktop user." >&2
  exit 1
elif command -v sudo >/dev/null 2>&1; then
  if sudo -n true 2>/dev/null; then
    CAN_SUDO=1
    SUDO="sudo"
  else
    echo "Optional system packages require administrator permission."
    if sudo -v 2>/dev/null; then
      CAN_SUDO=1
      SUDO="sudo"
    else
      echo "[INFO] Continuing without admin rights - those specific steps will be skipped and explained below."
    fi
  fi
fi

# ---------- package manager detection ----------
PKG_MANAGER=""
if command -v dnf >/dev/null 2>&1; then PKG_MANAGER="dnf"
elif command -v apt-get >/dev/null 2>&1; then PKG_MANAGER="apt"
elif command -v pacman >/dev/null 2>&1; then PKG_MANAGER="pacman"
fi

install_packages() {
  # $@ = list of package names IN FEDORA/DNF NAMING - translated for
  # the other package managers this function also understands, so the
  # rest of the script only has to list packages once.
  if [ "$CAN_SUDO" != "1" ] || [ -z "$PKG_MANAGER" ]; then
    echo "[SKIP] Can't install packages automatically here (no admin rights or unrecognized package manager)."
    echo "       Install manually if you want this feature: $*"
    return 1
  fi
  case "$PKG_MANAGER" in
    dnf)
      $SUDO dnf install -y "$@" ;;
    apt)
      # best-effort name translation for the handful of packages this
      # script asks for - Debian/Ubuntu desktops aren't the primary
      # target (Fedora XFCE is) but this keeps install.sh from being
      # actively wrong if run there anyway.
      local apt_pkgs=()
      for p in "$@"; do
        case "$p" in
          python3-gobject) apt_pkgs+=(python3-gi) ;;
          gtk3) apt_pkgs+=(libgtk-3-0) ;;
          pulseaudio-utils) apt_pkgs+=(pulseaudio-utils) ;;
          alsa-utils) apt_pkgs+=(alsa-utils) ;;
          *) apt_pkgs+=("$p") ;;
        esac
      done
      $SUDO apt-get install -y "${apt_pkgs[@]}" ;;
    pacman)
      $SUDO pacman -S --noconfirm --needed "$@" ;;
  esac
}

# ---------- 1. Node.js ----------
if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "[INFO] Node.js or npm was not found on this computer."
  if [ "$CAN_SUDO" = "1" ] && [ -n "$PKG_MANAGER" ]; then
    echo "Installing Node.js..."
    install_packages nodejs npm || true
  fi
  if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
    echo "[ERROR] Could not install Node.js automatically."
    echo "Install Node.js 18+ yourself (Fedora: 'sudo dnf install nodejs'), then run install.sh again."
    exit 1
  fi
fi
NODE_VERSION="$(node --version)"
echo "[OK] Node.js found ($NODE_VERSION)."

# ---------- 2. npm dependencies ----------
echo
echo "Installing dependencies, this happens once and may take a minute..."
if ! npm ci --omit=dev --ignore-scripts --no-audit --no-fund; then
  echo "[ERROR] npm ci failed. Check your internet connection and try again."
  exit 1
fi
echo "[OK] Dependencies installed."

# ---------- 3. helper system packages ----------
# Everything here is optional - DEX Labs' core subsystems (Lesson
# Tracker, AirDrop, Daily Schedule, Clock, Study, Standby Mode, To-Do,
# Settings, Backup, Landing Page) work with none of this installed.
# These specifically unlock: audible alarms (paplay/aplay), CCTV
# restreaming (ffmpeg), AirDrop's clipboard auto-copy (xclip), the
# backup folder-picker dialog (zenity), the tray icon (python3-gobject/
# gtk3).
case "$PKG_MANAGER" in
  pacman) install_packages libpulse alsa-utils xclip wl-clipboard zenity python-gobject gtk3 ffmpeg || true ;;
  *) install_packages pulseaudio-utils alsa-utils xclip zenity python3-gobject gtk3 || true
     install_packages ffmpeg || echo "Install FFmpeg separately for media support." ;;
esac

# ---------- 4. port configuration (first-time only) ----------
echo
echo "Setting up the port configuration (first-time only)..."
mkdir -p data
if [ ! -f "data/config.json" ]; then
  node -e "require('fs').writeFileSync('data/config.json', JSON.stringify({ port: 3002 }, null, 2));"
fi
DEXPORT="$(dex_get_port)"
echo "[OK] Using port $DEXPORT (change anytime later via Settings, or the tray icon)."

echo
echo "Creating Desktop and application-menu shortcuts..."
ICON_SRC="$APP_ROOT/public/icons/icon-512.png"
DESKTOP_ENTRY="[Desktop Entry]
Type=Application
Name=DEX Labs
Comment=Open DEX Labs in your browser
Exec=xdg-open http://localhost:${DEXPORT}
Icon=${ICON_SRC}
Terminal=false
Categories=Network;Utility;
"
mkdir -p "$HOME/.local/share/applications"
echo "$DESKTOP_ENTRY" > "$HOME/.local/share/applications/dex-labs.desktop"
chmod +x "$HOME/.local/share/applications/dex-labs.desktop"

if [ -d "$HOME/Desktop" ]; then
  echo "$DESKTOP_ENTRY" > "$HOME/Desktop/DEX Labs.desktop"
  chmod +x "$HOME/Desktop/DEX Labs.desktop"
  # XFCE's file manager (Thunar) treats a .desktop file downloaded/
  # created locally as untrusted until this metadata is set (otherwise
  # it shows as a plain text/generic icon and warns before launching).
  command -v gio >/dev/null 2>&1 && gio set "$HOME/Desktop/DEX Labs.desktop" metadata::trusted true >/dev/null 2>&1
  echo "[OK] Desktop shortcut created."
else
  echo "[INFO] No ~/Desktop folder found - skipped the Desktop shortcut (the app-menu one above still works)."
fi
update-desktop-database "$HOME/.local/share/applications" >/dev/null 2>&1 || true

# ---------- 8. auto-start on login ----------
echo
echo "Setting up auto-start when you log in..."
mkdir -p "$HOME/.config/autostart"
cat > "$HOME/.config/autostart/dex-labs.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=DEX Labs
Comment=Starts the DEX Labs server (and tray icon) automatically at login
Exec="$APP_ROOT/start.sh"
Icon=${ICON_SRC}
Terminal=false
X-GNOME-Autostart-enabled=true
Hidden=false
EOF
echo "[OK] Auto-start is set up - DEX Labs will start automatically next time you log in."

chmod +x "$APP_ROOT"/*.sh "$APP_ROOT/linux"/*.sh "$APP_ROOT/tray.py" 2>/dev/null

# ---------- 9. start it now ----------
echo
echo "Starting DEX Labs now..."
"$APP_ROOT/start.sh" || exit 1

echo
echo "============================================"
echo "  All done!"
echo "============================================"
echo "A \"DEX Labs\" shortcut is on your Desktop and in your application menu."
echo "Look for the DEX Labs tray icon near your clock (if you're in a graphical session) -"
echo "click it for the Console / Restart / Settings / Exit menu."
echo
echo "The server also starts automatically whenever you log in from now on."
echo "Use stop.sh to stop it, restart.sh to restart it, or uninstall.sh to remove auto-start"
echo "(your data is never touched by any of these)."
