import sys
import unittest
from unittest.mock import patch
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib/plugins'))
import wifi
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "linux"))
import repeater


class Repeater(unittest.TestCase):
    def test_keeps_uplink(self):
        spare = dict(type=2, state=30, ap=True, name='spare')
        for kind in (1, 2):
            active = dict(type=kind, state=100, ap=True, name='uplink')
            self.assertRaises(ValueError, wifi.choose, [active], '')
            self.assertRaises(ValueError, wifi.choose, [active, spare], 'uplink')
            self.assertIs(wifi.choose([active, spare], ''), spare)
        self.assertRaises(ValueError, wifi.choose, [spare], '')

    def test_shared_radio(self):
        target = dict(type=2, state=30, name='dexap0', ap=True)
        station = dict(type=2, state=100, name='wlo1', path='/station', ap=True)
        with self.assertRaisesRegex(ValueError, 'setup-repeater.sh wlo1'):
            wifi.choose([station], '')
        devices = [station, target]
        self.assertIs(wifi.choose(devices, ''), target)
        config = {'802-11-wireless': {}}
        with patch.object(wifi, 'radio', return_value='phy0'):
            for freq, band, channel in [(2417, 'bg', 2), (5180, 'a', 36)]:
                def get(path, interface, key):
                    return '/ap' if key == 'ActiveAccessPoint' else freq
                wifi.match_uplink(config, target, devices, get)
                self.assertEqual(config['802-11-wireless'], dict(band=band, channel=channel))
        with patch.object(wifi, 'radio', side_effect=['phy0', 'phy1']):
            config = {'802-11-wireless': {}}
            wifi.match_uplink(config, target, devices, None)
            self.assertEqual(config['802-11-wireless'], {})
        self.assertRaises(ValueError, wifi.channel_for, 5955)

    def test_dedicated_ap(self):
        request = dict(ssid='DEX Wi-Fi'.encode().hex(), key='ab' * 32, limit=25)
        config = repeater.configuration(request, 2).splitlines()
        for setting in ('interface=dexap0', 'bridge=dexbr0', 'channel=2', 'hw_mode=g',
                        'wpa=2', 'rsn_pairwise=CCMP', 'ssid2=' + request['ssid']):
            self.assertIn(setting, config)
        self.assertIn('hw_mode=a', repeater.configuration(request, 36))
        for bad in (dict(ssid='ab' * 33), dict(ssid='ab\ninterface=wlo1'),
                    dict(key='z' * 64), dict(limit=True), dict(limit=10001)):
            self.assertRaises(ValueError, repeater.configuration, {**request, **bad}, 2)

    def test_profile(self):
        for limit in (0, 25):
            config = wifi.profile(dict(ssid='Test', password='example!', limit=limit), 'spare')
            self.assertEqual(config['ipv4']['method'], 'shared')
            self.assertFalse(config['connection']['autoconnect'])
            self.assertEqual(config['802-11-wireless-security']['proto'], ['rsn'])
            if limit:
                self.assertEqual(config['tc']['qdiscs'][0]['rate'], 3125000)
            else:
                self.assertNotIn('tc', config)


if __name__ == '__main__':
    unittest.main()
