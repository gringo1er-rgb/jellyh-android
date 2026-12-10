#!/usr/bin/env bash
set -euo pipefail
adb="${ANDROID_HOME:-/opt/android-sdk}/platform-tools/adb"
serial=${JELLYH_EMULATOR:-emulator-5564}
d=($adb -s "$serial")
[[ "$serial" == emulator-* && $("${d[@]}" shell getprop ro.kernel.qemu | tr -d '\r') == 1 ]]
"${d[@]}" shell pm clear app.jellyh.android
"${d[@]}" shell am start -W -n app.jellyh.android/.JellyHActivity
pid=$("${d[@]}" shell pidof app.jellyh.android | tr -d '\r')
"${d[@]}" forward tcp:18805 "localabstract:webview_devtools_remote_$pid"
exec node "$@"
