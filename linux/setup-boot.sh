#!/bin/bash
# Run from the account that owns the installation.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"
units="$HOME/.config/systemd/user"
services=(dex-labs.service dex-landing.service)
if [[ ${1:-} == --remove ]]; then
  dex_systemd_managed || exit 0
  systemctl --user disable --now "${services[@]}"
  rm -f "$units/dex-labs.service" "$units/dex-landing.service"
  systemctl --user daemon-reload
  exit
fi
[[ $EUID != 0 && -x /usr/bin/node && -f "$APP_ROOT/node_modules/express/package.json" ]] ||
  { echo "Install dependencies and run as the DEX Labs user with /usr/bin/node available."; exit 1; }
[[ $APP_ROOT != *$'\n'* && $APP_ROOT != *\\* && $APP_ROOT != *' ' ]] || exit 1
systemctl --user show-environment >/dev/null
for unit in "${services[@]}"; do
  if [[ -e "$units/$unit" ]] && ! grep -Fxq "WorkingDirectory=${APP_ROOT//%/%%}" "$units/$unit"; then
    echo "A different installation owns $unit." >&2
    exit 1
  fi
done
if [[ $(loginctl show-user "$USER" -p Linger --value) != yes ]]; then
  sudo loginctl enable-linger "$USER"
fi
mkdir -p "$units"
"$APP_ROOT/stop.sh"
write_unit() {
  cat > "$units/$1" <<UNIT
[Unit]
Description=DEX Labs $2
StartLimitIntervalSec=0

[Service]
WorkingDirectory=${APP_ROOT//%/%%}
ExecStart=/usr/bin/node $3
Restart=always
RestartSec=5
UMask=0077
StandardOutput=append:${APP_ROOT//%/%%}/$4
StandardError=inherit

[Install]
WantedBy=default.target
UNIT
}
write_unit dex-labs.service server server.js logs.txt
write_unit dex-landing.service "landing page" landing-page/server.js landing-page/logs.txt
systemctl --user daemon-reload
systemctl --user enable --now "${services[@]}"
systemctl --user is-active "${services[@]}"
