#!/bin/bash
# Usage: check-simulator.sh <App.app> <bundle id> [cookie the app must have kept]
# Opens the app twice in an iPhone simulator, saves screenshots and the log, and checks the cookie survived.
set -euo pipefail
app=$1 id=$2 cookie=${3:-}
mkdir -p shots
device=$(xcrun simctl list devices available -j | python3 -c '
import json, sys
found = [d for r, ds in json.load(sys.stdin)["devices"].items() if "iOS" in r for d in ds if d["name"].startswith("iPhone")]
print(found[-1]["udid"])')
xcrun simctl bootstatus "$device" -b
# Light mode is the harder case, because dogear is always dark.
xcrun simctl ui "$device" appearance light
xcrun simctl install "$device" "$app"
for run in first second; do
  xcrun simctl launch --terminate-running-process --stdout="$PWD/shots/$run.log" --stderr="$PWD/shots/$run.err" "$device" "$id"
  sleep 25
  xcrun simctl io "$device" screenshot "shots/$run.png"
done
cat shots/*.log shots/*.err | cut -c1-300 | tail -80
if [ -n "$cookie" ]; then
  data=$(xcrun simctl get_app_container "$device" "$id" data)
  grep -rqa "$cookie" "$data/Library" && echo "Cookie $cookie was kept." || { echo "Cookie $cookie is missing."; exit 1; }
fi
