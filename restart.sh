#!/bin/bash
# DEX Labs - Restart (Linux). Used by the tray icon's "Restart DEX Labs"
# menu item, and fine to run by hand too.
set -eu
cd "$(dirname "${BASH_SOURCE[0]}")"
./stop.sh
sleep 1
./start.sh
