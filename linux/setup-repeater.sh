#!/usr/bin/env bash
# One-time Fedora setup for a supported shared Wi-Fi radio.
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin LC_ALL=C
if (( EUID != 0 )) || [[ ! ${SUDO_USER:-} =~ ^[a-z_][a-z0-9_-]*$ || $SUDO_USER == root ]]; then
  echo "Run sudo bash linux/setup-repeater.sh UPLINK as the DEX Labs user." >&2
  exit 1
fi
service=/etc/systemd/system/dex-repeater.service
rule=/etc/polkit-1/rules.d/49-dex-repeater.rules
if [[ ${1:-} == --remove ]]; then
  if [[ -f $service ]]; then systemctl disable --now dex-repeater.service; fi
  rm -f "$service" "$rule"
  systemctl daemon-reload
  exit
fi
uplink=${1:-}
[[ $uplink =~ ^[a-zA-Z0-9_]{1,15}$ && $uplink != dexap0 && -d /sys/class/net/$uplink/phy80211 ]] ||
  { echo "Specify the connected Wi-Fi interface from nmcli device status."; exit 1; }
phy=$(basename "$(readlink -f "/sys/class/net/$uplink/phy80211")")
iw phy "$phy" info | awk '
  /valid interface combinations:/ {combos=1}
  combos && /#\{ managed[ ,]/ && /#\{ AP[ ,]/ {ok=1}
  END {exit !ok}' || { echo "This radio does not advertise separate station and AP modes."; exit 1; }
if [[ -e /sys/class/net/dexap0 ]]; then
  if ! systemctl is-active --quiet dex-repeater.service; then
    echo "Another interface already owns dexap0. Leaving it untouched."; exit 1
  fi
fi
rpm -q iproute-tc >/dev/null || dnf install -y iproute-tc
# A distinct locally administered address avoids reusing the station address.
mac=02:$(od -An -N5 -tx1 /dev/urandom | xargs | tr ' ' ':')
cat > "$service" <<UNIT
[Unit]
Description=DEX Labs secondary Wi-Fi interface
After=NetworkManager.service sys-subsystem-net-devices-$uplink.device
BindsTo=sys-subsystem-net-devices-$uplink.device
Wants=NetworkManager.service

[Service]
Type=oneshot
RemainAfterExit=yes
ExecStart=/usr/bin/iw dev $uplink interface add dexap0 type __ap addr $mac
ExecStartPost=-/usr/bin/nmcli device set dexap0 autoconnect no
ExecStop=/usr/bin/iw dev dexap0 del

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now dex-repeater.service
# The app runs without root, including during a headless SSH session.
cat > "$rule" <<RULE
polkit.addRule(function(action, subject) {
    if (subject.user === "$SUDO_USER" &&
        (action.id === "org.freedesktop.NetworkManager.network-control" ||
         action.id === "org.freedesktop.NetworkManager.settings.modify.own" ||
         action.id === "org.freedesktop.NetworkManager.wifi.share.protected")) {
        return polkit.Result.YES;
    }
});
RULE
restorecon "$rule" "$service"
nmcli -f DEVICE,TYPE,STATE device
echo "In DEX Labs, choose Wi-Fi Repeater and Retry. Use dexap0 as the hotspot interface."
