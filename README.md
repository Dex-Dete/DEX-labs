# DEX Labs 1.9

DEX Labs is a self-hosted study app for Windows and Linux. A single Node.js application serves the browser interface and API. An optional second service lists local websites.

| Tool | What you can do |
| --- | --- |
| Lesson Tracker | Organize subjects and categories, import YouTube links and playlists, mark videos watched and attach files |
| AirDrop | Share temporary files and clipboard text between trusted devices |
| Clock | Run timers, alarms, stopwatches and event countdowns |
| Study | Time focus, recording and paper sessions, review statistics and use the calendar |
| To-Do | Schedule tasks on calendar dates and mark them complete |
| Standby Mode | Display the clock, upcoming events, study activity and optional information panels |

Open **Site settings** via the gear in the menu or at `/#/settings`. Save each section separately. Menu labels apply to this browser. Appearance, tool visibility, home screen, AirDrop and Standby settings apply across devices. If one section fails to load, use **Try again** in that section.

In **Study**, pick a subject and choose Pomodoro. Select a focus / break preset or enter minutes. Only **Save as default** changes the preset shared across devices. Breaks and pauses are excluded from study time. Sessions under five seconds are discarded.

In **Clock**, choose a duration and press Start. Paused countdowns persist across reloads and restarts. Resume or remove them before downgrading to an earlier release. Alarms use the server’s local time.

## Installation

Use Node.js 22 with npm. The ZIP contains both Windows and Linux launchers. The Linux tar archive preserves executable permissions. Verify the downloaded archive against SHA256SUMS and extract it into a dedicated writable folder.

**Windows** — Run `install.bat` as your normal desktop user. It installs dependencies and sets up shortcuts and the tray. Use `start.bat`, `stop.bat` or `debug.bat` to control the app. The tray provides settings, logs and updates. If upgrading from an earlier release, exit the old tray first. Check that both old services have stopped before starting the new version.

**Linux** — See [Linux setup and commands](LINUX-README.md) for desktop and headless use. The optional tray requires a graphical session.

**Local development** — Run `npm ci --ignore-scripts` followed by `npm test`. For local-only access set `DEX_HOST` to `127.0.0.1` in each terminal before starting a service. Use `npm start` for the main app and `npm run start:landing` for the optional directory. Open http://localhost:3002 and complete the AirDrop preferences. A backup folder is no longer required.

| Environment variable | Purpose | Default |
| --- | --- | --- |
| DEX_HOST | Listener address for both services | All IPv4 interfaces |
| PORT | Main application port | Stored configuration or 3002 |
| DEX_LANDING_PORT | Site directory port | Stored configuration or 80 |

The app and directory share one password. Restrict access to trusted private devices. Keep both ports off the public internet. Neither installer opens firewall ports. Playlist import and release checks use internet access.

## Private access

On the host, open http://localhost:3002 and create a password of at least 6 characters. There is no username. Browsers remember the session for 90 days, with a maximum of 20 sessions. **Site settings → Security** changes the password or signs out devices. A password change revokes other sessions. Protect the installation directory and its private files with your operating system account.

Remote plain HTTP is disabled. For Tailscale Serve, proxy the directory from private HTTPS to loopback, preserving the host and HTTPS forwarding headers. Set `data/private/site.json` to a JSON object with `host` equal to your full HTTPS hostname without a scheme or port. Optionally set `owner` to the SHA-256 hex digest of your lowercase Tailscale login to permit first setup through Serve. Use only a trusted loopback proxy that supplies the authenticated Tailscale identity. Restart both services. Use / for the directory and /app for DEX Labs. Remote HTTP shortcuts redirect to that configured private origin.

## Backups and recovery

**Site settings → Backups** runs on demand and every 24 hours while enabled and running. Seven verified ZIP files are retained under `backups/snapshots`. Backups include active app records, settings, the site directory and available lesson attachments. Missing attachments are counted. Temporary clipboard shares, AirDrop transfers, retired services, login data and OAuth credentials are excluded. Keep backups private. ZIP contents are unencrypted.

For Google Drive, install [rclone](https://rclone.org/downloads/) on the server PATH or set DEX_RCLONE to the executable. From localhost choose **Connect Google Drive**, approve rclone access, then return to Backups. For a headless server, run `linux/connect-drive.sh user@host "/absolute/path/to/DEX Labs"` on a Linux desktop with trusted key-based SSH access. This opens the Google prompt through a temporary loopback tunnel. A desktop shortcut registered for `dexlabs-drive://connect` can run this command directly. No pasted codes are needed. The app uses [drive.file access](https://rclone.org/drive/#drive-file), uploads the latest ZIP and future backups to **DEX Labs Backups**, and verifies each upload. Drive retains copies until you remove them. Disconnect removes the local token. You can also revoke rclone in your Google account.

To recover, download a trusted ZIP from Backups or Drive. Run `node lib/recover.js /path/to/backup.zip new-folder` from the installed app with dependencies available. The command verifies hashes and extracts into a new directory only. Review the files and missing count, stop both services, save a private copy of the current installation, then copy the recovered data, uploads and landing-page/data into the matching locations. Keep your current data/private folder. Check saved timers before restarting. Verify records and attachments before disposing of the old copy.

## Upgrading and preserving data

Before upgrading, wait for active sessions and uploads to finish. Stop both services and make a private copy of the installation, including data, uploads, uploads-airdrop, landing-page/data and any custom AirDrop folder. Retain the previous application and dependency versions until the update is verified. Check lesson attachments, study totals and settings before discarding any old copy.

The 1.7 release removes CCTV, YouTube Downloader, Daily Schedule and recurring disk and Google Drive backups. The app leaves their previous records and downloaded files in place. Protect old configuration files because they may contain credentials. Existing Drive copies remain on Drive. Revoke the old Drive authorization in your Google account if it is no longer needed. The new backup service never imports old Drive credentials.

Use the Windows tray updater or `update.bat` with the official ZIP. On Linux use `./update.sh /path/to/DEX-Labs-v1_9_1.zip`. The manual updaters keep pre-update data snapshots. For a rollback, stop the new processes and restore the prior installation and corresponding data together. Save any records created after the update first.

## Troubleshooting

See logs.txt and landing-page/logs.txt for startup errors. If a port is busy, select another port or stop your own prior installation. A missing desktop tray does not prevent running the Node.js services directly. Use `node test-playlist.js "<playlist URL>"` to diagnose playlist access. YouTube changes can affect playlist availability.

## License

UNLICENSED
