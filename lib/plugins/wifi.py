"""Run one temporary NetworkManager AP for as long as the parent pipe is open."""
import json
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
    raise ValueError('No free AP interface. Turn on Wi-Fi and use a spare adapter or a separate AP interface. Your active connection was left alone.')


def profile(settings, name):
    config = {
        'connection': {'id': 'DEX Labs Repeater', 'type': '802-11-wireless',
                       'interface-name': name, 'autoconnect': False},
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
    target = choose(devices, settings['device'])
    config = profile(settings, str(target['name']))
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
        sys.exit('NetworkManager unavailable or access denied.')
    except (OSError, subprocess.SubprocessError):
        print('Install iproute-tc to verify the speed limit.', flush=True)
        sys.exit(1)
