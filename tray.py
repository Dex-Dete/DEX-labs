#!/usr/bin/env python3
"""
DEX Labs tray app - Linux port of tray.ps1.

Written directly against PyGObject/GTK instead of a third-party tray
library (e.g. pystray) on purpose: pystray's Linux backend selection
crashes at IMPORT time (not just at runtime) on a system that has the
`gi` Python module installed but not the actual GTK typelib - a real,
reproducible failure mode, not a hypothetical one. Talking to GTK
directly means this script's own try/except around the `gi` imports is
the only thing standing between "no GTK available" and a crash, and it
degrades cleanly: if GTK truly isn't available, this script logs why
and exits 0 without ever touching the Node server it's supposed to sit
next to - a missing tray icon should never be able to take DEX Labs
itself down. Same "never let one feature's failure break the whole
app" philosophy as server.js's per-subsystem try/catch.

Menu: Open DEX Labs, Landing Page, Settings, Console (logs), Restart
Server, Stop DEX Labs. Deliberately does NOT reimplement tray.ps1's
GitHub-Releases auto-update flow - that was infrastructure for
publishing updates to a public repo (Dex-Dete/DEX-labs on GitHub) that
doesn't apply to a personal single-machine install. Updates on this
Linux build go through update.sh instead (see its own header comment).

Uses Gtk.StatusIcon (not AppIndicator) as the primary approach -
deprecated upstream in GTK terms but still fully functional, and XFCE
in particular is one of the last major desktops that still renders it
properly in its default panel "Notification Area" plugin, which is
exactly the target environment here. Falls back to AppIndicator3 if
Gtk.StatusIcon isn't present in this GTK build for some reason.
"""
import json
import os
import signal
import subprocess
import sys
import time

APP_ROOT = os.path.dirname(os.path.abspath(__file__))
RUN_DIR = os.path.join(APP_ROOT, '.run')
LOG_PATH = os.path.join(APP_ROOT, 'logs.txt')
CONFIG_PATH = os.path.join(APP_ROOT, 'data', 'config.json')
ICON_PATH = os.path.join(APP_ROOT, 'public', 'icons', 'icon-192.png')
FALLBACK_ICON_NAMES = ['utilities-system-monitor', 'applications-internet', 'network-server']


def log(msg):
    sys.stderr.write(f'[tray] {msg}\n')
    sys.stderr.flush()


def get_port():
    if os.getenv("PORT"):
        return int(os.environ["PORT"])
    try:
        with open(CONFIG_PATH, 'r', encoding='utf-8') as f:
            data = json.load(f)
            return int(data.get('port') or 3002)
    except Exception:
        return 3002


def get_landing_port():
    if os.getenv("DEX_LANDING_PORT"):
        return int(os.environ["DEX_LANDING_PORT"])
    landing_cfg = os.path.join(APP_ROOT, 'landing-page', 'data', 'landing-config.json')
    try:
        with open(landing_cfg, 'r', encoding='utf-8') as f:
            data = json.load(f)
            return int(data.get('port') or 80)
    except Exception:
        pass
    try:
        with open(CONFIG_PATH, 'r', encoding='utf-8') as f:
            data = json.load(f)
            return int(data.get('landingPagePort') or 80)
    except Exception:
        return 80


def read_pid(name):
    p = os.path.join(RUN_DIR, f'{name}.pid')
    try:
        with open(p, 'r', encoding='utf-8') as f:
            return int(f.read().strip())
    except Exception:
        return None


def is_running(pid):
    if not pid:
        return False
    try:
        os.kill(pid, 0)
        return True
    except (OSError, ProcessLookupError):
        return False


