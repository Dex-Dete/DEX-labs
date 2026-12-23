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
socket=/etc/systemd/system/dex-hotspot.socket
worker=/etc/systemd/system/dex-hotspot@.service
helper=/usr/local/libexec/dex-repeater.py
unmanaged=/etc/NetworkManager/conf.d/90-dex-repeater.conf
if [[ ${1:-} == --remove ]]; then
  if [[ -f $socket ]]; then systemctl disable --now dex-hotspot.socket; fi
  if [[ -f $service ]]; then systemctl disable --now dex-repeater.service; fi
  rm -f "$service" "$rule" "$socket" "$worker" "$helper" "$unmanaged"
  nmcli general reload conf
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
rpm -q iproute-tc hostapd python3-dbus dnsmasq >/dev/null || dnf install -y iproute-tc hostapd python3-dbus dnsmasq
install -D -m 0755 "$(dirname "$0")/repeater.py" "$helper"
cat > "$unmanaged" <<'CONF'
[device-dex-repeater]
match-device=interface-name:dexap0
managed=0
CONF
nmcli general reload conf
if [[ -f $socket ]]; then systemctl stop dex-hotspot.socket; fi
if systemctl is-active --quiet dex-repeater.service; then systemctl stop dex-repeater.service; fi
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
ExecStop=/usr/bin/iw dev dexap0 del

[Install]
WantedBy=multi-user.target
UNIT
cat > "$socket" <<UNIT
[Unit]
Requires=dex-repeater.service
After=dex-repeater.service

[Socket]
ListenStream=/run/dex-repeater.sock
SocketUser=$SUDO_USER
SocketMode=0600
Accept=yes
MaxConnections=1
RemoveOnStop=yes

[Install]
WantedBy=multi-user.target
UNIT
cat > "$worker" <<UNIT
[Unit]
BindsTo=dex-repeater.service
After=dex-repeater.service

[Service]
ExecStart=/usr/bin/python3 -I $helper $uplink
StandardInput=socket
StandardOutput=journal
RuntimeDirectory=dex-repeater
RuntimeDirectoryMode=0700
UMask=0077
ProtectHome=yes
ProtectSystem=strict
PrivateTmp=yes
NoNewPrivileges=yes
CapabilityBoundingSet=CAP_NET_ADMIN CAP_NET_RAW
UNIT
# Supersede the broader v1.19.2 policy with an account-only socket.
rm -f "$rule"
restorecon "$service" "$worker" "$socket" "$helper" "$unmanaged"
systemctl daemon-reload
systemctl enable --now dex-repeater.service dex-hotspot.socket
nmcli -f DEVICE,TYPE,STATE device
echo "In DEX Labs, choose Wi-Fi Repeater and Retry. Use dexap0 as the hotspot interface."
