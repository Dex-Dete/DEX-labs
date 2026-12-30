# DEX Labs

DEX Labs is a self-hosted study app for Windows and Linux. A single Node.js application serves the browser interface and API. An optional second service lists local websites.

| Tool | What you can do |
| --- | --- |
| Lesson Tracker | Organize subjects and categories, import YouTube links and playlists, mark videos watched and attach files |
| AirDrop | Share temporary files and clipboard text between trusted devices |
| Printer | [Prepare and preview A4 documents, print on a Linux USB host and manage jobs](docs/printer.md) |
| Plugins | [[Monitor mining, customize Standby, manage trusted programs and share Wi-Fi](docs/plugins.md)](docs/plugins.md) |
| Clock | Run timers, alarms, stopwatches and event countdowns |
| Study | Time focus, recording and paper sessions, review statistics and use the calendar |
| To-Do | Organize tasks with lists, priorities, due times, notes and checklists |
| Calendar | Plan tasks and Clock events together by month, week or agenda |
| YouTube Downloader | Queue videos, Shorts or playlists and save video or audio files |
| Standby Mode | Display the clock, upcoming events, study activity and optional information panels |

Choose a folder in Lesson Tracker or Study to see its subjects. Drag a card to another folder or use the menu on the card. Study, Rec and Paper share folders. Stats always shows individual subjects. In Rec and Paper, expand **Add time manually** to log a session.

The directory lists saved sites. To check release notes, select the version at the bottom of the app. Upcoming events are available in Clock, Calendar and Standby.

### AirDrop on iPhone

Open DEX Labs over HTTPS, sign in and select **AirDrop**. Use **Photos & videos** or **Browse files** to send files to your server. Selecting files starts the upload. Keep the page open until it finishes. Files expire after an hour and clipboard clips after 30 minutes.

To forward a file to a nearby device, tap **Share** or select several files and tap **Share selected**. Once ready, tap **Open share sheet** and choose AirDrop if iOS offers it. Clipboard clips also have a Share button. DEX Labs uses the browser share sheet. The server itself does not advertise as an Apple AirDrop receiver.

For memory use on phones, prepare up to 20 files totaling 100 MiB at a time. For larger or unsupported files, download first and share from the Files app. Browsers without Web Share still support uploads, downloads and clipboard copying.

### YouTube Downloader

On the server install a current [yt-dlp release](https://github.com/yt-dlp/yt-dlp/releases) with its JavaScript components, [FFmpeg and FFprobe](https://ffmpeg.org/download.html), and Node.js 22 or newer. Put the executables on PATH or put yt-dlp, ffmpeg and ffprobe in the app’s private `tools-youtube` directory (with .exe extensions on Windows). Restart DEX Labs after changing PATH. The release archives do not bundle these tools.

Open **YouTube Downloader**, paste a link and choose a format. A playlist link selects the whole list. For a video with a list ID, tick **Download playlist** to include the list. Leave playlist positions empty for all items or enter a selection such as `1-4,8`. Choose MP4 or MKV with a height limit from 144p through 4320p, Best available, original audio or MP3. A limit does not upscale video. MP3 bitrate is an encoding target. Files depend on source availability and codec support.

Use only for material you have permission to download. Public YouTube links only. No sign-in cookies, DRM removal or active livestream recording. The downloader uses IPv4 and processes one job at a time, with up to ten active and queued jobs. Progress shows the current stream. Keep more than 1 GiB free. Jobs stop after 24 hours or when the disk reserve is reached. After a restart choose Retry to continue interrupted work.

When the playlist finishes, select **Download playlist as ZIP** for one archive with the numbered media files. For a partial or cancelled playlist, **Download ready files as ZIP** includes only finished items. Click a finished filename to save it on your device. Delete removes the job and its server files. Files stay under `downloads-youtube/dex-queue` outside the web root. Back them up separately if needed. Older downloader files remain separate.

### Using the other tools

Open **Site settings** via the gear in the menu or at `/#/settings`. Save each section separately. Menu labels apply to this browser. Appearance, tool visibility, home screen, AirDrop and Standby settings apply across devices. If one section fails to load, use **Try again** in that section.

In **To-Do**, use Quick add for a title and date or New task for more details. Clear the date for an unscheduled task. Search includes notes and checklist items. Select Completed to reopen a task.

In **Calendar**, select a day and add an event or task. Drag an item to another day on desktop or tap it in the day panel to edit its date on a phone. Agenda lists scheduled items for the displayed month. Enable Completed to include finished tasks. Event times are local, on a single day, and do not create alarms. Data stays in DEX Labs without Google Calendar sync.

In **Study**, pick a subject and choose Pomodoro. Select a focus / break preset or enter minutes. Only **Save as default** changes the preset shared across devices. Breaks and pauses are excluded from study time. Sessions under five seconds are discarded.

In **Clock**, choose a duration and press Start. Paused countdowns persist across reloads and restarts. Resume or remove them before downgrading to an earlier release. Alarms use the server’s local time.

**Standby → Server** refreshes every three seconds while visible. CPU percentages use the full capacity of all logical processors. The top app combines processes with the same name. Linux reads available memory, swap and CPU package or core temperatures from the kernel. Windows displays page file usage as swap and reads CPU temperature from a running LibreHardwareMonitor or OpenHardwareMonitor provider when available. Missing sensors show as unavailable. Hide this panel in Site settings → Standby.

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

Backups stay on the server. Download a copy to another device to protect against disk failure.

To recover, download a trusted ZIP from Backups. Run `node lib/recover.js /path/to/backup.zip new-folder` from the installed app with dependencies available. The command verifies hashes and extracts into a new directory only. Review the files and missing count, stop both services, save a private copy of the current installation, then copy the recovered data, uploads and landing-page/data into the matching locations. Keep your current data/private folder. Check saved timers before restarting. Verify records and attachments before disposing of the old copy.

## Upgrading and preserving data

Before upgrading, wait for active sessions and uploads to finish. Stop both services and make a private copy of the installation, including data, uploads, uploads-airdrop, landing-page/data and any custom AirDrop folder. Retain the previous application and dependency versions until the update is verified. Check lesson attachments, study totals and settings before discarding any old copy.

The 1.7 release removes CCTV, YouTube Downloader, Daily Schedule and recurring disk and Google Drive backups. The app leaves their previous records and downloaded files in place. Protect old configuration files because they may contain credentials. Existing Drive copies remain on Drive. Revoke the old Drive authorization in your Google account if it is no longer needed. Version 1.9.2 removes cloud sync.

Use the Windows tray updater or `update.bat` with the official ZIP. On Linux use `./update.sh /path/to/DEX-Labs-v1_17_0.zip`. The manual updaters keep pre-update data snapshots. For a rollback, stop the new processes and restore the prior installation and corresponding data together. Save any records created after the update first.

## Troubleshooting

See logs.txt and landing-page/logs.txt for startup errors. If a port is busy, select another port or stop your own prior installation. A missing desktop tray does not prevent running the Node.js services directly. Use `node test-playlist.js "<playlist URL>"` to diagnose playlist access. YouTube changes can affect playlist availability.

## License

UNLICENSED
