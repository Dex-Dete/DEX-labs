# DEX Labs — Project Briefing (for a new Claude session)

This document exists so a fresh Claude conversation can pick up this
project with full context, without needing the entire chat history that
built it. Paste this whole file as the first message in a new
conversation, along with the current project zip.

## v1.24.0 (for future sessions)

Keep XMRig config discovery restricted to the active process’s explicit fixed path. Never expose credentials, arbitrary files or the wallet in Standby. Keep MoneroOcean opt-in, distinguish network estimates from measured account credits, and test copying the full address on mobile.

## v1.23.0 (for future sessions)

Crypto is opt-in through Settings → Navigation. Keep the monitor independent of navigation and use Settings → Standby as the sole widget editor. Share the private sampler across views. Show only an active miner’s detected address in the footer, keep wallet data out of compact responses and require explicit pool consent. Preserve the legacy history migration and test downtime gaps.

## v1.22.0 (for future sessions)

Keep Settings → Updates authenticated and use the shared activity checks. Publish the root-layout ZIP and SHA256SUMS together. Test both GitHub assets and pinned downloads links. The server schedules updates, the Windows tray applies verified packages and managed Linux installs need an independent systemd user unit. Exercise replacement of update.sh itself during upgrade tests.

## v1.21.0 (for future sessions)

Mining monitor runs in process with the plugin lifecycle. Keep local discovery read-only, require explicit pool settings before sending an address, and keep account data under data/private. Preserve unavailable samples and distinguish pool-wide rates from local speeds. The Standby widget registry shares one editor across Plugins and Settings. Keep navigation visibility independent of card order.

## v1.20.1 (for future sessions)

Keep the Fedora socket independent of network startup. Only the worker waits for dex-repeater.service. Test delayed plugin startup, manual disable and restart recovery. Linux boot mode uses lingering user services and retains desktop tray support. Keep start, stop, update and uninstall aware of the owning installation.

## v1.20.0 (for future sessions)

Keep Light Novel’s A4 default. Fold uses novel + booklet, while cutStack and booklet are mutually exclusive. Keep the renderer’s 120-page sections aligned with the preview’s 30-sheet groups per copy. Run python3 test/folds.py and the printer tests when changing layout or duplex order.

## v1.19.3 (for future sessions)

Keep dexap0 unmanaged on Fedora shared radios. Use the account-only systemd socket, hostapd and volatile dexbr0 bridge. Keep helper inputs bounded, keep secrets out of command arguments and test enable, cap changes and disable without disconnecting the uplink. Keep the installer and linux/repeater.py together.

## v1.19.2 (for future sessions)

Keep Fedora virtual AP setup opt-in and privileged only during installation. Never replace the active Wi-Fi station. Match its frequency when the AP shares its radio, preserve automatic channel selection on separate adapters, and test both cases. Keep NetworkManager profiles user-scoped.

## v1.19.1 (for future sessions)

Plugins use the same sign-in and origin checks as the rest of DEX Labs. Keep remote management working for signed-in devices over private HTTPS. Test listing, saving, enabling and disabling without a setup identity. Keep plugin code installation on the host.

## v1.19.0 (for future sessions)

Keep plugin management authenticated. Discover trusted Node programs under data/private/extensions and preserve private settings across updates. Start only after listen succeeds. Keep the Linux repeater on a free interface with a volatile D-Bus-bound profile. Test with simulated adapters and avoid changing a developer’s live network. Include docs/plugins.md in both archives.

## v1.18.0 (for future sessions)

Reborn stores validated visual preferences locally in dex.appearance.v1. Keep appearance.js in the head for initial paint and reapply when DexTheme changes mode. Preserve the shared server schedule, independent Stats colors and offline fonts. Preview changes in both modes and check narrow screens.

## v1.17.0 (for future sessions)

Keep startup free of release and event popups and network discovery. Preserve saved sites, the private proxy and the Windows tray updater. Test navigation with delayed responses. Keep AirDrop quota checks inside queued writes and keep updates blocked during pending print work. Use the virtual spooler in tests.

## v1.16.0 (for future sessions)

Use the shared folder cards in Lesson Tracker and the three timer pickers. Keep selection separate by subject store. Validate optional folderId inside the subject creation transaction. Keep All subjects available when folders exist, preserve drag and touch moves, and leave Stats flat.

## v1.15.1 (for future sessions)

Keep the shared login form to one current-password input. Create the confirmation field only during setup so label styles cannot expose it to returning users.

## v1.15.0 (for future sessions)

Keep Lesson Tracker folders in its lesson database and the Study, Rec and Paper folders together in the study store. Membership uses folderId on existing subjects. Preserve subject IDs and session history, keep Stats flat and never ship personal data repairs.

## v1.14.3 (for future sessions)

Follow AGENTS.md for every change. Complete the pull request and verify the merge on main before publishing the release. A feature branch push alone leaves main behind.

## v1.14.2 (for future sessions)

Light Novel uses consecutive pairs by default. Apply odd and even selection to composed A4 sides only. Offer Cut & stack separately. Preserve calibration, the reload pause and file deletion after the final pass.

## v1.14.1 (for future sessions)

Light Novel means folded and stapled. Preserve landscape A4 booklet order, short-edge duplex, the centered spine and the calibration pause. Older test sheets use the printed TOP reference. Never submit physical tests without approval.

## v1.14.0 (for future sessions)

Printer uses a sandboxed Linux worker and the local USB G2010 CUPS queue. Keep the spooler separate from conversion. Never retry uncertain submissions automatically. Preserve data/private and the external worker dependencies. Do not run live print tests without user approval.

## v1.13.0 (for future sessions)

AirDrop uses Web Share with a second tap after authenticated file preparation to retain iOS user activation. Preserve download and copy fallbacks. Keep the server network unchanged. No native receiver is installed.

## v1.12.1 (for future sessions)

Playlist ZIP transfers use authenticated job manifests. Keep them streaming and exclude partial files and metadata. Block retry and deletion during transfers.

## v1.12.0 (for future sessions)

The new downloads module uses /api/downloads, lib/download-options.js and a private downloads-youtube/dex-queue directory. Keep the legacy lesson import helper and old downloaded files separate. Do not include local media or tools in release archives. Test the real yt-dlp and FFmpeg installation separately from the offline queue tests.

## v1.11.1 (for future sessions)

Keep Server in one Standby grid cell. Test narrow cards with missing sensors and long app names.

## v1.11.0 (for future sessions)

Load todos.js before calendar.js for the shared DexPlanner editor and refresh logic. Keep Calendar on the existing /api/todos and /api/events stores. Legacy items lack optional planning fields. Preserve doneAt for Study history when editing a completed task. Clock events use local dates with optional same-day times.

## v1.10.0 (for future sessions)

Standby uses lib/host-stats.js for shared demand-driven samples. Report app CPU as a percentage of all logical processors. Keep command lines and process IDs out of the API. Missing sensors should stay unavailable.

## v1.9.2 (for future sessions)

Backups are local only. Do not load legacy cloud credentials or upload recovery files. Keep local scheduling, retention and restore checks.

## v1.9.1 (for future sessions)

Password setup, login and password changes accept six or more characters within the JSON request limit. Keep the forms and server validation aligned.

## v1.9.0 (for future sessions)

Keep data/private outside every release and recovery file. It contains the local password verifier, session hashes, optional trusted host and Drive connection. Both servers enforce access. The directory forwards /app and protected app requests to loopback. Update both processes together. Test first setup, session revocation, snapshot verification and recovery into a fresh folder before publishing. Keep legacy backup.json untouched.

## v1.8.0 (for future sessions)

Run node scripts/package-release.js from a committed tree. CI unpacks the ZIP on Windows and the tarball on Linux. Keep a single ZIP with package.json at its root for the tray updater.
Study session controls send sessionId. The minutes object applies only at start. Save as default explicitly updates shared settings. Paused countdowns persist remainingMs and a null expiresAt. Resume or remove paused timers before downgrading to older versions.

## v1.7.1 (for future sessions)

Site settings lives at /#/settings. Keep first-run AirDrop setup and section-specific retries. Update the browser asset versions in public/index.html and the shell cache in public/sw.js with release versions.

## v1.7.0 (for future sessions)

The root is shared between Linux and Windows. The current registry contains six tools. Preserve YouTube lesson import and dated tasks. CCTV, downloading videos, Daily Schedule and the former backup service have been retired. Preserve old records privately. Pre-update snapshots remain separate from the planned replacement backup service. Treat the older sections below as historical notes. Run the cross-platform suite and verify both release packages before publishing a milestone.

## v1.6.4 (for future sessions)

This version includes:
- CCTV stream keep-alive ping every 3s while tab visible to prevent stream timeout
- Study timer chip for Rec/Paper showing active timer status on every subsystem
- Camera reorder button in CCTV section with server-side saving

Rules for future work:
- Never rename an existing subsystem id once shipped - it's stored in user configs
- Each subsystem must have its own store, routes, and frontend module
- Keep the independent subsystem pattern - no cross-references between subsystems
- All data lives in data/ folder and is never touched by updates

## What this project is

A personal, self-hosted website that runs on the user's own Windows PC
and is reachable by any phone/PC on the same home WiFi (no internet
exposure, no cloud, no accounts). Built with plain Node.js + Express on
the backend and plain HTML/CSS/JS on the frontend (no build step, no
framework, no bundler - everything is directly editable and directly
served).

The site is called **DEX Labs**. It is explicitly meant to grow into the
user's general personal website over time. As of v1.3.0 it has seven
independent **subsystems** (see "v1.3.0" near the end of this file for
the newest one and how it was integrated):

1. **Lesson Tracker** — the original feature. Lets the user (a student)
   organize YouTube lesson videos and playlists by subject and category
   (categories used to be hardcoded "Grade 10"/"Grade 11", now
   renameable/addable/deletable), track which videos they've already
   watched (click a thumbnail to blur it out), view a lesson's full
   title + description on demand, and upload/download "tute" files (any
   file type, up to 5GB each) per subject.
2. **AirDrop** — a LAN file-share tool. Drop a file in from any device on
   the WiFi, grab it from any other device, files self-delete after 1
   hour. Capped at a 30GB *combined session total* (not per-file).
