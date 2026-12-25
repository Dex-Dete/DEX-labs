# DEX Labs on Linux

This release shares its application code with Windows. Use a fresh checkout or extracted release and a regular user. Keep the checkout separate from any running installation.

## Local development

Use Node.js 22 and npm. From the project root, run the following commands.

```sh
npm ci --ignore-scripts
npm test
```

For a manual check on this computer, run each service in its own terminal.

```sh
DEX_HOST=127.0.0.1 PORT=3002 npm start
DEX_HOST=127.0.0.1 DEX_LANDING_PORT=8080 npm run start:landing
```

Open http://localhost:3002 for the app and http://localhost:8080 for the site directory. Stop foreground processes with Ctrl+C. Launching the app starts alarm checks and temporary share expiry. The automated tests avoid those jobs.

The default bind address is all IPv4 interfaces for compatibility. Create your password on localhost. See README.md for trusted HTTPS access and local backup recovery. Remote plain HTTP is blocked. Restrict access to trusted devices. The main port defaults to 3002 and the directory to 80. Environment variables take priority over stored values. Use a high directory port when running without permission to bind port 80. Keep the main port in data/config.json consistent with the saved link in the directory.

## Linux commands

| Command | Purpose |
| --- | --- |
| ./start.sh | Start both services in the background and try the Python tray when a display is present |
| ./stop.sh | Stop processes managed by this installation using .run PID files |
| ./restart.sh | Stop and start the managed services |
| ./debug.sh | Run the main app in the foreground |
| ./install.sh | Install dependencies, attempt optional system package installation, create desktop shortcuts and login autostart, and launch the app |
| ./uninstall.sh | Stop managed processes and remove desktop integration while retaining user data |
| ./update.sh /path/to/release.zip | Apply a trusted newer Linux release with package.json at the archive root |

Linux scripts need Bash and procfs. Restore executable permissions after extracting ZIP archives with `chmod +x ./*.sh linux/*.sh tray.py`. The desktop installer uses the distribution package manager where available. It does not open firewall ports or change Node capabilities. On a headless machine, skip desktop installation and run the foreground commands. No systemd unit is included yet.

Desktop features can use PyGObject and GTK 3 for the tray, wl-copy or xclip/xsel for clipboard sharing, and paplay, aplay or ffplay for sound. Availability depends on the desktop session.

Check logs.txt and landing-page/logs.txt for errors. A busy port should be resolved by selecting another port. Keep independent backups of both data directories, attachments, other user files and configuration before updates. The manual updater does not verify signatures or automatically roll back. Do not use it for an unapproved development build.

## Fedora and Wi-Fi Repeater

Use the Linux tar.gz from [GitHub Releases](https://github.com/Dex-Dete/DEX-labs/releases/latest). Extract it into a writable directory and run `./install.sh` as your normal user. Existing installations can use the release ZIP with `./update.sh`. For the optional hotspot on Fedora, run `sudo dnf install NetworkManager-wifi python3-dbus dnsmasq iproute-tc`. NetworkManager should be running and managing the adapters. See [Plugins](docs/plugins.md) for configuration and hardware requirements.

## Start at boot without desktop login

After installation, run `bash linux/setup-boot.sh` as the installation owner on a systemd host with /usr/bin/node. This enables lingering for your account, so all enabled user services can run before login and after logout. The home directory must be available at boot. Retain permission to bind the landing page port or configure a high port. Keep this installation in place while enabled.

Check both servers with `systemctl --user status dex-labs dex-landing`. Both use their usual logs.txt files. The desktop login launcher starts the tray without duplicating servers. Use restart.sh to restart both. Enabled plugins retry automatically when networking is late or a plugin exits. Disable a plugin to cancel retries.

On Fedora, follow docs/plugins.md for single-radio setup. Rerun the updated setup-repeater.sh once if an earlier version installed the socket with network dependencies.

Run `bash linux/setup-boot.sh --remove` to stop and remove both services. Account lingering is shared with other applications and remains enabled. If no other services need it, run `sudo loginctl disable-linger "$USER"`. Run start.sh to resume desktop mode.
