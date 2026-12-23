# Plugins

Sign in from any device using your private DEX Labs HTTPS address or localhost and open **Plugins**. The letters indicate the server platforms each program supports. (W) is Windows, (L) is Linux and (W/L) supports both. New plugins start disabled. **Enable** starts the program now and on subsequent server starts. **Disable** stops it and cancels autostart. If a start fails, check Settings and choose Retry or Disable. Refresh status to check for later exits. Hiding Plugins in navigation leaves programs running.

## Wi-Fi Repeater (L)

Use a Linux desktop session with NetworkManager and permission to share connections. Fedora users can install the dependencies with the following command.

```sh
sudo dnf install NetworkManager-wifi python3-dbus dnsmasq iproute-tc
```

On Debian or Ubuntu install network-manager, python3-dbus, dnsmasq-base and iproute2. On Arch install networkmanager, python-dbus, dnsmasq and iproute2. NetworkManager starts its own dnsmasq instance. Run DEX Labs as a normal user.

1. Connect to Ethernet or Wi-Fi. Check interfaces with `nmcli device status`. For Ethernet, leave an AP-capable Wi-Fi interface disconnected with the radio on. For Wi-Fi, use a second adapter or a separate, already configured AP interface supported by the driver. A single connected Wi-Fi interface cannot be reused by this plugin.
2. Open **Settings** beside Wi-Fi Repeater. Choose a network name up to 32 bytes and an 8–63 character printable ASCII password. Leave the interface empty to select a free one or specify its name. Set the combined client download cap in whole Mbps, or 0 for unlimited. Upload speed stays unrestricted.
3. Save and enable. Join the new WPA2 network from another device. Saving while enabled restarts the hotspot and disconnects clients. If a requested cap cannot be verified the hotspot shuts down. Use **Run speed test** for an approximate host download measurement from Cloudflare (up to 10 MB). Test from a connected device to measure actual client performance.

NetworkManager shares the host's default route using IPv4 NAT and DHCP. This creates a separate network. Only share with trusted clients, who may be able to reach local services. The temporary profile disappears when the plugin exits. Passwords stay in a private local settings file in plaintext. Protect the installation and any full-directory backups.

### One Wi-Fi adapter on Fedora

For Intel adapters that support a managed connection and an AP together, check the valid interface combinations in `iw list`. The same combination must include managed and AP. Use the connected interface listed by `nmcli device status` in place of wlo1. From the installation folder as the account running DEX Labs, run this once.

```sh
sudo bash linux/setup-repeater.sh wlo1
```

Run the command again when upgrading from v1.19.2. This replaces the earlier polkit rule with a systemd socket accessible to the installing account. It installs hostapd, dnsmasq, python3-dbus and iproute-tc if needed. NetworkManager leaves dexap0 unmanaged so hostapd can use it as an access point. The helper starts on demand and asks NetworkManager for a temporary shared bridge called dexbr0. Disabling the plugin stops hostapd and releases the bridge. The DEX Labs server runs without root.

Select dexap0 in Settings and choose Retry or Enable. The plugin selects the uplink channel each time it starts. If the uplink changes channels, restart the plugin. Driver and regulatory restrictions can prevent AP operation on some channels. Try a 2.4 GHz uplink or a separate adapter if necessary.

To remove the secondary interface, services and socket, disable the plugin and run `sudo bash linux/setup-repeater.sh --remove`. This leaves the distribution packages installed.

## Build a plugin with Node.js or an AI coding assistant

Create `data/private/extensions/hello/` under the installation. Use a unique lowercase folder name starting with a letter and containing letters, digits or hyphens (48 characters maximum). Reserve `wifi-repeater` for the built-in plugin. Review code and dependencies before enabling. Plugins have the same filesystem, network and process permissions as DEX Labs. Only install code you trust.

Save this as `plugin.json`.

```json
{
  "name": "Local greeting",
  "description": "Writes a greeting to a local file when started.",
  "platforms": ["win32", "linux"],
  "fields": [{"key":"greeting","label":"Greeting","type":"text","default":"Hello!"}]
}
```

Save this as `index.js`.

```js
const fs = require('node:fs');
const lines = require('node:readline').createInterface({ input: process.stdin });
lines.once('line', line => {
  const { greeting } = JSON.parse(line);
  fs.writeFileSync('greeting.txt', greeting);
  console.log('READY');
});
lines.on('close', () => process.exit(0));
```

Restart DEX Labs, enable Local greeting and check greeting.txt inside the plugin folder. Disable before removing or editing the plugin, then restart to rescan.

The host launches index.js in its folder and writes one JSON settings line to stdin. Print READY as the first stdout line within 35 seconds. Keep stdin open and handle EOF by stopping timers and child processes promptly. DEX Labs allows 2.5 seconds for cleanup on Disable before terminating the child. Keep private data out of logs. No packages are installed automatically.

Fields support text, number and password. Use unique alphanumeric keys beginning with a letter, with optional underscores. Passwords have no manifest defaults. A blank password retains the saved value. Settings are stored in data/private/plugin-ID.json and omitted from in-app snapshots along with plugin code. Back up trusted plugins separately.