def open_url(url):
    try:
        subprocess.Popen(['xdg-open', url], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except FileNotFoundError:
        log(f'xdg-open not found - open this URL manually: {url}')


def open_console():
    terminals = [
        ['xfce4-terminal', '--title=DEX Labs Console', '-e', f'bash -c "tail -f \'{LOG_PATH}\'; exec bash"'],
        ['gnome-terminal', '--title=DEX Labs Console', '--', 'bash', '-c', f'tail -f "{LOG_PATH}"; exec bash'],
        ['konsole', '--title', 'DEX Labs Console', '-e', 'bash', '-c', f'tail -f "{LOG_PATH}"; exec bash'],
        ['xterm', '-title', 'DEX Labs Console', '-e', 'bash', '-c', f'tail -f "{LOG_PATH}"; exec bash'],
    ]
    for cmd in terminals:
        try:
            subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            return
        except FileNotFoundError:
            continue
    log('No terminal emulator found (tried xfce4-terminal/gnome-terminal/konsole/xterm). '
        f'View logs manually: tail -f "{LOG_PATH}"')


def run_script(name):
    script = os.path.join(APP_ROOT, name)
    subprocess.Popen(['/bin/bash', script], cwd=APP_ROOT,
                      stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def stop_dex_labs():
    run_script('stop.sh')


def restart_dex_labs():
    run_script('restart.sh')


def main():
    try:
        import gi
        gi.require_version('Gtk', '3.0')
        from gi.repository import Gtk, GLib
    except Exception as e:
        log(f'GTK is not available on this system ({e}) - the tray icon will not be shown, '
            'but DEX Labs itself is unaffected. Install python3-gobject and gtk3 (Fedora: '
            '"sudo dnf install python3-gobject gtk3") and re-run start.sh to get the tray icon.')
        return 0

    have_appindicator = False
    AppIndicator3 = None
    if not hasattr(Gtk, 'StatusIcon'):
        try:
            gi.require_version('AppIndicator3', '0.1')
            from gi.repository import AppIndicator3 as _AppIndicator3
            AppIndicator3 = _AppIndicator3
            have_appindicator = True
        except Exception as e:
            log(f'Neither Gtk.StatusIcon nor AppIndicator3 are available ({e}) - no tray icon, '
                'but DEX Labs itself is unaffected.')
            return 0

    def build_menu(_icon=None):
        menu = Gtk.Menu()

        def add_item(label, handler):
            item = Gtk.MenuItem(label=label)
            item.connect('activate', handler)
            menu.append(item)
            return item

        add_item('Open DEX Labs', lambda *_a: open_url(f'http://localhost:{get_port()}'))
        add_item('Landing Page (site list)', lambda *_a: open_url(f'http://localhost:{get_landing_port()}'))
        add_item('Settings', lambda *_a: open_url(f'http://localhost:{get_port()}/#/settings'))
        menu.append(Gtk.SeparatorMenuItem())
        add_item('Console (view logs)', lambda *_a: open_console())
        add_item('Restart DEX Labs', lambda *_a: restart_dex_labs())
        menu.append(Gtk.SeparatorMenuItem())
        add_item('Exit (stop DEX Labs)', lambda *_a: (stop_dex_labs(), Gtk.main_quit()))

        menu.show_all()
        return menu

    icon_file = ICON_PATH if os.path.exists(ICON_PATH) else None

    if have_appindicator:
        indicator = AppIndicator3.Indicator.new(
            'dex-labs',
            icon_file or 'network-server',
            AppIndicator3.IndicatorCategory.APPLICATION_STATUS,
        )
        if icon_file:
            indicator.set_icon_theme_path(os.path.dirname(icon_file))
            indicator.set_icon(os.path.splitext(os.path.basename(icon_file))[0])
        indicator.set_status(AppIndicator3.IndicatorStatus.ACTIVE)
        indicator.set_title('DEX Labs')
        indicator.set_menu(build_menu())
    else:
        status_icon = Gtk.StatusIcon()
        if icon_file:
            status_icon.set_from_file(icon_file)
        else:
            status_icon.set_from_icon_name('network-server')
        status_icon.set_tooltip_text(f'DEX Labs - running on port {get_port()}')
        status_icon.set_visible(True)

        def on_activate(_icon):
            # Left click - just open the site, the quickest common action.
            open_url(f'http://localhost:{get_port()}')

        def on_popup_menu(icon, button, activate_time):
            menu = build_menu()
            menu.popup(None, None, Gtk.StatusIcon.position_menu, icon, button, activate_time)

        status_icon.connect('activate', on_activate)
        status_icon.connect('popup-menu', on_popup_menu)

    # If the DEX Labs server process this tray icon belongs to ever
    # dies unexpectedly (crash, killed outside our own stop.sh), quit
    # the tray too rather than leaving a zombie icon that opens a dead
    # page - checked every 5s, cheap and simple.
    def watch_server():
        pid = read_pid('server')
        if pid is not None and not is_running(pid):
            log('DEX Labs server process is no longer running - closing tray icon too.')
            Gtk.main_quit()
            return False
        return True

    GLib.timeout_add_seconds(5, watch_server)

    signal.signal(signal.SIGTERM, lambda *_a: Gtk.main_quit())
    signal.signal(signal.SIGINT, lambda *_a: Gtk.main_quit())

    Gtk.main()
    return 0


if __name__ == '__main__':
    sys.exit(main())