3. **Daily Schedule** — a static 3-day × 3-subject planner grid. Fill in
   what to study each day, save it, stays exactly as saved until
   deliberately edited again. Deliberately does NOT reference Lesson
   Tracker's subject list - just free-text strings the user types in
   (explicit user requirement: "don't integrate this to the other
   subsystems, this is its own system").
4. **Clock** (id `timers` in the registry - never renamed, only the
   label - was called "Timers" through v1.1.0) — 3 menus in one
   subsystem: **Timer**, **Alarm**, **Stopwatch** (Stopwatch added in
   v1.1.1). Timer/Alarm: up to 10 at once, shown as circular countdowns,
   **server-authoritative** (state lives in `data/timers.json`, tracked
   by a 1-second server-side tick loop in `lib/timers-store.js`), not
   just a browser `setTimeout` - this is deliberate: when one expires,
   the SERVER MACHINE itself beeps loudly through its own speakers (as
   of v1.1.1, a synthesized WAV played via `System.Media.SoundPlayer` so
   it reaches Bluetooth output too - see CHANGES.md's v1.1.1 section for
   why the earlier `[console]::beep` approach was replaced), re-beeping
   every 4s until dismissed, regardless of whether any browser has the
   page open. Stopwatch: up to 10 independently named stopwatches,
   start/pause/resume/lap/reset, own store (`lib/stopwatch-store.js`,
   `data/stopwatch.json`) - server-backed for correctness across
   reloads/restarts but needs no tick loop or beep (pure elapsed-time
   math off stored timestamps, no alerting). v1.3.0 added a fourth menu,
   **Events** - name + target-date countdowns, own store
   (`lib/events-store.js`, `data/events.json`) and router
   (`routes/events.js`), also feeding Standby Mode's events section and
   a load-once-per-day-per-device banner - see "v1.3.0" near the end of
   this file. This is the other piece (besides the tray app) that could
   not be tested end-to-end in this environment - no Windows/speakers
   available. The tick loop, expiry transition, dismiss/cancel flow, and
   (v1.1.1) the full stopwatch CRUD/pause-math ARE thoroughly tested (via
   real HTTP requests / direct store calls against the running server);
   only the actual audible beep on real hardware (including the new
   Bluetooth fix) is unverified.
5. **YouTube Downloader** (v1.1.0) - drives `yt-dlp` as a child process
   to download videos/playlists to `downloads-youtube/`.
6. **Study** (v1.1.5) - subjects the user is studying, a focus-session
   timer (Stopwatch or Pomodoro, server-authoritative like Clock's
   Stopwatch), per-subject hours stats (pie + bar charts), a
   Studied/Slept/Did-nothing day count, and a GitHub-style year
   heatmap. v1.2.1 added a **Rec** tab alongside it - a plain manual
   timer for time spent watching recorded lectures/videos, tracked as
   genuinely separate data from Study sessions but sharing the same
   subjects list; Stats now shows Study + Rec combined per subject. See
   "v1.2.1" near the end of this file for full detail.
7. **Standby Mode** (id `sbm`, v1.3.0) - a dashboard-style tab: a big
   animated clock, a live mirror of whatever Study/Rec session is
   currently running (reads/controls the *same* session via Study's own
   endpoints, not a second timer), the Events list, host RAM/CPU stats,
   an hourly rotating science fact, and (dark mode + "ultra graphics"
   both on) a 30-legged follow-mouse creature. Registered as an ordinary
   subsystem tab using the generic `window.DexSubsystems` fallback in
   `app.js` - no special-casing needed. See "v1.3.0" near the end of
   this file for full detail.

Also as of v1.3.0, the whole site supports **global dark/light mode**
(a header toggle, fixed-hours auto-switching, 24h manual-override hold)
- see "v1.3.0" for how the shared CSS design tokens make this a
site-wide, not per-subsystem, feature.

All subsystems share one Express server/port (3002) and one top nav bar,
but are otherwise fully separate in code: separate route files, separate
JSON "databases", separate frontend JS modules. This separation was an
explicit, repeated user requirement ("don't mix up the two projects") -
preserve it when adding subsystem #3, #4, etc.

## Who the user is / how they operate (important context)

- Non-developer, runs this on a home Windows PC (older hardware - i5 4th
  gen / 8GB RAM was mentioned as a target), for personal/student use.
- Interacts via `.bat` files (install.bat, start.bat, stop.bat, etc.) -
  not comfortable with a terminal beyond double-clicking things or
  pasting one command at a time.
- Located in Sri Lanka - relevant because some YouTube scraping issues
  are related to non-US IPs getting served different page variants
  (cookie-consent redirects, etc.) - always send a CONSENT cookie and
  gl=US/hl=en params on YouTube requests to sidestep this.
- Gets frustrated fast when things don't work and says so bluntly/
  profanely. This is not a signal to be defensive - stay calm, factual,
  and keep fixing. It IS a signal to actually test things thoroughly
  before shipping rather than guessing, and to be upfront when something
  genuinely couldn't be tested (see the PowerShell caveat below).
- Wants a **fresh full zip of the whole project every time**, not a diff
  or patch instructions. Always deliver `/mnt/user-data/outputs/*.zip`
  containing the complete, ready-to-run project.

## Critical technical lessons learned (do not repeat these mistakes)

1. **`express.static` was originally set to `maxAge: '1h'`.** This caused
   the user's browser to silently keep serving a stale cached copy of the
   entire site for up to an hour after every fix, making it look like
   nothing was ever fixed. This is now `maxAge: 0` in `server.js`. If you
   ever see caching-related "nothing I do matters" confusion again, check
   this first.
2. **A single `require()` at the top of a file can crash the ENTIRE
   server**, not just the feature that needed it. This happened when
   `@distube/ytpl` failed to install and was required at the top of
   `lib/youtube.js` - it took down plain video-adding too, and the whole
   site with it. Fix pattern used: lazy-`require()` inside the function
   that needs it, wrapped in try/catch, AND wrap each route module's
   require+mount in `server.js` in its own try/catch so one broken
   feature can't take down the others or static file serving.
3. **YouTube's playlist page HTML structure changes over time** and
   third-party scraper libraries (`@distube/ytpl`) lag behind. The
   current approach (see `lib/youtube.js`) tries THREE independent
   strategies in order and logs exactly what each one did:
   - `@distube/ytpl` library
   - Direct fetch + hand-rolled parsing of `ytInitialData` JSON embedded
     in the page - handles both the legacy `playlistVideoRenderer` shape
     AND YouTube's newer generic `lockupViewModel` shape (found via a
     real diagnostic session with the user - see `inspect-playlist.js`).
     Also follows pagination ("continuation tokens") to get videos beyond
     the first ~100 that the initial page HTML includes.
   - YouTube's public RSS feed (`/feeds/videos.xml?playlist_id=...`) -
     stable/official but capped at ~15 most recent videos, used only as
     a last resort, and the result is marked `partial: true` so the UI
     can tell the user.
   When YouTube changes things again (it will), the diagnostic scripts
   `test-playlist.js` and `inspect-playlist.js` (both at the project
   root, runnable directly with `node <script> "<playlist-url>"`) are the
   way to get real data from the user's machine rather than guessing.
   `inspect-playlist.js` specifically scans the ENTIRE page JSON for any
   key name that looks video/playlist/item-related (not a fixed
   guess-list), which is what found `lockupViewModel` last time.
4. **Real YouTube video IDs are always exactly 11 characters** (regex
   `^[\w-]{11}$`). Test fixtures with fake shorter/longer IDs will
   silently fail validation - this bit us once during testing (not a
   real bug, but easy to reproduce accidentally).
5. **`fs.unlink` (async, fire-and-forget) is unreliable for
   cleanup-then-verify logic** - there's a race where a check right after
   calling it can see the file as still present. Both AirDrop's TTL
   cleanup and tute deletion now use `fs.unlinkSync` deliberately.
6. Every backend change in this project has been tested via constructing
   realistic fixtures and either (a) monkey-patching `global.fetch` to
   return synthetic YouTube-shaped responses and running the real
   pipeline end-to-end, or (b) starting the real server as a subprocess
   and hitting it with real HTTP requests. This is the standard to keep
   meeting for anything touching `lib/youtube.js`, `routes/*.js`, or
   `lib/airdrop-store.js`. **Always restore the user's real `data/db.json`
   / `data/airdrop.json` after testing** - never ship test data.
7. **Never toggle visibility of a process's OWN console window for a
   "show me the logs" feature.** v0.1.1/v0.2.0/v0.2.1's tray app did
   exactly this (hide/show the tray's own console via `ShowWindow`) and
   it was the real cause of user-reported instability: closing that
   console via its native `[X]` button terminates the whole hosting
   process (the tray + server with it), not just "the console." Fixed in
   v0.2.2 by never showing the tray's own window at all - "Console"
   instead spawns a completely separate, disposable PowerShell process
   that tails `logs.txt`. Closing that window is inherently harmless
   because it's a different process. If a future session is tempted to
   "simplify" this back to a single-process show/hide toggle, don't -
   that's reintroducing the exact bug that was fixed.
8. **`Register-ObjectEvent`/`Register-EngineEvent` action blocks run in a
   detached scope** that can't reliably see the defining script's own
   variables/functions - unlike native .NET/WinForms event handlers
   (`Add_Click` etc.), which DO run as normal closures over their
   defining scope. Use `-MessageData` + `$Event.MessageData` to pass
   data into the former; don't rely on `$using:` (that's for
   `Invoke-Command`/`Start-Job`/`ForEach -Parallel`, not these) or on
   calling back into script-scope functions from inside them - write
   those handlers fully self-contained instead.
9. **cmd.exe does not support backslash-escaping of quotes** - that's a
   C/Unix convention. A multi-line, multi-argument `powershell -Command
   ^ "..." ^ "..."` block mixing this in is fragile and was a real,
   caught-before-shipping bug in an early v0.2.2 draft (fixed by moving
   that logic into a proper standalone `.ps1` file instead -
   `create-shortcuts.ps1`). Prefer a real `.ps1` file over inline
   batch-escaped PowerShell for anything beyond a single simple
   expression. (A single-line, single escaped-quote-pair pattern like
   `powershell -Command "Get-CimInstance ... -Filter \"Name='x'\" ..."`
   IS a known-working idiom that's been used successfully since v0.1.1 -
   the failure mode is specifically multi-line/multi-argument constructs,
   not escaped quotes in general.)
10. **`Start-Process -ArgumentList` mangles manually-embedded quotes when
    the underlying path contains a space** - shipped in v0.2.2, reported
    by the user with a real path (`C:\Users\...\DEX labs\logs.txt`,
    space before "labs"), reproduced the exact error, fixed in v0.2.2's
    follow-up by switching to `-EncodedCommand` (base64-encode the whole
    script as UTF-16LE, pass that instead of a quoted `-Command` string).
    This sidesteps shell-quoting entirely rather than trying to get the
    quoting "more correct" - prefer this approach any time a spawned
    PowerShell process needs a script string built from variables that
    might contain spaces/quotes.
11a. **PowerShell 5.1's default `SecurityProtocol` can be TLS 1.0**,
    which GitHub's API/CDN reject outright - any `Invoke-RestMethod`/
    `Invoke-WebRequest` call to `api.github.com` or
    `github.com`/`objects.githubusercontent.com` (release asset
    downloads) needs
    `[Net.ServicePointManager]::SecurityProtocol = ... -bor [Net.SecurityProtocolType]::Tls12`
    set first (done once, near the top of `tray.ps1`, before the
    auto-update handlers). Without it the failure looks exactly like "no
    internet," which wastes time misdiagnosing.
11. **The Update path and the fresh-install path must both produce the
    same result.** v0.2.2 initially only created the tray icon +
    Desktop/Start Menu shortcuts in `install.bat` - anyone who updated via
    the tray's Update menu (the expected normal path going forward) never
    got them, since `apply-update.ps1` didn't call that logic. Fixed by
    moving icon/shortcut generation into `apply-update.ps1` itself (the
    shared update logic), so it runs after every update regardless of
    which entry point triggered it. General principle: anything
    `install.bat` sets up that isn't pure one-time-only (firewall rule,
    icon, shortcuts) should also be refreshed by the update path, not
    just the initial install path.

## Versioning

Reached **v1.0.0** (dropped the "Pre Release" label from all display
strings - `server.js`'s boot log, `public/js/app.js`'s footer, and
`tray.ps1`'s `$DisplayLabel`). If continuing version bumps upward from
here, use plain semver (`1.1.0`, `1.2.0`, etc.) without the "Pre Release"
qualifier, since that phase is over per the user's explicit request to
move to a real 1.0.0 release for GitHub.

## The one area that could NOT be tested this way

The system tray app (`tray.ps1`), the shared update script
(`apply-update.ps1`), and `update.bat` are Windows-only (PowerShell +
.NET WinForms/Drawing, no npm dependencies by design - see "why no native
npm tray package" below). **The sandbox this was built in has no Windows
and no PowerShell**, so none of this could be executed or verified the
way everything else in this project has been. It was written carefully
against well-documented PowerShell/.NET patterns, with particular care
around a real gotcha: `Register-ObjectEvent`/`Register-EngineEvent`
action blocks run in a detached scope that can't reliably see the
script's own variables/functions (unlike native WinForms `Add_Click`
handlers, which DO run as normal closures) - this is handled via
`-MessageData`/`$Event.MessageData` for the process-output capture, and
by making the exit-safety-net handler fully self-contained rather than
calling back into script functions.

**If you're picking this project back up and the user reports tray/
update issues**, that's the most likely place bugs remain. `debug.bat`
(runs `node server.js` directly and visibly, no tray at all) is the
documented fallback and still works independently of any tray issues -
point the user there first if the tray itself won't start, then debug
the PowerShell from their actual error output (which will be new,
real information, the same way `test-playlist.js`/`inspect-playlist.js`
output was for the YouTube parsing work).

### Why no native npm tray package

Explicitly avoided adding an npm package like `node-tray`/`systray` with
native/compiled bindings, on purpose - this project has a running theme
of avoiding anything that could fail to install on the user's older
Windows machine (see the `@distube/ytpl` saga above; also `db.js` was
originally written to avoid native modules for the same reason). A
PowerShell + built-in .NET WinForms/System.Drawing script needs nothing
beyond what's already on any Windows install, including generating the
tray icon itself at runtime (drawn via `System.Drawing`, cached to
`tray-icon.ico`) rather than shipping a binary icon asset.

## Versioning scheme

Now at **`"1.0.0"`** in `package.json`, displayed plainly as
**"DEX Labs vX.Y.Z"** everywhere (no qualifier prefix). History: started
as plain semver 1.0.0→1.5.0, then the user asked for a "Pre Release
0.x.x" scheme for the tray-app development phase (0.1.1→0.2.2), then
asked to move to a real 1.0.0 for a GitHub release once the tray
stabilized - see the newer "## Versioning" section elsewhere in this
file for the current, authoritative state. Version is read from
`package.json` at runtime in `server.js` (`VERSION` const) and exposed
via `GET /api/server-info`, shown in the page footer, and used by the
update system's newer-version check (simple dot-split numeric
comparison, see `Test-VersionNewer` in `tray.ps1`).

