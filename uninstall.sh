#!/bin/bash
# Remove the Linux desktop integration and retain all data.
set -u
cd "$(dirname "${BASH_SOURCE[0]}")"
# shellcheck source=linux/common.sh
source "$(pwd)/linux/common.sh"

echo "Stopping DEX Labs if it's running..."
"$APP_ROOT/stop.sh" >/dev/null 2>&1

if dex_systemd_managed; then
  bash "$APP_ROOT/linux/setup-boot.sh" --remove || exit 1
fi
echo "Removing auto-start..."
rm -f "$HOME/.config/autostart/dex-labs.desktop"

echo "Removing Desktop and application-menu shortcuts..."
rm -f "$HOME/Desktop/DEX Labs.desktop"
rm -f "$HOME/.local/share/applications/dex-labs.desktop"
update-desktop-database "$HOME/.local/share/applications" >/dev/null 2>&1 || true

echo
echo "Uninstalled. Your lessons/files were NOT deleted -"
echo "they're still in the \"data\" and \"uploads\" folders in this app folder."
echo "(Your saved Landing Page site list, if you used it, is still in \"landing-page/data\" too.)"
echo "(Backups made by past updates are in the \"backups\" folder too, if any exist.)"
echo "Delete this whole folder manually if you want to remove everything."
