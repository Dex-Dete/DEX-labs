"""Socket-activated Fedora AP helper. Only accepts settings for the dedicated AP."""
import json
import os
import re
import select
import socket
import subprocess
import sys
import time
from pathlib import Path

import dbus

ROOT = '/org/freedesktop/NetworkManager'
NM = 'org.freedesktop.NetworkManager'
RUNTIME = Path('/run/dex-repeater')


def configuration(request, channel):
    ssid, key, limit = request['ssid'], request['key'], request['limit']
    if (not re.fullmatch(r'(?:[0-9a-f]{2}){1,32}', ssid) or
            not re.fullmatch(r'[0-9a-f]{64}', key) or
            type(limit) is not int or not 0 <= limit <= 10000):
        raise ValueError('Invalid hotspot settings.')
    if not (1 <= channel <= 13 or 32 <= channel <= 177):
        raise ValueError('Unsupported Wi-Fi channel.')
    return (f'interface=dexap0\nbridge=dexbr0\ndriver=nl80211\nctrl_interface={RUNTIME}/ctrl\n'
            f'ssid2={ssid}\nhw_mode={"g" if channel <= 13 else "a"}\nchannel={channel}\n'
            f'ieee80211n=1\nwmm_enabled=1\nwpa=2\nwpa_key_mgmt=WPA-PSK\nrsn_pairwise=CCMP\nwpa_psk={key}\n')


def output(*args):
    return subprocess.check_output(args, text=True, timeout=4)


def share(bus):
    if Path('/sys/class/net/dexbr0').exists():
        raise ValueError('The dexbr0 bridge is busy. Retry in a few seconds.')
    manager = dbus.Interface(bus.get_object(NM, ROOT), NM)
    config = {
        'connection': {'id': 'DEX Labs sharing', 'type': 'bridge',
                       'interface-name': 'dexbr0', 'autoconnect': False},
        'bridge': {'stp': False},
        'ipv4': {'method': 'shared', 'never-default': True},
        'ipv6': {'method': 'disabled'},
    }
    _, active, _ = manager.AddAndActivateConnection2(
        config, '/', '/', {'persist': 'volatile', 'bind-activation': 'dbus-client'})
    return bus.get_object(NM, active, introspect=False)


def run(client, uplink):
    client.settimeout(5)
    with client.makefile('rb') as stream:
        request = json.loads(stream.readline(512))
    info = output('/usr/bin/iw', 'dev', uplink, 'info')
    match = re.search(r'channel (\d+) \((\d+) MHz\)', info)
    if not match or int(match[2]) >= 5900 or 'Connected to ' not in output('/usr/bin/iw', 'dev', uplink, 'link'):
        raise ValueError('Connect the Wi-Fi uplink on 2.4 or 5 GHz first.')
    config = configuration(request, int(match[1]))
    bus = dbus.SystemBus()
    active = share(bus)
    config_file = RUNTIME / 'hotspot.conf'
    config_file.write_text(config)
    deadline = time.monotonic() + 20
    with subprocess.Popen(['/usr/bin/hostapd', str(config_file)], stdin=subprocess.DEVNULL,
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) as ap:
        try:
            ready = False
            while not select.select([client], [], [], 1 if ready else .25)[0]:
                if ap.poll() is not None:
                    raise ValueError('Access point failed. Check the uplink channel and hardware support.')
                state = active.Get(NM + '.Connection.Active', 'State', dbus_interface=dbus.PROPERTIES_IFACE)
                if state > 2:
                    raise ValueError('NetworkManager stopped internet sharing.')
                if ready:
                    continue
                if time.monotonic() > deadline:
                    raise ValueError('Timed out waiting for hotspot and internet sharing.')
                if state != 2 or not (RUNTIME / 'ctrl/dexap0').exists():
                    continue
                status = output('/usr/bin/hostapd_cli', '-p', str(RUNTIME / 'ctrl'), '-i', 'dexap0', 'status')
                if 'state=ENABLED' not in status.splitlines():
                    continue
                limit = request['limit']
                if limit:
                    output('/usr/sbin/tc', 'qdisc', 'replace', 'dev', 'dexap0', 'root', 'tbf',
                           'rate', f'{limit}mbit', 'burst', str(max(65536, limit * 1250)), 'latency', '50ms')
                client.sendall(b'READY\n')
                ready = True
        finally:
            if ap.poll() is None:
                ap.terminate()
                try:
                    ap.wait(timeout=2)
                except subprocess.TimeoutExpired:
                    ap.kill()


if __name__ == '__main__':
    os.umask(0o077)
    with socket.socket(fileno=0) as connection:
        try:
            run(connection, sys.argv[1])
        except (ValueError, TypeError, KeyError, OSError, subprocess.SubprocessError, dbus.DBusException) as err:
            message = str(err) if type(err) is ValueError else 'Fedora hotspot service failed. Check NetworkManager and hostapd.'
            print(type(err).__name__, file=sys.stderr)
            connection.sendall(message.encode() + b'\n')