## The update system, end to end

- **`apply-update.ps1` is the single mechanical core** (backup → extract-
  except-data-folders → npm install → refresh icon/shortcuts), with ZERO
  knowledge of where the zip came from or whether it's newer - that
  decision-making lives entirely in the caller. This separation is exactly
  why adding auto-update didn't need to touch this file at all - only new
  callers were added.
- **Three callers feed it now**, all in `tray.ps1`:
  - **Background timer** (`Invoke-BackgroundUpdateCheck`, added v1.0.4) -
    a `System.Windows.Forms.Timer` (`$updateTimer`, `$UpdateCheckIntervalMs`
    = 5 minutes) ticks this function. It checks GitHub via
    `Get-DexLatestReleaseInfo`, and if a strictly-newer version exists AND
    `Test-DexSystemIdle` says nothing is running, downloads and installs
    it via `Install-DexUpdateFromDownloadedZip -RelaunchTray` with **zero
    confirmation dialogs** (nobody may be at the PC) - only a balloon tip
    before installing and (on failure only) one after. If busy, it logs
    once per newly-seen version and retries next tick rather than nagging
    every 5 minutes. Toggle: `$script:AutoUpdateEnabled`, backed by
    `data\config.json`'s new `autoUpdate` boolean (`Get-DexConfig`/
    `Set-DexConfigAutoUpdate`), default `$true`, exposed as a checkable
    `$menuUpdateToggle` item in the Update submenu.
  - **Check for Updates (Auto)** (`$menuUpdateAuto`'s click handler) -
    same `Get-DexLatestReleaseInfo`/`Install-DexUpdateFromDownloadedZip`
    helpers as the background timer, but interactive: shows the version
    comparison and a Yes/No confirm before downloading, and does NOT pass
    `-RelaunchTray` (cycles the Node child process in place, same as
    always - a person is right there watching it, no need for the full
    tray relaunch).
  - **Select Update File (Manual)** (`$menuUpdateManual`'s click
    handler) - the original v1.0.2 behavior, untouched: an
    `OpenFileDialog`, then straight to `apply-update.ps1` with an
    in-place server restart.
  - `update.bat` (command-line path) is unchanged/manual-only - never was
    part of any auto-update ask.
- **"Only auto-update when no timer or any subsystem is running"**
  (`Test-DexSystemIdle`, v1.0.4) checks two things: (a) `data\timers.json`
  read directly (local file, no round-trip) for any timer with status
  `running`/`ringing`; (b) `GET http://localhost:<port>/api/busy` on the
  live server, which reports in-flight AirDrop/Lesson-Tracker tute
  uploads (tracked by a small `activeUploads` counter middleware added to
  `server.js`, incremented/decremented around any POST request whose path
  matches `/upload` or `/tutes`) plus `timersStore.countActive()` (a
  function that already existed for the 10-active-timer cap, reused
  rather than duplicated). If the server can't be reached at all, that's
  treated as NOT idle - safer to skip a cycle than update under something
  unverifiable. This is a deliberately narrow definition of "subsystem
  running" - it does not attempt to detect "someone has a browser tab
  open" or "someone is mid-edit on the Daily Schedule form," since there's
  no session-tracking in this app to know that. If the user wants a
  broader definition later, that would need real session/activity
  tracking added first - flag this clearly rather than silently expanding
  scope.
- **The "restart the whole system" full relaunch** (`Restart-DexTrayProcess`,
  v1.0.4) is distinct from the everyday `Stop-DexServer`/`Start-DexServer`
  pair (which only cycles the Node child process, still inside the same
  tray.ps1 host process). This one actually closes the current tray.ps1
  process and launches a brand new one via `wscript.exe run-hidden.vbs`
  (the same mechanism the Desktop/Start Menu shortcuts use), then calls
  `[System.Windows.Forms.Application]::Exit()` on itself. Only the
  background timer path uses this (`-RelaunchTray` switch on
  `Install-DexUpdateFromDownloadedZip`); the manual Auto-check keeps the
  lighter in-place restart since a person is present to notice if
  something looked off.
- **Update zips must have `package.json` at the zip ROOT** (not nested
  inside a subfolder) - all three tray callers and `update.bat` read
  `package.json` directly from the zip root to check the version before
  doing anything. When producing a new release zip, zip the *contents* of
  the project folder, not the folder itself. For the auto paths
  specifically: **the GitHub Release's tag should be the version number**
  (`v1.0.4` or `1.0.4`, either accepted - leading `v` stripped before
  comparing), and the release needs a `.zip` file attached as a release
  asset (not a source-code auto-tarball - only assets named `*.zip` are
  considered).
- **Data is always backed up before anything else happens**, to
  `backups/backup-<timestamp>/`, containing copies of `data/`, `uploads/`,
  and `uploads-airdrop/`. This happens unconditionally as the very first
  step of `apply-update.ps1`, before any existing files are touched -
  the user was explicit that the database must never be at risk. True for
  all three update paths, since they all end up at the same
  `apply-update.ps1`.
- The update is refused (with a clear message, nothing changed) if the
  new version isn't strictly greater than the currently installed one -
  same `Test-VersionNewer` function backs every path.
- **Not tested end-to-end for the Windows-only parts** for the same
  reason as the rest of `tray.ps1`/`apply-update.ps1` (see "the one area
  that could NOT be tested" below) - no Windows/PowerShell in this
  sandbox, so `Invoke-RestMethod`/`Invoke-WebRequest` against the real
  GitHub API, the WinForms `Timer`, `ShowBalloonTip`, and the
  wscript/run-hidden.vbs relaunch have not been exercised live. **What
  WAS tested for real** (v1.0.4): the new `GET /api/busy` endpoint and
  its `activeUploads` tracking middleware in `server.js` - verified with
  the real server as a subprocess, hit with real HTTP requests: confirmed
  `busy: false` while idle, `busy: true` with the correct reason string
  while a timer was running (via real `POST /api/timers`), `busy: true`
  with `"1 file upload in progress"` while a 50MB AirDrop upload was
  literally mid-transfer (checked via a concurrent poll during the
  upload), and back to `busy: false` immediately after. If the user
  reports a background-update problem, get their exact `logs.txt`
  lines/balloon text first rather than guessing, same methodology as
  everything else Windows-only in this project.

## Known limitations / things not yet done

- Auto-update from GitHub: **built in v1.0.3, extended to a background
  5-minute checker in v1.0.4** - see the updated "update system" section
  above. `update.bat` (command line) is still manual-only by design (no
  interactive submenu there).
- The "no subsystem running" idle check (v1.0.4, extended over time -
  YouTube downloads in the v1.1.0 merge, Study sessions in v1.2.0) now
  covers in-flight uploads, active timers, active YouTube downloads,
  and an active Study session. It still does NOT know whether someone
  has a browser tab open on the site, or is mid-edit on the Daily
  Schedule grid, since there's no session/activity tracking in this
  app. If the user wants that broadened, it needs real session tracking
  added first, not just a wider guess.
- AirDrop's 30GB cap check happens *after* multer has already streamed
  an oversized upload fully to disk (then deletes it) - wastes I/O on a
  rejected oversized upload but keeps the accounting simple/correct.
  Fine at this scale; would need a pre-flight `Content-Length` check to
  do better, not worth the complexity yet.
- Continuation pagination for large playlists is capped at 30 pages
  (~3000 videos) as a sanity limit - essentially never hit in practice.
- No automated test suite / CI - all testing so far has been manual,
  ad-hoc, but thorough (see "critical lessons" above for the methodology
  used). If this project grows much further, consider setting up a real
  test file structure.
- v1.3.0's Windows auto-start work (`DEXLABS.bat`,
  `register-admin-autostart.ps1`, the new tray menu item) is entirely
  untested by Claude - no Windows/UAC/Scheduled Task environment
  available in this sandbox. The user needs to test it by hand; see
  `register-admin-autostart.ps1`'s header comment for exactly what to
  check.
- v1.3.0's follow-mouse creature is built (as a reusable
  `makeCreature()` factory in `sbm.js`) but only actually wired up in
  Standby Mode - extending it to other subsystems' content areas (each
  needing its own defined "box" the creature can't escape) is real,
  separate follow-up work, not something to assume was already done.
- v1.3.0's science facts (`lib/facts-seed.json`) are a fixed seed list;
  the ~70-day top-up trigger currently just resets every fact's "used"
  flag rather than pulling in genuinely new facts (there's nowhere for
  it to pull them from yet) - a future session wanting real fact
  rotation over time needs to actually grow `facts-seed.json` or wire
  up a real source.

## File layout

