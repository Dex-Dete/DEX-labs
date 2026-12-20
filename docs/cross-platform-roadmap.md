# Proposed cross-platform development roadmap

This proposal awaits approval. Keep a single Node.js application with Express routers and a plain browser client. Preserve the existing URLs during migration. Keep the site directory independently launchable while sharing configuration and access rules.

| Stage | Work | Acceptance criteria |
|---|---|---|
| 1. Establish a baseline | Reconcile platform differences in small reviewed commits. Create sanitized fixtures, a locked install and Node test harness. Separate application construction from listening, timers and downloads. | A clean checkout starts with temporary data on an unprivileged port. Tests run without external devices, internet access or host configuration changes. |
| 2. Protect data and access | Introduce explicit backup and restore, a private data root, scoped permissions and separate secret storage. Add authenticated sessions, administrator permissions and request validation to both services. | Restore a fixture with attachments and compare checksums. Reject unauthorized reads and writes. Test a failed migration and rollback before updating any live instance. |
| 3. Consolidate modules | Keep feature-specific routers, service functions and storage adapters. Share validation, error handling, configuration and redacted logging. Document request bodies, responses and errors in OpenAPI. Retain existing browser navigation. | Contract tests cover the original URLs. Optional integrations can fail without hiding the state of other features. Test readiness separately from process liveness. |
| 4. Measure and optimize | Bound media concurrency, transfer quotas and background work. Reduce background polling. Add schema versions and ordered migrations. Evaluate SQLite only if measured history size, query latency or atomicity needs justify it. | Compare idle and peak CPU, memory, disk and response times on representative low-end hardware. Verify migration counts, attachment links and recovery from interruption. |
| 5. Package and release | Build from one version and lockfile with GitHub Actions. Stage artifacts from an explicit allowlist. Verify checksums, test clean installs and upgrades, and publish only approved milestones. | Every package reports the same version. Automated checks exclude user data and secrets. Test uninstall with data retained and a return to the previous version. |

## Platform boundaries

* **Fedora** — RPM with a dedicated non-root systemd service, journal logging and persistent state outside the release directory. Support headless startup without a GUI, bounded restart policy and graceful shutdown. Scope any privileged bind to the service.
* **Arch and Omarchy** — PKGBUILD using the shared Linux launcher. Keep Wayland clipboard integration and a graphical tray optional.
* **Generic Linux** — versioned tar archive with a foreground launcher, documented runtime dependencies and example service units.
* **Windows** — portable ZIP first, then an installer. Separate desktop tray startup from unattended server operation. Keep user data outside the installation directory.

Use configurable hosts and ports. Preserve private networking by default. Do not alter firewall rules during installation. Before any rollout, verify the artifact, back up code and data, exercise rollback in staging, then check service readiness, browser access and saved records after the update.
