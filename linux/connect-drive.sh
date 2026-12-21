#!/usr/bin/env bash
# Run on a Linux desktop with SSH access to a headless DEX Labs host.
set -euo pipefail
host="${1:?Provide your SSH host}"
remote="${2:?Provide your absolute DEX Labs path on the server}"
[[ "$host" =~ ^[[:alnum:]_.@-]+$ && "$host" != -* && "$remote" = /* && "$remote" != *"'"* ]] || exit 2
notify() { notify-send 'DEX Labs' "$1" || echo "$1"; }
trap 'notify "Drive could not connect. Check SSH and rclone, then retry."' ERR
ssh -T -o BatchMode=yes -o StrictHostKeyChecking=yes -o ExitOnForwardFailure=yes -o ConnectTimeout=10 \
  -L 127.0.0.1:53682:127.0.0.1:53682 "$host" "cd '$remote' && node lib/drive.js" |
while IFS= read -r line; do
  case "$line" in
    http://127.0.0.1:53682/auth\?state=*) xdg-open "$line" >/dev/null 2>&1 ;;
    'Drive connected.') notify 'Google Drive connected. The latest verified backup will sync automatically.' ;;
  esac
done