```
server.js                  entrypoint - mounts routes, starts listening,
                            wraps each route module's require+mount in
                            try/catch so one broken feature can't kill
                            the others; also tracks in-flight uploads and
                            exposes GET /api/busy (v1.0.4, used by the
                            tray's background auto-update idle check)
db.js                      tiny JSON-file DB helper for Lesson Tracker
                            (read/update/genId/slugify) - data/db.json
lib/youtube.js              all YouTube reading logic (video meta via
                            oEmbed, playlist via 3-strategy fallback,
                            on-demand video details/description)
lib/airdrop-store.js         AirDrop's own tiny JSON-file DB (separate
                            from db.js on purpose) - data/airdrop.json,
                            1hr TTL cleanup, 30GB session cap tracking
lib/schedule-store.js         Daily Schedule's own tiny JSON-file DB -
                            data/schedule.json, no dates/rotation logic
lib/timers-store.js            Clock's Timer/Alarm DB - data/timers.json,
                            the 1-second server-side tick loop that flips
                            expired timers to "ringing" and triggers the
                            server-side beep (v1.1.1: a synthesized WAV
                            played via System.Media.SoundPlayer, spawned
                            as a PowerShell child process - reaches
                            Bluetooth output, unlike the old
                            [console]::beep)
lib/stopwatch-store.js          Clock's Stopwatch DB (v1.1.1) -
                            data/stopwatch.json, no tick loop needed
                            (elapsed = stored timestamps + wall clock)
lib/study-store.js               Study's DB (v1.1.5) - data/study.json:
                            subjects, saved sessions, the one active
                            session (Stopwatch/Pomodoro, same no-tick-
                            loop timestamp-math design as Stopwatch),
                            Pomodoro settings (saved forever, frozen
                            into each session at start time), manual
                            day-logs, and stats/heatmap aggregation
                            (v1.2.0: subjects can carry a manual
                            `color`, getStats() also returns `monthly`;
                            v1.2.1: + recSessions/activeRecSession,
                            genuinely separate fields from
                            sessions/activeSession - see the v1.2.1
                            section above - getStats() now returns
                            studyMs/recMs per subject alongside a
                            combined totalMs)
lib/backup-store.js               Backup (v1.2.0) - data/backup.json:
                            disk backup (mandatory folder path outside
                            AppRoot) + Google Drive OAuth backup
                            (optional, drive.file scope only). Not a
                            subsystem - no registry entry, configured
                            from the Settings page. backup.json itself
                            is deliberately excluded from what either
                            target backs up (see backableDataFiles())
routes/lessons.js            subjects, categories (rename/add/delete),
                            lessons (add/watched-toggle/delete/details),
                            tutes (upload/download/delete)
routes/airdrop.js             upload/list/download/delete, enforces the
                            30GB session cap
routes/schedule.js             GET/PUT the 3x3 schedule grid
routes/timers.js                 Clock's router (still one router/one
                            mount, /api/timers): list/create/dismiss/
                            delete for Timer+Alarm (enforces the
                            10-active cap) PLUS (v1.1.1) Stopwatch's
                            /stopwatches sub-routes, same file/same mount
routes/study.js                   Study's router (v1.1.5, /api/study) -
                            subjects, active-session control (start/
                            pause/resume/cancel/finish), settings,
                            day-logs, stats (v1.2.0: + subject color;
                            v1.2.1: + /rec/active/... routes, same
                            shape, for the new Rec timer)
routes/backup.js                   Backup's router (v1.2.0, /api/backup) -
                            disk path/browse/run-now, Drive credentials/
                            auth-url/oauth-callback/run-now/disconnect,
                            combined run-now (used by tray.ps1 pre-update)
public/index.html              page shell, top nav (DEX Labs brand +
                            subsystem switcher + LAN address button)
public/js/app.js                Lesson Tracker frontend (router, all
                            views, modal helper, toast helper)
public/js/airdrop.js             AirDrop frontend (fully separate module,
                            only shares the page shell/toast element)
public/js/schedule.js             Daily Schedule frontend (same isolation
                            pattern as airdrop.js)
public/js/timers.js                Clock frontend - Timer/Alarm/
                            Stopwatch tab shell + all 3 menus, polls the
                            server every 1s, renders circular SVG rings
                            (countdown for Timer/Alarm, a continuously
                            CSS-spinning arc for Stopwatch), plays a
                            bonus browser-side beep (Web Audio) on top of
                            the real server-side one for Timer/Alarm
public/js/study.js                  Study frontend (v1.1.5) - Study/
                            Stats/Calendar tab shell, self-contained
                            same as every other subsystem module, own
                            SVG ring/pie/heatmap building, polls the
                            active session every 1s, browser-side
                            Web Audio beep on Pomodoro phase change
                            (v1.2.0: per-subject color picker, monthly
                            bar chart, quick-log banner removed;
                            v1.2.1: + Rec tab reusing the same shared
                            components under a `.study-rec-scope`
                            color override, Stats' per-subject bar
                            split into Study/Rec segments)
public/js/settings.js               Settings page (v1.0.5) - AirDrop
                            config + forced-first-run gate
                            (`isSetupComplete()`, called generically by
                            app.js's route()) + Subsystems show/hide.
                            Not in the subsystems registry - reached via
                            the nav's gear icon / #/settings directly.
                            (v1.2.0: + Backup panel - disk path/browse/
                            run-now, Google Drive credentials/connect/
                            disconnect; isSetupComplete() now also
                            requires a disk backup path)
public/css/style.css              Lesson Tracker + shared/global styles
public/css/airdrop.css             AirDrop-specific styles (own accent
                            color, prefixed .airdrop- classes)
public/css/schedule.css              Daily Schedule styles (own amber
                            accent, prefixed .schedule- classes)
public/css/timers.css                 Clock styles (own teal accent,
                            circular ring SVG styling shared by Timer/
                            Alarm/Stopwatch, plus the .clock-tabs menu)
public/css/study.css                   Study styles (v1.1.5, own indigo
                            accent, prefixed .study- classes, heatmap
                            grid styling - v1.2.0: fixed month-label
                            grid pitch, + color swatch/monthly bar
                            chart styles; v1.2.1: + --rec-accent vars
                            and a `.study-rec-scope` override so the
                            Rec tab reuses every shared .study-*
                            component class in its own color, + the
                            two-segment Study/Rec bar styles)
public/css/settings.css              Settings page styles (v1.0.5)
tray.ps1                     system tray app (Console/Update [Auto+
                            Manual+background-timer toggle submenu]/
                            Settings/Exit)
apply-update.ps1              shared update logic (backup/extract/install)
update.bat                    command-line update entry point
clear-port.bat                  shared helper: frees port 3002 and kills
                            duplicate tray instances - called by every
                            launch path (install/start/debug/update/tray)
install.bat / start.bat /      setup and lifecycle scripts
  stop.bat / uninstall.bat /
  debug.bat / run-hidden.vbs
test-playlist.js              standalone playlist-read diagnostic
inspect-playlist.js            standalone YouTube-page-structure diagnostic
data/db.json                  Lesson Tracker's actual data - PRESERVE
data/airdrop.json               AirDrop's data (ephemeral, safe to reset)
uploads/                      tute files, organized by subject folder
uploads-airdrop/                AirDrop's files (ephemeral, 1hr TTL)
backups/                      auto-created by the update system
landing-page/                  the Landing Page - own Node process, own
                            port (80), own data (landing-page/data,
                            specially preserved across updates - see
                            apply-update.ps1), but its lifecycle
                            (install/start/stop/watch) is now managed by
                            tray.ps1/install.bat/apply-update.ps1 as of
                            v1.1.4 - see CHANGES.md's v1.1.3 AND v1.1.4
                            sections, and landing-page/README.md
```

## How to keep working on this

- Read this whole file first.
- Check `data/db.json` to see the user's real current subjects/lessons -
  don't overwrite it with test data; always restore it after testing.
- For anything touching YouTube parsing: test with synthetic
  `global.fetch` mocks matching real observed structures (see lessons
  learned #3/#6 above) before shipping - don't guess blind.
- For anything Windows/PowerShell-only: be explicit with the user that
  it's untested by you directly (no Windows/PowerShell available), ask
  for their exact output/error if something goes wrong, and fix from
  real data the same way the playlist parser was fixed.
- Always deliver a complete fresh zip via `present_files`, with
  `package.json`'s version bumped and the zip contents at zip-root (no
  wrapping folder) if the update system needs to consume it.
- **Explicit standing user instruction: only ship updates.** When
  fixing a bug or adding a feature, make the change, bump the version,
  add a section to this file and to `CHANGES.md`, and hand over the
  updated zip. Don't re-send unrelated files, don't rewrite working
  code "while you're in there," and don't restate the whole project
  back to the user - they already have it. If something is genuinely
  ambiguous, ask; otherwise just ship the diff.

## v1.6.3 (for future sessions)

Third round on CCTV navigation - the user still couldn't switch while
watching live, the running Study timer "disappeared" on CCTV, and the
DEX Labs brand click did nothing. Releasing v1.6.3 fixed all three;
details below, plus rules for the future.

- **Viewer physically below the top bar.** `.cctv-fs` was `inset: 0`
  with z-index fixes on top - every approach until now depended on
  stacking order (fragile across stale tabs/devices). Now the viewer is
  `top: var(--cctv-fs-top)` (left/right/bottom: 0), and cctv.js's
  `syncViewerTop()` measures `.topbar.offsetHeight` in openFullscreen
  (+ resize listener while open, removed in closeFullscreen). The
  brand/nav/hamburger are never covered - no z-index needed at all.
  The v1.6.1 z-index rules (`body.cctv-fs-open .topbar` /
  `body:has(.cctv-fs) .topbar`) remain as harmless safety nets.
- **Brand click:** `#brand-home` now calls route() directly when the
  hash is already `#/` (previously a silent no-op); otherwise sets
  `#/` as before. Always navigates home and closes the viewer via
  CCTV.cleanup().
