#!/bin/bash
# DEX Labs - Stop (Linux). Equivalent of stop.bat: stops the server,
# the Landing Page, and the tray icon, however they were started
# (start.sh, the autostart entry, or the tray's own "Restart"/"Exit").
set -eu
cd "$(dirname "${BASH_SOURCE[0]}")"
# shellcheck source=linux/common.sh
source "$(pwd)/linux/common.sh"

echo "Stopping DEX Labs..."

dex_stop_pidfile tray
if dex_systemd_managed; then
  systemctl --user stop dex-labs.service dex-landing.service
fi
dex_stop_pidfile server
dex_stop_pidfile landing

echo "Stopped managed DEX Labs processes."
