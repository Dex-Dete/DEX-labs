#!/bin/bash
# Shared helper functions sourced by start.sh/stop.sh/restart.sh/debug.sh/
# install.sh/uninstall.sh. Linux equivalent of what clear-port.bat and
# bits of tray.ps1 did on Windows - kept in one place so a fix here
# applies everywhere, same reasoning as this project's Node-side
# lib/*-store.js split.

# Always resolve paths relative to the real project root, regardless of
# where/how a script was invoked from (symlinked desktop shortcut,
# double-clicked from a file manager with a different cwd, etc).
dexlabs_root() {
  cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd
}

APP_ROOT="$(dexlabs_root)"
RUN_DIR="$APP_ROOT/.run"
LOG_PATH="$APP_ROOT/logs.txt"
LANDING_LOG_PATH="$APP_ROOT/landing-page/logs.txt"

umask 077
mkdir -p "$RUN_DIR" || exit 1

dex_get_port() {
  node -e 'try { console.log(process.env.PORT || require(process.argv[1]).port || 3002) }
           catch { console.log(process.env.PORT || 3002) }' "$APP_ROOT/data/config.json"
}

dex_get_landing_port() {
  node -e 'function config(file) { try { return require(file) } catch { return {} } }
    console.log(process.env.DEX_LANDING_PORT || config(process.argv[1]).port ||
      config(process.argv[2]).landingPagePort || 80)' \
    "$APP_ROOT/landing-page/data/landing-config.json" "$APP_ROOT/data/config.json"
}

dex_write_pid() {
  local name="$1" pid="$2"
  echo "$pid" > "$RUN_DIR/${name}.pid"
}

dex_read_pid() {
  local name="$1"
  local f="$RUN_DIR/${name}.pid"
  if [ -f "$f" ]; then cat "$f"; fi
}

dex_pid_running() {
  local pid="$1"
  [[ "$pid" =~ ^[1-9][0-9]*$ ]] && kill -0 "$pid" >/dev/null 2>&1
}

# PID files may be stale after a reboot. Only signal this installation's scripts.
dex_owns_process() {
  local script
  local -a args=()
  case "$1" in
    server) script=server.js ;;
    landing) script=landing-page/server.js ;;
    tray) script=tray.py ;;
    *) return 1 ;;
  esac
  dex_pid_running "$2" || return 1
  mapfile -d '' -t args < "/proc/$2/cmdline" || return 1
  [[ "${args[1]:-}" == "$APP_ROOT/$script" ]]
}

dex_stop_pidfile() {
  local name="$1" pid
  pid="$(dex_read_pid "$name")"
  if dex_owns_process "$name" "$pid"; then
    kill -TERM "$pid" || return 1
    for _ in {1..20}; do
      dex_owns_process "$name" "$pid" || break
      sleep 0.25
    done
    if dex_owns_process "$name" "$pid"; then
      echo "Could not stop $name (PID $pid)." >&2
      return 1
    fi
  fi
  rm -f "$RUN_DIR/$name.pid"
}

dex_lan_ips() {
  if command -v ip >/dev/null 2>&1; then
    ip -4 -o addr show scope global 2>/dev/null | awk '{print $4}' | cut -d/ -f1
  elif command -v hostname >/dev/null 2>&1; then
    hostname -I 2>/dev/null
  fi
}

dex_systemd_managed() {
  [[ -f "$HOME/.config/systemd/user/dex-labs.service" ]] &&
    grep -Fxq "WorkingDirectory=${APP_ROOT//%/%%}" "$HOME/.config/systemd/user/dex-labs.service"
}
