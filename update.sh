#!/bin/bash
# Manual update from a trusted Linux ZIP. Keep runtime data outside the overlay.
set -eu
ZIPPATH="${1:-}"
if [[ -n "$ZIPPATH" && "$ZIPPATH" != /* ]]; then ZIPPATH="$PWD/$ZIPPATH"; fi
cd "$(dirname "${BASH_SOURCE[0]}")"
# shellcheck source=linux/common.sh
source "$(pwd)/linux/common.sh"

echo "============================================"
echo "  DEX Labs - Update"
echo "============================================"
echo

if [ -z "$ZIPPATH" ]; then
  echo "Usage: ./update.sh /path/to/DEX-Labs-vX_Y_Z.zip"
  exit 1
fi
if [ ! -f "$ZIPPATH" ]; then
  echo "[ERROR] File not found: $ZIPPATH"
  exit 1
fi
if ! command -v unzip >/dev/null 2>&1; then
  echo "[ERROR] The 'unzip' command isn't installed. Install it first: sudo dnf install unzip"
  exit 1
fi

CURRENTVER="$(node -p 'require("./package.json").version')"

EXTRACT_TMP="$(mktemp -d)"
cleanup_tmp() { rm -rf "$EXTRACT_TMP"; }
trap cleanup_tmp EXIT

echo "Extracting update..."
if ! unzip -q "$ZIPPATH" -d "$EXTRACT_TMP"; then
  echo "[ERROR] Could not extract the update zip."
  exit 1
fi

if [ ! -f "$EXTRACT_TMP/package.json" ]; then
  echo "[ERROR] That doesn't look like a DEX Labs update - no package.json found at the zip root."
  exit 1
fi
for required in start.sh stop.sh linux/common.sh server.js package-lock.json; do
  [[ -f "$EXTRACT_TMP/$required" ]] || { echo "Incomplete Linux update"; exit 1; }
done
NEWVER="$(node -p 'require(process.argv[1]).version' "$EXTRACT_TMP/package.json")"
echo "Installed $CURRENTVER, selected $NEWVER"
IS_NEWER="$(node -e '
  const [a,b] = process.argv.slice(1);
  const valid = /^\d+\.\d+\.\d+$/;
  if (!valid.test(a) || !valid.test(b)) process.exit(1);
  const previous = b.split(".").map(Number);
  const diff = a.split(".").map((n,i) => Number(n) - previous[i]).find(Boolean);
  console.log(diff > 0 ? "yes" : "no");
' "$NEWVER" "$CURRENTVER")"
if [ "$IS_NEWER" != "yes" ]; then
  echo "[CANCELLED] The selected update ($NEWVER) is not newer than what's currently installed ($CURRENTVER)."
  exit 1
fi

read -r -p "This will back up your data, then update the app and restart the server. Continue? [y/N] " CONFIRM
case "$CONFIRM" in
  [yY]|[yY][eE][sS]) ;;
  *) echo "Cancelled."; exit 1 ;;
esac

echo
if find "$EXTRACT_TMP" -type l -print -quit | grep -q .; then
  echo "Links are unsupported in Linux update packages."
  exit 1
fi
echo "Preparing dependencies before stopping the server..."
(cd "$EXTRACT_TMP" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund)
if [[ "${DEX_WAIT_IDLE:-}" == 1 ]]; then
  echo waiting > .run/update-ready
  for _ in {1..100}; do
    [[ -f .run/update-ready ]] || exit 1
    [[ $(<.run/update-ready) == go ]] && break
    sleep 0.1
  done
  [[ $(<.run/update-ready) == go ]] || exit 1
  rm -f .run/update-ready
fi
echo "Stopping the server if it's running..."
"$APP_ROOT/stop.sh" >/dev/null 2>&1

TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_DIR="$APP_ROOT/backups/backup-$TIMESTAMP"
echo "Backing up your data to $BACKUP_DIR ..."
mkdir -p "$BACKUP_DIR"
for folder in data uploads uploads-airdrop; do
  if [ -d "$APP_ROOT/$folder" ]; then
    cp -a "$APP_ROOT/$folder" "$BACKUP_DIR/$folder"
  fi
done
if [ -d "$APP_ROOT/landing-page/data" ]; then
  cp -a "$APP_ROOT/landing-page/data" "$BACKUP_DIR/landing-page-data"
fi
echo "[OK] Backed up data/uploads to: $BACKUP_DIR"

# Parse the entire overlay and restart before it replaces this script.
{
echo "Applying update..."
# Copy only application files, including dotfiles. Do not replace live data.
copy_code() {
  local item relative
  for item in "$1"/*; do
    relative="${item#"$EXTRACT_TMP"/}"
    case "$relative" in
      .git|.env*|data|uploads|uploads-airdrop|downloads-youtube|backups|node_modules|.run|logs.txt|landing-page/data|landing-page/logs.txt) continue ;;
    esac
    if [[ -d "$item" ]]; then
      mkdir -p "$APP_ROOT/$relative"
      copy_code "$item"
    else
      cp -p "$item" "$APP_ROOT/$relative"
    fi
  done
}
shopt -s dotglob nullglob
copy_code "$EXTRACT_TMP"

chmod +x "$APP_ROOT"/*.sh "$APP_ROOT/linux"/*.sh "$APP_ROOT/tray.py" 2>/dev/null

echo
if [[ -d node_modules ]]; then mv node_modules "$BACKUP_DIR/node_modules"; fi
mv "$EXTRACT_TMP/node_modules" node_modules

echo
echo "Restarting DEX Labs..."
"$APP_ROOT/start.sh"

echo
echo "============================================"
echo "  Update complete - now running v$NEWVER"
echo "  Backup kept at: $BACKUP_DIR"
echo "============================================"
}
