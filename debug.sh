#!/bin/bash
# DEX Labs - Debug (Linux). Equivalent of debug.bat: runs server.js
# directly in this terminal, in the foreground, so any error shows up
# on screen immediately instead of only in logs.txt. Press Ctrl+C to
# stop. Does NOT start the Landing Page or tray icon - just the main
# server, for focused troubleshooting.
set -u
cd "$(dirname "${BASH_SOURCE[0]}")"
# shellcheck source=linux/common.sh
source "$(pwd)/linux/common.sh"

echo "============================================"
echo "  Running server.js directly so you can see"
echo "  any error messages on screen (not hidden)."
echo "============================================"
echo

dex_stop_pidfile server || exit 1
echo "Press Ctrl+C to stop."
exec node "$APP_ROOT/server.js"
