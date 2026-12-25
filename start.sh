#!/bin/bash
# Restart only processes managed by this installation.
set -u
cd "$(dirname "${BASH_SOURCE[0]}")"
# shellcheck source=linux/common.sh
source "$(pwd)/linux/common.sh"

echo "============================================"
echo "  DEX Labs - Start"
echo "============================================"
echo

PORT="$(dex_get_port)"
LPPORT="$(dex_get_landing_port)"

if dex_systemd_managed; then
  systemctl --user start dex-labs.service dex-landing.service || exit 1
  dex_stop_pidfile tray || exit 1
else
"$APP_ROOT/stop.sh" || exit 1

echo "Starting DEX Labs server in the background..."
nohup node "$APP_ROOT/server.js" >> "$LOG_PATH" 2>&1 &
SERVER_PID=$!
disown "$SERVER_PID" 2>/dev/null || true
dex_write_pid server "$SERVER_PID"

echo "Starting the Landing Page (site list on port $LPPORT)..."
# Port 80 can require extra privileges.
# Choose an unprivileged port if needed.
nohup node "$APP_ROOT/landing-page/server.js" >> "$LANDING_LOG_PATH" 2>&1 &
LANDING_PID=$!
disown "$LANDING_PID" 2>/dev/null || true
dex_write_pid landing "$LANDING_PID"

# Give both a moment to either come up or fail fast, so the status
# printed below is accurate rather than always-optimistic.
sleep 1.5

if dex_pid_running "$SERVER_PID"; then
  echo "[OK] DEX Labs server is running (pid $SERVER_PID)."
else
  echo "[ERROR] DEX Labs server did not stay running - check logs.txt for details:"
  tail -n 20 "$LOG_PATH" 2>/dev/null
  dex_stop_pidfile landing
  exit 1
fi

if dex_pid_running "$LANDING_PID"; then
  echo "[OK] Landing Page is running (pid $LANDING_PID)."
else
  echo "[WARN] Landing Page did not stay running (this is optional - DEX Labs itself is unaffected)."
  echo "       Common cause: port $LPPORT needs root or a capability grant on Linux - see landing-page/logs.txt, or choose a higher DEX_LANDING_PORT."
fi

fi

# Tray icon - only attempt it if there's an actual graphical session to
# show it in (a bare SSH/TTY login has neither $DISPLAY nor
# $WAYLAND_DISPLAY set), and only if python3 is available. tray.py
# itself degrades gracefully (logs + exits 0) if GTK isn't installed,
# so this is just the "don't even try on a headless box" guard.
if [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ] && command -v python3 >/dev/null 2>&1; then
  echo "Starting the tray icon..."
  nohup python3 "$APP_ROOT/tray.py" >> "$LOG_PATH" 2>&1 &
  TRAY_PID=$!
  disown "$TRAY_PID" 2>/dev/null || true
  dex_write_pid tray "$TRAY_PID"
else
  echo "[INFO] No graphical session detected - skipping the tray icon. Run start.sh again from inside your desktop session to get it."
fi

echo
echo "On this PC:        http://localhost:${PORT}"
echo "From phones/WiFi:"
dex_lan_ips | while read -r ip; do
  [ -n "$ip" ] && echo "  http://${ip}:${PORT}"
done
echo
echo "Landing Page (no port needed, if it started): http://localhost$([ "$LPPORT" != "80" ] && echo ":$LPPORT")/"
echo
echo "Use stop.sh to stop DEX Labs, restart.sh to restart it, or debug.sh to run it in the foreground and see errors directly."
