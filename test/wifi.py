import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lib/plugins'))
import wifi


class Repeater(unittest.TestCase):
    def test_keeps_uplink(self):
        spare = dict(type=2, state=30, ap=True, name='spare')
        for kind in (1, 2):
            active = dict(type=kind, state=100, ap=True, name='uplink')
            self.assertRaises(ValueError, wifi.choose, [active], '')
            self.assertRaises(ValueError, wifi.choose, [active, spare], 'uplink')
            self.assertIs(wifi.choose([active, spare], ''), spare)
        self.assertRaises(ValueError, wifi.choose, [spare], '')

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
