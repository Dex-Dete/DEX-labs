#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
umask 077
exec >> .run/update.log 2>&1
trap 'rm -f .run/release.zip' EXIT
DEX_WAIT_IDLE=1 bash update.sh .run/release.zip <<< y
