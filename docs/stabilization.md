# Phase 1 development baseline

The repository root is the single source tree. The old working/ copy duplicated executable code and carried stale metadata. The shared stores and routes retain Windows support and include Linux audio, system FFmpeg detection, clipboard support, folder selection and backup path handling. Windows batch and PowerShell launchers remain at the root. See [Linux commands](../LINUX-README.md) for the corresponding desktop and headless entry points.

## Repeatable checks

Use a fresh checkout with Node 22 and npm. Run `npm ci --ignore-scripts`, `npm test` and `npm audit --omit=dev`. The audit needs registry access. The tests use Node's built-in test runner. GitHub Actions runs them on Windows and Linux on pushes and pull requests. There is no deployment job.

* The integration suite copies only application source and static assets into a temporary fixture. It creates synthetic records, binds ephemeral loopback ports and checks all main routers and the separate directory service. It exercises lesson data compatibility, concurrent writes, both upload and download paths, three study timers, tasks, clock timers, camera order, disk backup and port conflicts.
* Platform checks validate version parity, launcher presence and browser timer cleanup using a simulated DOM. Linux additionally exercises port precedence, managed process shutdown and stale PID handling. CI parses the platform scripts.
* Requiring server.js exports the Express app. Requiring landing-page/server.js returns an unbound HTTP server. Imports can initialize stores beside the modules. Use temporary copies in tests. Normal CLI startup runs background maintenance only after a successful bind.

## Before release

Exercise Windows tray and installer, Linux desktop and headless startup, real browser navigation, audio, clipboard, camera streaming, playlist import, media downloads and backup recovery on disposable installations. Never point tests at active user data. Existing authentication, backup coverage and updater limitations remain separate work. Preserve the current application version during development. Only a reviewed milestone should receive a new release version, tag or artifact.