- **Always-visible Study chip:** new `#study-chip` button in the
  topbar (index.html), styled in style.css (`.study-chip` + the
  mandatory `[hidden]` override since it's display:inline-flex). app.js
  polls GET /api/study/active every 5s (`refreshStudyChip`), keeps a
  per-second local tick (`updateStudyChip`) that derives live remaining/
  elapsed from the server's timestamps + a local `fetchedAt`, shows
  `📖 <subject> · mm:ss` (pomodoro counts the phase down, ☕ during rest,
  title shows cycle number; stopwatch counts up), hides on the Study tab
  and when nothing runs, and navigates to `#/study` on tap (which
  closes an open CCTV viewer through the normal route->cleanup path).
  Poll continues on every page - it's one tiny JSON GET every 5s.
  `studyChipView` shape comes from lib/study-store.js's
  `computeActiveView()`; if the session shape ever changes, update the
  chip's field reads.
- **Server-side:** no changes in v1.6.3 (all client + docs + version).

Future rules: any new full-screen-style surface must never cover the
top bar (follow the `--cctv-fs-top` pattern or keep chrome outside the
overlay); the Study chip must keep hiding on the study tab and only
ever read `/api/study/active` (never mutate); always tell the user to
hard-refresh once after an update if a UI fix "isn't working" - stale
tabs are usually the culprit, and the viewer redesign makes the worst
case harmless anyway.

## v1.6.2 (for future sessions)

Two user-requested items, both released by the standard process.

- **CCTV switching made bulletproof.** v1.6.1's topbar-above-viewer
  z-index fix only helped once a tab loaded the new CSS; a long-open
  tab kept the old styles and still felt blocked. v1.6.2 adds: (a) a
  "Switch" menu INSIDE the `.cctv-fs` top bar (`renderSwitchMenu()` in
  cctv.js - fetches /api/settings/subsystems, renders chips, navigates
  by hash; route() -> CCTV.cleanup() closes the viewer), and (b) a
  `body:has(.cctv-fs)` selector alongside `body.cctv-fs-open` in
  cctv.css so the top bar lifts even with stale JS. The document-level
  click listener for the menu is removed in closeFullscreen via
  `overlay._closeMenu`.
- **PWA installability.** New files: `public/manifest.json` (standalone,
  DL icons), `public/icons/icon-{192,512}.png` + `apple-touch-icon.png`
  (generated by committed `generate-pwa-icons.ps1` - System.Drawing,
  blue #2F6690 rounded square + white DL, same as tray icon),
  `public/sw.js` (network-first, NEVER intercepts `/api/*` - CCTV MJPEG
  streams must never go through a promise/cache), registration in
  index.html gated on `window.isSecureContext` (SWs only exist on
  localhost/HTTPS - LAN HTTP clients keep working with no worker).
  Edge/Brave offer "Install" on localhost; phones over LAN HTTP get no
  install prompt (not a secure context) - that's expected, not a bug.

Rules for future work: never add caching/interception for `/api/*` in
sw.js (CCTV streams are infinite responses - `cache.put` would leak);
if new full-screen-ish overlays appear, follow the cctv-fs pattern
(inset viewer + in-viewer escape menu + `:has()`-safe CSS); keep the
PWA icons regenerable by running `generate-pwa-icons.ps1`.

## v1.6.1 (for future sessions)

Final polish round for v1.6.0's CCTV, straight from user feedback, then
released by the standard process (zip now gitignored first - see below).

- **Full-screen viewer no longer blocks the nav.** `.cctv-fs` is a
  body-level black overlay at z-index 9999; the top bar used to sit
  under it (z-index 10), so switching subsystems mid-view was
  impossible. cctv.js now toggles `body.cctv-fs-open` in
  openFullscreen/closeFullscreen, and cctv.css lifts `.topbar` to
  z-index 10000 (and `.nav-backdrop` to 9998) while it's set.
  Navigating away closes the viewer via the existing
  `stopSubsystemPolling('cctv')` -> `CCTV.cleanup()` -> `closeFullscreen()`
  path - that part already existed and works.
- **Study + CCTV simultaneity.** Browsers cap connections per host
  (~6); MJPEG tiles/full-screen hold sockets open forever, so a second
  window/tab on the same site starved once the grid was streaming.
  cctv.js now listens for `visibilitychange`: tab hidden -> every
  `img` src is dropped (socket closes, ffmpeg dies server-side),
  tab visible -> srcs restored. The tile reconnect loop also skips
  while `document.hidden`. Nothing else needed fixing - Study sessions
  already tick server-side and re-sync on re-entry.
- **DL favicon.** `public/favicon.svg` (rounded blue #2F6690 square +
  white bold "DL", same look as `tray-icon.ico`) + `public/favicon.ico`
  (a straight copy of the tray icon), linked from `public/index.html`;
  both copied to `landing-page/public/` (relative links there - that
  page is served from its own folder, not the main `public/`).
- **GitSync guard.** A scheduled auto-sync (`GitSync.ps1`, runs on its
  own and commits+pushes on a timer) swept the 130MB release zip into
  git on the v1.6.0 round as "Auto Sync ..." - local-only at the time,
  removed with `git reset HEAD~1`, and `DEX-Labs-*.zip` is now in
  .gitignore so it can't recur. If an unexpected "Auto Sync" commit
  appears during a session, check it for large binaries before pushing.

Rules for future work: keep the "topbar floats over CCTV viewer" CSS +
`cctv-fs-open` body-class contract intact (any new full-screen-ish
overlay should follow the same pattern), and never build the release
zip before committing (and never let it get committed).

## v1.6.0 (for future sessions)

New subsystem added on 2026-08-20: **CCTV** (id `cctv`, hash `#/cctv`, label
"CCTV") - live camera feeds from a Hikvision DVR on the LAN, no login on the
DEX Labs side. Registered in `lib/subsystems-registry.js`, uses the generic
`window.DexSubsystems` fallback in `app.js` (no special-casing in app.js).
Files:
- `lib/cctv-store.js` - `data/cctv.json` (host/HTTP port/RTSP port/username/
  password + channel list) plus the Hikvision ISAPI helper: a small HTTP-digest
  auth client (no npm dep), device probe, channel enumeration, per-channel
  main/sub stream availability check, and the LAN discovery scan (probes the
  SDK port 8000 + web port 80 across the /24 subnet, verifies login, pulls the
  channel list; falls back to the documented default creds only during
  discovery, never behind a manual save).
- `routes/cctv.js` - `GET /api/cctv/status`, `POST /api/cctv/discover`,
  `POST /api/cctv/creds` (verify + save, blank password = keep saved),
  `POST /api/cctv/refresh`, `GET /api/cctv/snapshot/:channel` (one JPEG), and
  `GET /api/cctv/stream/:channel` - live MJPEG restreamed from RTSP by the
  bundled `tools-youtube/ffmpeg.exe`, split into multipart `--frame` chunks
  server-side so a plain `<img>` renders it in any browser. 24-way stream cap,
  ffmpeg killed on client disconnect/stall.
- `public/js/cctv.js` - self-registered module (looks/renders like every other
  subsystem): status chip, responsive tile grid (CSS auto-fill grid + media
  queries in `public/css/cctv.css` - portrait phone 1 col, landscape phone
  compact 2+, tablet 2-3, desktop up to 6), per-tile reconnect-on-error, and a
  full-screen HD viewer with an SD/HD toggle and snapshot download. Exposes
  `window.CCTV.setupFormHtml(status)/wireSetupPanel(status, container)` so the
  Settings page reuses the exact same connection form.
- `Settings > CCTV` - same connection form + "Find DVR automatically" button.

Rules for future sessions:
- The RTSP URL is ALWAYS rebuilt server-side from stored credentials - never
  trust a client-supplied URL/password. Streams/snapshots accept channel
  numbers only. The password never appears in any API response.
- Discovery intentionally falls back to the brief's known default credentials
  (`admin`/`Admin@123`, etc.) so a fresh install finds the DVR out of the box,
  but a manual credentials save tries ONLY the entered pair so a wrong
  password is reported honestly instead of being silently replaced.
- Grid tiles use the sub-stream (960x576 on this DVR) at ~8fps/480px; the
  full-screen viewer uses the main 1080p stream at up to 12fps - this keeps 8
  always-on tiles light without sacrificing full-screen quality.
- v1.6.0 was released by the standard process: version bump (both
  package.json files), CHANGES.md + PROJECT_BRIEFING.md sections, README
  corrected (subsystem list, Clock's 4 menus, ffmpeg tooling note),
  commit/tag/push, zip with the ffmpeg binaries added under
  `tools-youtube/` (they're gitignored - GitHub's 100MB-per-file limit),
  GitHub release. If a new release is ever needed for CCTV fixes, keep
  the zip including the ffmpeg binaries.

## v1.5.0 (for future sessions)

AirDrop clipboard feature: text pasted on a phone shows up on the PC
for 30 minutes, newest first, copyable from the machine, auto-copied
to the PC's own clipboard, plus an optional Apple-AirDrop-style page
toggled from Settings. Short version + rules for future work:

1. **Clips are their own tiny store, not part of airdrop-store.**
   `lib/clips-store.js` -> `data/clips.json` (items: `id`, `text`,
   `source`, `createdAt`, `expiresAt`; TTL_MS = 30 min). Same
   in-memory-cache + writeQueue pattern as every other store. Router
   lives in `routes/airdrop.js` (same file as files, same
   `/api/airdrop` prefix): GET `/clips` (newest first + `msRemaining`),
   POST `/clips` (trim + slice 2000, 400 on empty text), DELETE
   `/clips/:id`. Cleanup runs in the SAME once-a-minute sweep as
   AirDrop files in `server.js` (two adjacent `setInterval` blocks) -
   keep them together if you add more TTL'd things.
2. **The PC clipboard auto-copy is fire-and-forget on purpose.**
   `copyClipToPcClipboard()` in `routes/airdrop.js`: Windows-only,
   gated on config `airdropAutoCopy` (default true), stages the text
   to a temp file and hands `Set-Clipboard` a FILE PATH so no amount
   of user text can break the command line, uses async `spawn` (never
   `spawnSync` - a hung clipboard must not stall an HTTP request).
   Never await it in a route.
3. **`airdropStyle` is presentation-only.** Config keys added in
   `lib/config-store.js` DEFAULTS: `airdropStyle` ('classic' |
   'apple', default 'classic'), `airdropAutoCopy` (default true).
   `routes/settings.js` `publicSettings()` returns both; the PUT
   handler only applies them when explicitly present in the body (so
   older clients saving just the old fields can't clobber them).
   `public/js/airdrop.js` reads them from GET /api/settings on every
   visit - no restart needed to flip the style. Files and clips share
   the exact same backend in both styles; if you change the frontend,
   keep both render paths working off the same data.
4. **Frontend lives entirely in `public/js/airdrop.js`** (one module,
   both styles - `pageStyle` branch in `render()`, clips rendered by
   `renderClips()`/`renderAppleClips()`, countdowns ticked by the
   existing 1s timer, refresh by the 15s poll). `public/css/airdrop.css`
   gained the clip + apple classes (`airdrop-clips-*`, `apple-*`) -
   all prefixed, nothing shared with lesson-tracker CSS. The Settings
   page toggles are in `public/js/settings.js` (AirDrop panel) and go
   through the existing `PUT /api/settings` save handler.
5. **Test clips write to the real PC clipboard** - when boot-testing,
   POSTing a clip puts its text on whatever machine is running the
   server. Harmless but worth knowing (and the test text lingers after
   you delete the clip). PowerShell 5.1's `ConvertFrom-Json` chokes on
   the deep `package-lock.json` - edit it with node, not PowerShell.
6. **`db.js`'s `update()` was hardened in v1.5.0** (it had been sitting
   uncommitted in the working tree): callers now get the real promise
   (errors surface to the requester), and the internal chain is kept
   alive with a caught fallback so one failed write can't wedge the
   queue. Don't revert this to the old swallow-and-chain behavior.

## v1.4.0 (for future sessions)

To-Do subsystem + calendar tie fix + Standby Mode to-do card. Short version
and rules for future work:

1. **To-Do is a normal subsystem** (id `todos`, label "To-Do", icon ✅).
   Store `lib/todos-store.js` -> `data/todos.json` (items: `id`, `text`,
   `createdAt`, `dueDate` YYYY-MM-DD or null, `done`, `doneAt` local date
   or null). Router `routes/todos.js` at `/api/todos`: GET `/` (pending
   first then done), GET `/pending`, POST (add), PATCH `/:id` (text /
   dueDate / done - `done` toggling auto-stamps `doneAt` with the LOCAL
   date), DELETE `/:id`. Frontend `public/js/todos.js` + `public/css/todos.css`,
   registered in `lib/subsystems-registry.js`, script/css tags in
   `public/index.html`, routes mounted in `server.js`. All new - do not
   move it inside Study; the calendar only READS it.
2. **The calendar bug fix is server-driven, not CSS hacks.** `getStats()`
   in `lib/study-store.js` now emits `topSubjects[]` per heatmap day -
   EVERY subject tied at the day's max total ms (Study+Rec+Paper),
   each `{ subjectId, subjectName, color, ms }`, sorted desc. The
   frontend (`public/js/study.js` `cellBackgroundFor`/`cellTitleFor`)
   splits the cell into equal vertical `linear-gradient` slices (max 4)
   and lists names+times in the hover tooltip. If you ever change
   subjects/colors, keep `topSubjects` in the /stats response - the
   day panel and tooltip depend on it.
3. **Calendar day panel + bottom form are the second place to-do items
   are managed** (day panel: Done/Scheduled lists with tick/un-tick/
   delete + quick-add for that date; bottom of the Calendar tab:
   "Schedule a to-do" with text + date). Both just call the same
   `/api/todos` API - never duplicate to-do logic in study.js. The
   green dot on cells with completed to-dos is CSS `.study-heat-cell.has-todo::after`.
4. **Standby Mode to-do card is opt-out.** Setting `sbmTodosEnabled`
   (config.json default `true`, Settings > Standby Mode, handled in
   `routes/settings.js` + `public/js/settings.js` + `public/js/sbm.js`
   `loadTodos()`). It shows pending items due today or overdue and a
   done-today count, polling `/api/todos/pending` + `/api/todos` every
   30s. Keep it read-only - to-dos are managed from the To-Do tab or
   the Calendar.
5. **Local dates, never UTC** - `doneAt`, `dueDate`, and the calendar
   dots all use local-date helpers (`todos-store.localDateStr`,
   `study.js localTodayStr`, `sbm.js localTodayStr`). Sri Lanka is
   UTC+5:30; a UTC date is a day behind. This was a recurring bug class
   (see v1.2.0 notes) - don't reintroduce it.

## v1.3.8 (for future sessions)

User-requested animation polish. Short version + rules for future work:

1. **Study tab switches animate the tab CONTENT, not just the shell.**
   The bug: v1.3.7's `.dex-view-anim` only faded `#view` during the async
   "Loading…" placeholder, so real content popped in statically. Fix: a
   `retriggerTabAnim()` helper in `public/js/study.js` re-triggers
   `.study-tab-anim` (defined in `study.css`, same fade+rise keyframes as
   the view anim) on `#study-tab-body` AFTER async content renders.
   `render()` is now async and awaits each tab renderer before re-triggering;
   the async sub-renders (Stats Today/Total, filter toggle, details toggle,
   Calendar day panel) call it themselves.
2. **Polls must NEVER call `retriggerTabAnim()`.** The 1s focus polls
   (`pollFocus`/`pollRecFocus`/`pollPaperFocus`) re-render the tab body and
   would re-fade a running timer every second. The helper is only invoked
   from user-driven render paths. If you add animation to any Study view in
   the future, keep this line — animation on content load, not on poll tick.
3. **Shared easing token.** Both `.dex-view-anim` (style.css) and
   `.study-tab-anim` (study.css) use `cubic-bezier(0.22, 1, 0.36, 1)` at
   0.3–0.32s. New transitions elsewhere should reuse this curve for a
   consistent feel, and must be disabled under `prefers-reduced-motion`
   (both already are).
4. **`app.js` `dispatch()` now animates `#view` only when the active
   subsystem actually changes** (`subsystemChanged`), not on every
   in-subsystem tab click — those are handled by the tab-body anim instead.
   Keep that separation; don't revert to animating `#view` on every
   `dispatch()`.

## v1.3.7 (for future sessions)

Full writeup in CHANGES.md's v1.3.7 section. Short version + rules for
future work:

1. **Study gained a third kind of tracked time: Paper** - a manual timer
   for past papers/exam papers, exactly parallel to Rec (its own
   `paperSessions`/`activePaperSession` in `data/study.json`, its own
   `/api/study/paper/active...` + `/paper/manual` routes, its own Paper
   tab in `public/js/study.js`, and its own teal accent tokens
   `--ppr-accent*` in `study.css`). **Rule: if you ever add yet another
   kind of tracked time, copy this shape exactly** - separate top-level
   store fields (never one array with a type flag), separate routes,
   a `buildSubjectStats()`/`getStats()`/`getDayStats()` extension (they
   now take study + rec + paper session arrays), and a `.study-*-scope`
   wrapper in CSS that locally remaps `--study-accent*` like
   `.study-rec-scope`/`.study-paper-scope` do. Note the accent tokens are
   named `--ppr-*` on purpose, never `--paper-*` - `--paper`/`--paper-line`
   are already base background tokens in `style.css`.
2. **Global Study/Rec/Paper chart toggles** - the three Show/Study/Rec/
   Paper buttons next to the "Time by subject" pie in Stats and the
   Calendar day panel. **Global + saved forever until changed again
   (explicit user requirement)**: persisted in `config.json` under
   `studyChartFilters`, exposed as `GET/PUT /api/settings/study-chart-filters`
   in `routes/settings.js`, cached client-side in `study.js`'s
   `chartFilters` (loaded once via `loadChartFilters()`). The pie and
   per-subject split bars in `buildSubjectBreakdownHtml()` filter by the
   enabled kinds; the summary tiles do NOT (they always show all three).
   Toggle clicks are handled by one document-level delegated listener in
   `study.js` that writes through to the server then re-renders the
   current stats/calendar view. **Rule: any new filterable time kind must
   also be added to `CHART_KINDS` (with an `actionWord` for the bar value
   column) and to `config-store.js`'s `studyChartFilters` default.**
3. **"Hours by month" stacked by subject + details toggle** - `getStats()`
   now also returns `monthlySubjectMs` (12 entries of `{month, subjects}`)
   alongside `monthly`; `buildMonthlyBarChart()` renders each month as a
   stack of subject-colored segments (largest at the bottom - the track is
   now `flex-direction: column; justify-content: flex-end`, and the
   segment border-radii follow that bottom-up order). The details toggle
   (`monthlyDetailsOpen`, delegated listener) lists exact per-subject times
   per month.
4. **Calendar tab** - heatmap entries now carry `totalMinutes` (Study +
   Rec + Paper) so the frontend scales a day's dominant-subject color by
   intensity (`hexToRgba` + `alphaForMinutes` in `study.js`), the "today"
   cell gets a `.today` red ring, opening the tab auto-selects today, and
   the `.selected` outline now actually follows clicks (the old code only
   applied it at render time). `ms`/`minutes`/`studiedDays` remain
   Study-only by design - don't change that without a user request.
5. **Header theme control is a real slider** - the v1.3.5 markup used
   `.nav-theme-switch/.nav-theme-track/.nav-theme-thumb` classes that no
   CSS existed for (the switch rendered as a bare checkbox). It's now the
   shared `.toggle-switch` component with sun/moon bookends and larger
   header-specific overrides (`.nav-theme-toggle .toggle-track/.toggle-thumb`).
   **Rule: the shared `.toggle-switch` component in style.css is the only
   sanctioned way to build an on/off switch; don't invent new classes for
   one.**
6. **Subsystem-switch animation** - `dispatch()` in `app.js` re-triggers
   `.dex-view-anim` on `#view` (remove class → force reflow → re-add).
   Respects `prefers-reduced-motion`.

## v1.3.6 (for future sessions)

Full writeup in CHANGES.md's v1.3.6 section. Short version:

1. **Rec manual entry** - `POST /api/study/rec/manual` in `routes/study.js`,
   backed by `addManualRecSession()` in `lib/study-store.js`. The frontend
   shows a form with subject picker, date, hours/minutes in the Rec tab.
2. **Slept/Did nothing fully removed** - `setDayLog()`, the
   `PUT /api/study/daylog/:date` route, and all UI buttons/legend/tiles for
   marking or counting slept/nothing days are gone. The `dayLogs` JSON field
   is simply ignored now.
3. **Heatmap colors by dominant subject** - `getStats()` in
   `lib/study-store.js` now computes per-subject-per-day totals and includes
   `dominantSubjectId`/`dominantColor` on each heatmap entry. The Calendar tab
   renders cells with inline `background` styling from the dominant subject's
   color. Level-based (intensity) coloring only applies to days with no
   activity (level 0).

## v1.3.5 (for future sessions)

Full writeup in CHANGES.md's v1.3.5 section. Short version + rules for
future work:

1. **Nav icon/name toggle moved to Settings > Navigation** - the
   *display logic* still lives in `app.js` (`window.DexNavMode`,
   applying a class on `<body>`), only the switch *control* moved. If
   you need to read/set this from yet another page, use
   `window.DexNavMode.get()`/`.set(mode)` - don't touch localStorage
   directly from anywhere but `app.js`.
2. **Header day/night button became a toggle switch** - checkbox-driven
   now (`#theme-toggle-checkbox`), not a click-through button. Added a
   reusable `.toggle-switch`/`.toggle-track`/`.toggle-thumb` component
   in `style.css` (uses `currentColor` for the thumb so it adapts to
   whatever context it's dropped into) - **reuse this for any future
   on/off switch in the project instead of writing another one from
   scratch.**
3. **Fixed study.css dark-mode text contrast** (subject names, stat
   values, active tab, heatmap) by adding the
   `html[data-theme="dark"]` override block every other subsystem's CSS
   already had. **Rule for any future subsystem CSS: if you define a
   `--something-dark` token in `:root` and use it as *text* color, you
   need a dark-mode override for it, full stop - this is the second time
   a subsystem shipped without one.** Also split the heatmap's darkest
   cell color into its own fixed `--study-heat-4` token, since a
   decorative color-scale value and a text-contrast value need to move
   in *opposite* directions between themes - one token can't correctly
   serve both jobs.
4. **Mobile nav is now a square-tile icon grid** (`.nav-icon-grid`) with
   LAN + the theme switch grouped below it (`.nav-bottom-row`). Both
   wrappers are `display: contents` on desktop (invisible to layout -
   the existing flex row is untouched) and become real grid/flex
   containers only inside the `max-width: 768px` breakpoint. If you add
   a new always-visible topbar control in the future, decide up front
   whether it belongs in the icon grid or the bottom row, and add it to
   both the desktop markup and this mobile CSS - they're two separate
   rule sets by design, not one generic list.

## v1.3.4 (for future sessions)

Two user-reported bugs, both root-caused and fixed, no feature work.
Full writeup in CHANGES.md's v1.3.4 section - short version:

1. **Dark mode mobile nav menu was unreadable** - `.subsystem-nav`'s
   background used `var(--ink)` (a token that flips light/dark with the
   theme), but its text used `var(--topbar-fg)` (fixed light). In dark
   mode that's near-white text on a near-white panel. Same issue on
   `.nav-link.active`'s text color. Both switched to `--topbar-bg`
   (`style.css`) - the fixed-dark token that already exists specifically
   so header/chrome elements don't get re-themed by the toggle. **Rule
   for future chrome/nav work: `--topbar-bg`/`--topbar-fg` for anything
   that must stay legible in both themes, never `--ink`/`--paper` for
   that purpose - those two are intentionally theme-reactive everywhere
   else.**
2. **Stopwatch rings (Clock's Stopwatch and Study's focus Stopwatch)
   spun off-screen** - both rotate a `<circle>` inside an SVG via CSS
   animation; percentage `transform-origin` on a bare SVG shape doesn't
   reliably measure against the shape's own geometry unless
   `transform-box: fill-box` is also set. Added `transform-box:
   fill-box` (`timers.css`, `study.css`) alongside `transform-origin:
   50% 50%`. **Any future spinning/rotating SVG shape in this project
   needs both properties from the start - don't rely on the default.**

## v1.3.0 (for future sessions)

Full write-up in `CHANGES.md`'s v1.3.0 section; quick pickup summary.
A bug fix plus five pieces of new work: global dark/light mode, an
Events tab + load-once banner, a 12/24-hour clock setting (SBM-only),
a new Standby Mode subsystem, and a Windows auto-start repair mechanism
(explicitly untested by Claude - no Windows environment available).

- **Bug fix: Lesson Tracker's hash used to collide with the bare "no
  hash" root route** (`'#/'`), so `route()` fell through to
  `dispatch(landingId())` instead of Lesson Tracker specifically -
  invisible as long as `defaultLandingSubsystem` was left at its
  default (`'lessons'`), but clicking the Lesson Tracker tab silently
  landed on whatever the *configured* landing subsystem was otherwise.
  Fixed by giving it a real hash (`'#/lessons'`) and an explicit
  `route()` branch, same pattern as every other built-in subsystem.
  Reproduced with a jsdom harness against the real running server
  before fixing, and re-verified after. If you're debugging routing
  issues in `app.js` in a future session, don't reintroduce a
  subsystem whose hash reduces to an empty `parts[]` array - that's
  what caused this.
- **Global dark/light mode**: everything runs off the shared CSS
  variables already in `public/css/style.css` (`--paper`, `--card`,
  `--ink`, etc.) - an `html[data-theme="dark"]` override block
  re-themes the whole site at once, no per-subsystem work needed for
  new subsystems as long as they keep using those variables (don't
  hardcode hex colors for surfaces/text - brand accent colors are fine
  to keep fixed). State: `GET`/`PUT /api/settings/theme` in
  `routes/settings.js`, one shared config value like everything else in
  this app (NOT per-device). Fixed clock hours for auto day/night
  (default 19-7, configurable), 24h hold on manual toggle checked
  lazily (no background timer).
- **Events**: new tab inside Clock (`#/timers/events`), own store
  (`lib/events-store.js`) and router (`routes/events.js`, mounted at
  `/api/events`). The load-once-per-day banner
  (`public/js/app.js`) is deliberately **per-device** (localStorage),
  unlike the existing update-notice banner which is per-server - don't
  conflate the two mechanisms if extending either one later. Both
  `window.DexEvents` (exposed from `timers.js`) and the banner/SBM
  read from the same `GET /api/events/upcoming`.
- **Standby Mode** (`id: 'sbm'`, `public/js/sbm.js`, `public/css/sbm.css`,
  `routes/sbm.js`): registered via the generic `window.DexSubsystems`
  fallback, not a special case in `app.js`. Its live Study/Rec clock
  reads/controls Study's actual endpoints (`/api/study/active`,
  `/api/study/rec/active`) rather than keeping its own session state -
  if you touch Study's session shape in a future version, SBM's mirror
  needs to stay in sync since it assumes that exact shape
  (`{id, subjectName, method, running, elapsedMs}`). The follow-mouse
  creature (`makeCreature()` inside `sbm.js`) is written as a
  self-contained factory needing only a container element specifically
  so a future version can reuse it for other subsystems (confirmed
  in-scope-for-SBM-only for v1.3.0, but built for reuse) - it is NOT
  currently wired up anywhere except SBM's own render(). Science facts
  (`lib/facts-store.js`, `lib/facts-seed.json`, 188 seeded) are
  server-cached per-hour, shared across everyone looking at SBM at
  once - not randomized per page load.
- **12/24-hour setting is SBM-only** (`sbmClockFormat` in
  `config.json`) - confirmed with the user as NOT global for this
  version, despite the initial brief assuming it might be. If a future
  session is asked to make clocks elsewhere respect a 12/24 setting,
  that's new scope, not an extension of this one.
- **Windows auto-start**: root-caused by reading `install.bat`,
  `tray.ps1`, `create-shortcuts.ps1`, and `apply-update.ps1` - the
  Startup-folder entry was only ever created once by `install.bat` and
  never repaired by the actual update path (`apply-update.ps1`, called
  from the tray's Update menu / `update.bat`). New `DEXLABS.bat`
  (idempotent, no elevation) fixes this, called automatically from
  `apply-update.ps1` now. A separate, explicitly user-initiated tray
  menu item ("Set Up Proper Auto-Start (Admin)...") elevates just
  `register-admin-autostart.ps1` (via `Start-Process -Verb RunAs`,
  same idiom as `Ensure-DexLandingPageFirewall`) to register a
  Scheduled Task instead. **Untested by Claude** - no Windows/UAC
  available in this sandbox; see that script's header comment for
  exactly what to verify by hand, and a flagged open design question
  (elevate once at registration vs. a visible prompt every login) that
  wasn't resolved with the user before shipping.
- **New technical lesson for the "Critical technical lessons learned"
  list below, worth adding if this file is restructured later**: when
  testing this app's frontend with a jsdom-based harness (as this
  session did extensively, driving the real `public/js/*.js` against
  the real running server rather than mocking anything), clicking a
  jsdom-rendered `<a>` element via `.click()` can fire a **spurious
  second `hashchange` event resetting the hash to empty**, even when
  the anchor has no `href` attribute at all (confirmed with a minimal
  reproduction using zero DEX Labs code - pure jsdom + a bare anchor +
  an inline script). This is a jsdom test-harness quirk, not a real
  browser behavior and not a bug in this app - real browsers don't do
  this. If a future session sees a breadcrumb `<a>` click behaving
  strangely in a jsdom test here, check this before assuming it's a
  real bug: try setting `location.hash` directly (bypassing `.click()`)
  to confirm the underlying route logic is actually correct.
- Tested throughout via a jsdom harness driving the real, unmodified
  `public/js/*.js` against the real Node server over real HTTP -
  multi-order navigation regressions, the theme toggle end-to-end, the
  events banner's block-until-OK behavior, SBM's live-session mirroring
  actually controlling the real Study session (not a duplicate), the
  creature's four-condition gating and idle/retreat timing, and a full
  fresh-install-through-Settings-through-every-subsystem pass.

## v1.2.1 (for future sessions)

Full write-up in `CHANGES.md`'s v1.2.1 section; quick pickup summary.
Two related pieces of work: a new **Rec** tab (timing time spent
watching recorded lectures/videos on YouTube) and a **Stats** upgrade to
show Study + Rec combined:

- **Rec is a new tab inside the existing Study subsystem** (`Study | Rec
  | Stats | Calendar` - registry id/hash unchanged, still just `id:
  'study'` in `lib/subsystems-registry.js`), not a new subsystem. It's a
  plain manual timer against Study's existing subjects list: pick a
  subject, start, stop, it logs the duration - same mechanic as Study's
  own Stopwatch mode, deliberately **not** a YouTube link paste or an
  embedded/detected video (DEX Labs doesn't know or need to know what's
  being watched). No separate subject list, no "add subject" UI, no
  color picker of its own - Rec's subject picker is read-only and always
  reflects whatever Study's subjects list currently has.
- **The one rule that mattered most: Rec tracking is genuinely separate
  from Study tracking, sharing only the subjects list.** In
  `data/study.json`: `recSessions` (saved) and `activeRecSession` (at
  most one in-progress) are new, separate top-level fields - never
  merged into the existing `sessions`/`activeSession`, never one array
  with a "type" discriminator. Starting/stopping a Rec timer is fully
  independent of any active Study session and vice versa - neither
  blocks the other (tested directly: ran both at once on the same
  subject, both correctly reported independent elapsed time). Deleting a
  subject now also refuses while it's the subject of an active Rec
  timer, mirroring the existing Study-session guard.
- **New routes live in the existing `routes/study.js` router** (mounted
  at `/api/study`), not a new router file - `GET /rec/active`,
  `POST /rec/active/{start,pause,resume,cancel,finish}`, same shape as
  Study's own `/active/...` routes. Backed by
  `lib/study-store.js`'s `computeActiveRecView()` (a simpler sibling of
  `computeActiveView()` - same `rawElapsedMs()` timestamp math reused,
  no Pomodoro phase logic since there's no "rest phase" equivalent for
  watching a recording).
- **`GET /api/busy` now also reports an active Rec timer** (a new
  `recording` flag, alongside the existing `studying` flag from v1.2.0)
  so an update can't interrupt someone mid-recording either.
  `tray.ps1`'s `Test-DexSystemIdle` needed zero changes - it already
  just forwards whatever `busy`/`reasons` says generically.
- **Stats (`GET /api/study/stats`) now combines Study + Rec**:
  `subjectTotals` rows carry `studyMs`/`recMs` separately alongside a
  combined `totalMs`; new `studyOverallMs`/`recOverallMs` and
  `studySessionCount`/`recSessionCount` alongside the existing combined
  `overallMs`/`sessionCount`; the existing `monthly` (v1.2.0) now sums
  both kinds of session per month. The frontend's combined pie/legend
  needed no structural change (still just reads `totalMs`); the old
  single-color per-subject bar became a two-segment "Study vs Rec" bar
  (indigo + amber) with a "4h studied · 1h20m watched"-style label, so
  the split is visible per subject rather than hidden behind a merged
  number.
- **The Calendar tab (heatmap) and "Days this year" Studied/Slept/Did-
  nothing counts stay Study-only, deliberately, for this version** -
  explicitly out of scope per the request. `getStats()`'s Rec
  aggregation pass never writes to the per-day map the heatmap/day-
  counts are built from. If a future session wants Rec folded into the
  Calendar too, that's a real, separate follow-up - don't assume it was
  implied by "combine Study + Rec" (Stats and Calendar were treated as
  different scopes on purpose this time).
- **Rec's own tab gets its own accent color for free**: its content
  wraps in a `.study-rec-scope` div that locally overrides the same
  `--study-accent*` CSS variables every shared component (subject cards,
  the focus-view ring, etc.) already reads from - Rec renders in its own
  warm amber/rust color everywhere with zero duplicated component CSS.
  If a future subsystem/tab wants its own color reusing existing shared
  components this same way, this is the pattern to copy.
- Tested via the real server as a subprocess + real HTTP requests:
  concurrent independent Study+Rec sessions on the same subject, the
  subject-delete guard against each session type separately, the
  sub-5-second discard rule for Rec (matching Study's Stopwatch), 
  `GET /api/busy` reflecting `studying`+`recording` together and
  individually, and `GET /api/study/stats` returning correctly-combined
  `subjectTotals`/`monthly` while the heatmap/`dayCounts` stayed
  Study-only even on a day that had both kinds of session logged.

## v1.2.0 (for future sessions)

Full write-up in `CHANGES.md`'s v1.2.0 section; quick pickup summary.
Two unrelated pieces of work, Study fixes and (the big one) a new
backup system:

- **Study**: removed the Slept/Did-nothing quick-log nag banner
  (Calendar's own click-a-day-to-mark-it flow is untouched, still
  works); subjects can have a manual, permanently-saved chart color
  (`data/study.json` subjects now have an optional `color` field, `PUT
  /api/study/subjects/:id/color`); fixed a real CSS bug where the
  Calendar's month labels drifted out of alignment with their columns
  (two different grid pitches - 14px vs 13px+3px gap - compounding
  every column); added a "Hours by month" bar chart to Stats
  (`getStats()` now also returns `monthly`).
- **New: Backup** (`lib/backup-store.js` + `routes/backup.js`, mounted
  at `/api/backup`, `data/backup.json`) - not a subsystem, no nav tab,
  configured from the Settings page same as AirDrop's settings. Disk
  backup (mandatory - a folder outside the app folder, every 3 min) +
  Google Drive backup (optional - OAuth2 "Desktop app" loopback flow,
  `drive.file` scope only, every 30 min). **If you're extending this,
  the one thing to never forget: `data/backup.json` itself must stay
  excluded from what gets backed up** (`backableDataFiles()` filters
  it out) - it holds the Drive Client Secret + refresh token, and
  uploading it into the very Drive folder it authenticates to is
  exactly backwards. A future session adding a new data file doesn't
  need to do anything special for it to be included - both backup
  targets just scan `data/*.json` at call time.
- **Restore-from-Drive on fresh install/reinstall is timing-sensitive**:
  `maybeRestoreFromDrive()` is gated on whether `data/` had zero
  `*.json` files in it, but that has to be captured at the very top of
  `server.js`, before ANY `lib/*-store.js` is `require()`'d - every
  store in this project auto-creates its own default data file the
  instant it's required, so checking even one line later would make
  "is data/ empty" permanently false. If a future session reorders
  `server.js`'s top-of-file requires, this is the one thing that would
  silently break (restore would just never fire again, no error, no
  obvious symptom until someone actually needs it after a reinstall).
- **`Settings.isSetupComplete()` now checks two independent things**
  (AirDrop config saved once, AND a disk backup path set) - extended in
  place rather than duplicating the forced-first-run mechanism.
  `app.js`'s `route()` needed zero changes for this; it already just
  calls `isSetupComplete()` generically. If a future required-setup
  step gets added, extend that same function again rather than
  building a third parallel mechanism.
- **tray.ps1**: singleton enforcement via a named Mutex at the very top
  of the script (fixes a real gap - the Desktop/Start Menu shortcuts
  bypass `clear-port.bat`'s dupe-killing entirely, going straight to
  `run-hidden.vbs` → `tray.ps1`); "no update while studying" is now
  enforced on all three update paths, not just the background one (the
  two interactive "Check for Updates" menu items never called
  `Test-DexSystemIdle` before this); a fresh disk+Drive backup now
  fires right before every update, in addition to (not instead of)
  apply-update.ps1's existing `backups/` snapshot. **Note for whoever
  extends the update flow next**: the manual "Select Update File"
  handler does NOT call the shared `Install-DexUpdateFromDownloadedZip`
  function (it can't - that function deletes its zip afterward, which
  would be wrong for a file the person picked themselves) - it has its
  own inline copy of the stop/apply/start steps, which means the
  idle-check and pre-update-backup additions had to be made in *two*
  places, not one. If you touch the update flow again, check both.
- **Also fixed, unrelated**: `db.js` (Lesson Tracker's DB) never had the
  auto-create-default-file guard every other store has - a genuinely
  fresh `data/` folder 500'd on the very first `/api/subjects` request.
  Found only because this release's restore-on-fresh-install feature
  made "does an empty data/ folder actually work" worth checking for
  the first time. Fixed the same way every other store already does it
  (`if (!fs.existsSync(DB_PATH)) fs.writeFileSync(...)`); doesn't touch
  `db.js`'s actual read/write/update logic and has zero effect on any
  existing `data/db.json`.
- Tested: the entire Google Drive OAuth/backup/restore path against a
  mocked Google API (10 scenarios - see CHANGES.md for the list),
  real disk backup file copies, and the Settings page's new HTML
  templates extracted and exercised directly against real API response
  shapes for every state. **Not tested** (same standing limitation as
  every PowerShell/Windows-only piece in this project, every release
  so far): the Mutex/singleton behavior, the folder-browse dialog, and
  the updated interactive update menu handlers, on real Windows - no
  Windows/PowerShell available in this environment, same as always. A
  live Google OAuth consent-screen round-trip is also unverified (no
  network access to Google's domains from this sandbox) - flag this
  specifically if the user reports anything odd about the Connect flow,
  since it's the one piece with zero real-world verification of any
  kind yet.

## v1.1.0 merge (for future sessions)

v1.1.0 combined two change sets built in separate sessions: a new
**⬇ YouTube Downloader** subsystem (own `lib/ytdownload-store.js` +
`routes/ytdownload.js` + `public/js/ytdownload.js`/`.css`, drives
`yt-dlp` as a child process, downloads land in `downloads-youtube/`, its
own managed `yt-dlp`/`ffmpeg` copies live in `tools-youtube/`), and a
crash-restart watchdog + forced AirDrop setup + update banner + a
generic subsystem show/hide registry (`lib/subsystems-registry.js` +
`window.DexSubsystems` self-registration convention in
`public/js/app.js`'s `route()`). See `CHANGES.md` for the full
file-by-file breakdown of both parts and the merge itself.

The one thing the merge added that neither original session could see
from its own side: `GET /api/busy` (used by the tray's watchdog/
auto-updater to avoid restarting mid-transfer) didn't know about
in-progress YouTube downloads until this merge added
`ytdownloadStore.countActive()`, mirroring the existing
`timersStore.countActive()`. If a 6th+ subsystem ever has its own
long-running server-side work (not just a browser file upload), check
whether it needs the same treatment.

Still unverified on real Windows: everything in `tray.ps1`, across every
version - no Windows/PowerShell has been available in any session that
built or merged this project. This remains the single highest-value
thing to test for real before fully trusting any future release.

## v1.1.5 (for future sessions)

**New subsystem: Study** - full write-up (including the exact math and
test evidence) is in `CHANGES.md`'s v1.1.5 section; quick pickup summary:

- Files: `lib/study-store.js` (all the logic/data), `routes/study.js`
  (mounted at `/api/study`), `public/js/study.js` (self-contained
  frontend, 3 tabs: Study/Stats/Calendar), `public/css/study.css` (own
  indigo accent). Registered in `lib/subsystems-registry.js` as
  `id: 'study'`. `data/study.json` holds subjects, saved sessions, the
  one active session (if any), manual day-logs, and Pomodoro settings.
- **The active session is server-authoritative with NO tick loop** -
  same design as `lib/stopwatch-store.js`: elapsed/phase time is pure
  math off stored timestamps + wall clock, computed fresh on every
  read (`computeActiveView` in `lib/study-store.js`). This is also why
  Study needed no `GET /api/busy` entry, same reasoning as Stopwatch.
- **Pomodoro study/rest minutes are saved forever, and a running/saved
  session can never be retroactively changed by editing them** - a
  session copies `pomodoroStudyMin`/`pomodoroRestMin` off `settings`
  the instant it starts (`startSession`) and never reads `settings`
  again. If a future session touches Pomodoro settings, preserve this -
  it was an explicit, repeated user requirement.
- **A Pomodoro session's "hours actually studied" excludes rest-phase
  time** - `studiedMsForPomodoro()` computes this from elapsed time and
  the session's own frozen study/rest minutes, used both for the live
  `studiedMs` shown during the session and for what actually gets
  saved into `sessions[]` when it's finished.
- **A day with a real study session can never be overwritten by a
  manual Slept/Did-nothing mark** (`setDayLog` refuses if a session
  already exists for that date) - the auto-derived "studied" status
  can't drift out of sync with real session data.
- **`app.js`'s generic subsystem dispatch now forwards the second hash
  segment** (`generic.render(parts[1])` instead of `generic.render()`)
  so a subsystem with its own internal sub-tabs (Study's Study/Stats/
  Calendar, same shape as Clock's Timer/Alarm/Stopwatch) works through
  the *generic* `window.DexSubsystems` path without needing its own
  special case in `route()` the way Clock has. **If a future subsystem
  needs its own sub-tabs, it should just work through this same generic
  path now** - no more app.js edits needed for that specific problem.
- Tested via the real server as a subprocess + real HTTP requests (see
  CHANGES.md's v1.1.5 section for the specific scenarios covered,
  including the settings-freeze guarantee and the multi-cycle Pomodoro
  phase math verified with simulated elapsed times). **Not tested**:
  real browser Web Audio playback of the Pomodoro phase-change beep -
  no audio hardware in this sandbox, same standing limitation as every
  other browser-side beep in this project.

## v1.1.4 (for future sessions)

**Hotfix notes (same v1.1.4, zip re-packaged twice)** - full write-up in
`CHANGES.md`'s two hotfix sections, but the CRITICAL lesson for any
future session touching `apply-update.ps1` is this:

**`apply-update.ps1` is invoked as `$AppRoot\apply-update.ps1` -
whatever's ALREADY on disk, not the copy sitting inside the new zip
being applied.** A fix that only lives inside the new zip's copy of
`apply-update.ps1` **can never take effect during the one update that
needed it** - by the time that fix is "live," the update it would have
helped has already run (using the OLD, unfixed script). This was
discovered the hard way: hotfix #1 added a "stop anything on the Landing
Page's port before replacing that folder" step to fix the v1.1.3 ->
v1.1.4 upgrade specifically, and it did nothing, because the v1.1.3
version of `apply-update.ps1` - not the fixed one - is what actually ran.

**What DOES work, and is now in place (hotfix #2)**: making the
folder-replace loop resilient PER ITEM (retry-with-backoff, then skip
and continue) rather than one big try/catch around everything. This
works even when invoked by an old, unaware script, because the fix lives
in *how remaining items are processed after one fails*, not in something
that needs to run before the failure. Before this, a single locked
folder (`landing-page`, in this case - blocked by v1.1.3's old,
independently-running Landing Page process still using it as a working
directory) aborted the ENTIRE update immediately, leaving everything
alphabetically after it - `lib/`, `package.json`, `public/`, `server.js`,
`tray.ps1` - stuck on the old version. That's a much worse outcome than
"one folder didn't update," and it's the real reason hotfix #1's
symptom (tray still showing v1.1.3 after an "applied" update) looked
the way it did.

**If a future session ever needs to fix something that must run *during*
a specific old-version -> new-version transition**: it can't be done
purely by editing `apply-update.ps1`'s content for next time - that
migration-specific problem needs either (a) a resilient/retry design
that degrades gracefully no matter which old script runs it (the general
fix applied here), or (b) an explicit one-time manual step communicated
to affected users (which is what v1.1.3 -> v1.1.4 specifically still
needs: closing the old standalone Landing Page process by hand once,
e.g. `taskkill /F /IM node.exe`, before that one update can fully
succeed - there's no way to automate around a script that can't yet know
about the thing it needs to stop).


**Landing Page went from a separate standalone program (v1.1.3) to a
fully integrated part of DEX Labs' own install/update/tray lifecycle** -
explicit user request, reversing v1.1.3's "keep it completely separate,
own install script" approach for the *lifecycle management* (it's still
a separate Node process/port - see landing-page/server.js's own header
comment for why that part hasn't changed). Full detail in `CHANGES.md`'s
v1.1.4 section; quick pickup summary:

- `tray.ps1` now has `Start-DexLandingPage`/`Stop-DexLandingPage`
  (mirrors `Start-DexServer`/`Stop-DexServer` exactly), called alongside
  every existing call site of those two (startup, both update paths,
  Exit), plus its own watchdog check and a tray menu on/off toggle
  (`landingPageEnabled` in `data/config.json`, default true).
- **Admin permission (opening the firewall for port 80) is requested
  automatically, but only once and only when actually missing** -
  `Ensure-DexLandingPageFirewall` checks first, silently no-ops if the
  rule already exists. **This must never be called from the watchdog or
  the silent background auto-update timer** - only from
  `Start-DexLandingPage`'s normal call sites, which are always tied to
  an active/present user session. If a future session adds more to the
  Landing Page's startup path, keep that boundary - it's the whole
  reason the background auto-updater's "zero dialogs, nobody may be at
  the PC" guarantee (in place since v1.0.4) still holds.
- **`landing-page/data` needed special handling in `apply-update.ps1`**
  that a future session should remember if it ever adds another
  subfolder-with-its-own-data situation: the existing top-level
  `$excludeFolders` list (`data`, `uploads`, etc.) only protects folders
  that live directly under the project root. `landing-page/data` is
  nested one level inside a folder (`landing-page`) that itself gets
  wholesale-deleted-and-replaced on every update - so it needed its own
  explicit preserve-before/restore-after pair around that step, or every
  update would have silently wiped anyone's saved site list. **If a
  future session adds a new subsystem-with-its-own-data folder that
  lives inside a top-level folder that gets replaced wholesale, it needs
  this exact same treatment - being top-level in `$excludeFolders` is
  not enough if the data itself isn't also top-level.**
- `install.bat` itself needed no functional changes - it already ends by
  launching `tray.ps1`, which now handles the Landing Page (including
  the one-time permission request) entirely on its own.
- Migrating existing v1.1.3 users cleanly required three separate fixes,
  all in `apply-update.ps1`: preserving `landing-page/data` (above),
  removing the old standalone `DexLabsLandingPage.vbs` Startup shortcut
  (would otherwise race with the new tray-managed start), and making
  sure the firewall-rule check recognizes their already-granted rule so
  they're never asked twice.
- **No Windows available in the sandbox that built this** (standing
  limitation, same as `tray.ps1`/`apply-update.ps1` generally) - the
  `.ps1` changes were reviewed carefully (brace/paren balance, full
  re-read, checked specifically against the `Start-Process -ArgumentList`
  space-in-path bug from the v0.2.2 lessons below) but not executed
  end-to-end. If the user reports an issue with the permission prompt,
  the toggle, or the watchdog, get their exact `logs.txt` text first.

## v1.1.3 (for future sessions)

**New: `landing-page/` - a completely separate, standalone program**,
not a DEX Labs subsystem. It's a tiny zero-dependency Node server bound
to port 80 that lists whatever websites are running on this computer
(DEX Labs itself pre-seeded, plus anything else the user adds through the
page itself) so that typing just the computer's IP address - no port -
shows a clickable menu instead of "this site can't be reached". Full
detail, including a real bug caught before shipping (validating input
*inside* a store's `update()` mutator can permanently poison that
store's write-queue - see `lib/sites-store.js`'s big warning comment
above `update()`), is in `CHANGES.md`'s v1.1.3 section and
`landing-page/README.md`.

**Why this lived entirely outside the rest of the codebase at this
point** - explicit user requirement, not an arbitrary architecture
choice: it must keep working even when DEX Labs' own server (port 3002)
is stopped/crashed/mid-update, and it must be completely invisible
from/unreachable through that port-3002 site. So: own process, own port,
own data file, own install/start/stop scripts, never touched by
`server.js`, `lib/subsystems-registry.js`, or any nav code.

**Update (v1.1.4): the *lifecycle management* (installing, starting,
stopping, watching) was later folded into `tray.ps1`/`install.bat`/
`apply-update.ps1` per a later explicit request - see `CHANGES.md`'s
v1.1.4 section. The standalone `.bat`/`.vbs` files mentioned below no
longer exist.** What did NOT change, and still must not: it's still a
genuinely separate Node **process** on its own **port** (80), still
never mounted inside `server.js` or added to
`lib/subsystems-registry.js`/nav. Those two guarantees (keeps working if
port 3002 is down; invisible from the port-3002 site) are what actually
mattered and are preserved - "no separate install step for the user" and
"still architecturally separate under the hood" turned out to not be in
tension with each other.

If the user reports the Landing Page won't start, it's almost always
port 80 already being claimed by something else on their PC (commonly
Windows' own IIS/"World Wide Web Publishing Service") -
`landing-page/README.md` has the full walkthrough. Like `tray.ps1`
elsewhere in this project, the Windows-side scripts here are unverified
on real Windows (no Windows in the sandbox that built this) - get the
user's exact error text from `logs.txt` (Console menu item) rather than
guessing if something's off.

## v1.1.2 (for future sessions)

Four bug fixes, no new features - see `CHANGES.md`'s v1.1.2 section for
full detail. Quick summary for a fast pickup:

1. **Stopwatch/Timer/Alarm grid now centers a single card** - was
   `grid-template-columns: repeat(auto-fill, minmax(160px, 1fr))` in
   `public/css/timers.css`; `auto-fill` always reserves empty tracks to
   fill the row, so one card sat left-pinned. Now `auto-fit` +
   `minmax(160px, 200px)` (capped, not `1fr`) + `justify-content: center`.
2. **Fixed the Stopwatch ring "only spins ~70%, snaps back" bug** - the
   real root cause was `renderStopwatchCards()`/`renderTimerOrAlarmCards()`
   in `public/js/timers.js` fully replacing `wrap.innerHTML` on every 1s
   poll, destroying and recreating every card's DOM node (ring `<circle>`
   included) faster than the ring's own 1.6s CSS spin animation could
   complete a lap. Fixed with a generic in-place list reconciler
   (`reconcileGrid()`) - card DOM nodes now persist across polls and only
   their changed parts (text, state classes, buttons, laps) get updated;
   the ring node itself is never touched after creation, so its CSS
   animation just runs continuously like a real spinner. **If a future
   session touches Timer/Alarm/Stopwatch rendering again, keep using this
   reconciler pattern - reverting to a full innerHTML replace on every
   poll tick will silently reintroduce this exact bug** (any CSS
   animation on a repeatedly-recreated node breaks the same way, not just
   this one).
3. **Alarm/timer beep turned up** - `ringServerBeep()` in
   `lib/timers-store.js` was synthesizing its WAV at only ~37% of full
   16-bit PCM amplitude (`+/-12000` of `+/-32767`); now ~98%
   (`+/-32000`), plus a slightly longer beep (500ms vs 350ms). Still
   unverified on real Windows/Bluetooth hardware - if the user reports
   it's still too quiet, `$freq`/`$durMs`/`$reps` in that function are the
   next things to tune.
4. **"What's new" update banner now actually renders Markdown** instead
   of showing it literally (`**`, `#`, `- ` etc. were showing up as raw
   characters). Added a small dependency-free Markdown→HTML converter
   (`renderMarkdownLite()` in `public/js/app.js`) - escapes first, then
   wraps the escaped (inert) text in real tags, and only allows `http(s)`
   link targets. If a future release's notes use Markdown syntax this
   converter doesn't cover (tables, nested lists, etc.), it'll just show
   as literal text for that part rather than breaking - extend
   `renderMarkdownLite()` rather than reverting to raw escaped text.

## v1.1.1 (for future sessions)

Two changes, both scoped entirely inside the subsystem whose id is
`timers` (registry id never renamed - see `lib/subsystems-registry.js`):

1. **Renamed "Timers" -> "Clock" and added a Stopwatch menu.** Explicit
   user requirement: still exactly **one subsystem**, not three - Timer/
   Alarm/Stopwatch are 3 menus (a tab control) inside that one
   subsystem, all served by the same `public/js/timers.js` and the same
   `routes/timers.js` router (new `/stopwatches` sub-routes added to the
   existing router, no new `server.js` mount block). Stopwatch has its
   own store file (`lib/stopwatch-store.js`, `data/stopwatch.json`) for
   the same "own file per concern" reason everything else in this
   project does, but that's a code-organization choice, not a second
   subsystem. See CHANGES.md's v1.1.1 section for the full breakdown,
   including why Stopwatch doesn't need a tick loop (pure elapsed-time
   math off stored timestamps) or a `GET /api/busy` entry (nothing
   in-flight to protect, unlike Timer/Alarm's tick loop or YouTube
   Downloader's child process).
2. **Fixed the server-side alarm beep going silent over Bluetooth.**
   `ringServerBeep()` in `lib/timers-store.js` no longer uses
   `[console]::beep()` (a legacy Win32 API that doesn't reliably route
   through the normal Windows audio mixer / default-playback-device
   selection) - it now synthesizes a WAV in memory and plays it via
   `System.Media.SoundPlayer`, which does follow the real default
   playback device, Bluetooth included. Falls back to the old
   `[console]::beep()` inside the same script's `try/catch` if
   `SoundPlayer` itself throws, so this can't regress to total silence.
   **Not verified on real Windows/Bluetooth hardware** - if the user
   reports it's still silent after this update, that's the next thing to
   debug for real, same methodology as everything else Windows-only in
   this project (get their exact `logs.txt` output, don't guess blind).
