"""Run one temporary NetworkManager AP for as long as the parent pipe is open."""
import hashlib
import socket
import json
import os
import pwd
import select
import subprocess
import sys
import time
import dbus

NM = 'org.freedesktop.NetworkManager'
ROOT = '/org/freedesktop/NetworkManager'
DEVICE = NM + '.Device'
ACTIVE = NM + '.Connection.Active'


def choose(devices, requested):
    if not any(d['type'] in (1, 2) and d['state'] == 100 for d in devices):
        raise ValueError('Connect to Ethernet or Wi-Fi first.')
    for d in devices:
        if (d['type'] == 2 and d['state'] == 30 and d['ap']
                and (not requested or d['name'] == requested)):
            return d
    if not requested or requested == 'dexap0':
        for d in devices:
            if d['type'] == 2 and d['state'] == 100 and d['ap'] and str(d['name']).isalnum():
                raise ValueError('No free hotspot interface. On a compatible Fedora radio, run sudo bash '
                                 'linux/setup-repeater.sh ' + str(d['name']) + ' once from the DEX Labs folder, '
                                 'then Retry. Otherwise use a second adapter.')
    raise ValueError('No free AP interface. Check the selected interface and Wi-Fi radio.')


def channel_for(freq):
    if 2412 <= freq <= 2472 and (freq - 2407) % 5 == 0:
        return 'bg', (freq - 2407) // 5
    if 5000 < freq < 5900 and freq % 5 == 0:
        return 'a', (freq - 5000) // 5
    raise ValueError('Use a 2.4 GHz or 5 GHz uplink that permits hotspot operation.')


def radio(name):
    return os.path.realpath('/sys/class/net/' + str(name) + '/phy80211', strict=True)


def match_uplink(config, target, devices, get):
    for d in devices:
        if d['type'] != 2 or d['state'] != 100 or radio(d['name']) != radio(target['name']):
            continue
        ap = get(d['path'], DEVICE + '.Wireless', 'ActiveAccessPoint')
        freq = get(ap, NM + '.AccessPoint', 'Frequency')
        band, channel = channel_for(int(freq))
        config['802-11-wireless'].update(band=band, channel=dbus.UInt32(channel))
        return


def profile(settings, name):
    config = {
        'connection': {'id': 'DEX Labs Repeater', 'type': '802-11-wireless',
                       'interface-name': name, 'autoconnect': False,
                       'permissions': dbus.Array(['user:' + pwd.getpwuid(os.getuid()).pw_name + ':'],
                                                 signature='s')},
        '802-11-wireless': {'ssid': dbus.ByteArray(settings['ssid'].encode()), 'mode': 'ap'},
        '802-11-wireless-security': {'key-mgmt': 'wpa-psk', 'proto': dbus.Array(['rsn'], signature='s'),
                                    'psk': settings['password']},
        'ipv4': {'method': 'shared'},
        'ipv6': {'method': 'disabled'},
    }
    if settings['limit']:
        rate = settings['limit'] * 125000  # Mbps to bytes per second
        qdisc = {'kind': 'tbf', 'parent': dbus.UInt32(0xffffffff), 'handle': dbus.UInt32(0),
                 'rate': dbus.UInt64(rate), 'burst': dbus.UInt32(max(65536, rate // 100)),
                 'latency': dbus.UInt32(50000)}
        config['tc'] = {'qdiscs': dbus.Array([qdisc], signature='a{sv}')}
    return config


def check_limit(name, limit):
    output = subprocess.check_output(['tc', '-j', 'qdisc', 'show', 'dev', name], timeout=3)
    if not any(q['kind'] == 'tbf' and q.get('root') and q['options']['rate'] == limit * 125000
               for q in json.loads(output)):
        raise ValueError('NetworkManager did not apply the requested speed limit. Hotspot stopped.')


def shared_radio(settings):
    ssid = settings['ssid'].encode()
    key = hashlib.pbkdf2_hmac('sha1', settings['password'].encode(), ssid, 4096, 32)
    request = {'ssid': ssid.hex(), 'key': key.hex(), 'limit': settings['limit']}
    with socket.socket(socket.AF_UNIX) as client:
        client.settimeout(28)
        client.connect('/run/dex-repeater.sock')
        client.sendall(json.dumps(request).encode() + b'\n')
        with client.makefile('rb') as stream:
            status = stream.readline(512).decode().strip()
        if status != 'READY':
            raise ValueError(status or 'Fedora hotspot service disconnected. Retry in a few seconds.')
        if settings['limit']:
            check_limit('dexap0', settings['limit'])
        print('READY', flush=True)
        if sys.stdin in select.select([sys.stdin, client], [], [])[0]:
            # Let the previous socket worker release its bridge before Save restarts us.
            client.shutdown(socket.SHUT_WR)
            client.settimeout(1.5)
            try:
                client.recv(1)
            except OSError:
                pass
            time.sleep(.25)


def run(settings):
    bus = dbus.SystemBus()

    def get(path, interface, key):
        obj = bus.get_object(NM, path, introspect=False)
        return obj.Get(interface, key, dbus_interface=dbus.PROPERTIES_IFACE)

    manager = dbus.Interface(bus.get_object(NM, ROOT), NM)
    devices = []
    for path in manager.GetDevices():
        kind = get(path, DEVICE, 'DeviceType')
        if kind not in (1, 2):
            continue
        devices.append(dict(path=path, name=get(path, DEVICE, 'Interface'), type=kind,
                            state=get(path, DEVICE, 'State'),
                            ap=kind == 2 and get(path, DEVICE + '.Wireless', 'WirelessCapabilities') & 64))
    if (os.path.exists('/run/dex-repeater.sock') and
            (settings['device'] == 'dexap0' or (not settings['device'] and
             not any(d['type'] == 2 and d['state'] == 30 and d['ap'] for d in devices)))):
        try:
            return shared_radio(settings)
        except OSError:
            raise ValueError('Check the Fedora hotspot service and access to /run/dex-repeater.sock.')
    target = choose(devices, settings['device'])
    config = profile(settings, str(target['name']))
    match_uplink(config, target, devices, get)
    if get(target['path'], DEVICE, 'State') != 30:
        raise ValueError('The selected interface is busy. Try again.')
    _, active, _ = manager.AddAndActivateConnection2(
        config, target['path'], '/', {'persist': 'volatile', 'bind-activation': 'dbus-client'})
    deadline = time.monotonic() + 25
    ready = False
    while True:
        state = get(active, ACTIVE, 'State')
        if state == 2 and not ready:
            if settings['limit']:
                check_limit(str(target['name']), settings['limit'])
            print('READY', flush=True)
            ready = True
        if state > 2 or (not ready and time.monotonic() > deadline):
            raise ValueError('Hotspot activation failed. Check AP support, permissions and dnsmasq.')
        if select.select([sys.stdin], [], [], 2 if ready else 0.25)[0]:
            return  # Closing this bus client also removes its volatile connection.


if __name__ == '__main__':
    try:
        run(json.loads(sys.stdin.readline()))
    except ValueError as error:
        print(str(error) if type(error) is ValueError else 'Invalid system response.', flush=True)
        sys.exit(1)
    except dbus.DBusException:
        print('NetworkManager refused hotspot activation. Check sharing permissions and channel support.', flush=True)
        sys.exit(1)
    except (OSError, subprocess.SubprocessError):
        print('Install iproute-tc to verify the speed limit.', flush=True)
        sys.exit(1)
