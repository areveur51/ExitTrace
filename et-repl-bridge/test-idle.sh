#!/bin/sh
# Idle-mode test for et-repl-bridge-entrypoint.sh. No Docker needed.
# Uses shell stubs named tailscale, tailscaled, containerboot and socat, placed first on PATH.
# Each stub records that it was called. The test fails if any stub is called.
# Usage: sh test-idle.sh [output-dir]
# Default output dir: ./idle-test-run beside this script. Creates files only; never deletes.

set -u
HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
EP="$HERE/et-repl-bridge-entrypoint.sh"
OUT="${1:-$HERE/idle-test-run}"
IDLE_LINE='et-repl-bridge: idle mode, tailscaled not started, no port bound'
REFUSE_LINE='et-repl-bridge: key present but join path not approved, staying idle, tailscaled not started'
FAILS=0

if [ -e "$OUT" ]; then
  echo "STOP: output dir $OUT already exists; pass a new output dir"
  exit 2
fi
mkdir -p "$OUT/stubs"
for s in tailscale tailscaled containerboot socat; do
  printf '#!/bin/sh\nprintf "%%s\\n" "$0" >> "%s/stub-called.log"\nexit 0\n' "$OUT" > "$OUT/stubs/$s"
  chmod 0755 "$OUT/stubs/$s"
done

note() { printf '%s\n' "$1"; }
check() {
  if [ "$2" -eq 0 ]; then note "PASS $1"; else note "FAIL $1"; FAILS=$((FAILS+1)); fi
}

run_case() {
  c="$1"; mode="$2"
  log="$OUT/$c.stdout.txt"
  if [ "$mode" = unset ]; then
    env -u TS_AUTHKEY PATH="$OUT/stubs:$PATH" sh "$EP" > "$log" 2> "$OUT/$c.stderr.txt" &
  elif [ "$mode" = empty ]; then
    env TS_AUTHKEY= PATH="$OUT/stubs:$PATH" sh "$EP" > "$log" 2> "$OUT/$c.stderr.txt" &
  else
    env TS_AUTHKEY=stub-not-a-real-key PATH="$OUT/stubs:$PATH" sh "$EP" > "$log" 2> "$OUT/$c.stderr.txt" &
  fi
  pid=$!
  sleep 3
  if kill -0 "$pid" 2>/dev/null; then alive=0; else alive=1; fi
  check "$c: entrypoint still running (sleeping) after 3 s" "$alive"
  # Children of the entrypoint, comm only, never full command lines.
  ps -o pid=,comm= --ppid "$pid" > "$OUT/$c.children.txt" 2>/dev/null
  bad_child=0
  for n in tailscale tailscaled containerboot socat; do
    if grep -q -w "$n" "$OUT/$c.children.txt"; then bad_child=1; fi
  done
  check "$c: no tailscale, tailscaled, containerboot or socat child process" "$bad_child"
  # Send TERM to the entrypoint only, before stopping its own sleep child.
  kids=$(ps -o pid= --ppid "$pid" 2>/dev/null)
  start=$(date +%s%3N)
  kill -TERM "$pid" 2>/dev/null
  i=0
  while [ "$i" -lt 20 ]; do
    state=$(ps -o stat= -p "$pid" 2>/dev/null)
    case "$state" in
      ''|Z*) break ;;
    esac
    sleep 0.1
    i=$((i+1))
  done
  state=$(ps -o stat= -p "$pid" 2>/dev/null)
  elapsed=$(( $(date +%s%3N) - start ))
  case "$state" in
    ''|Z*) prompt=0 ;;
    *) prompt=1; kill -KILL "$pid" 2>/dev/null ;;
  esac
  wait "$pid" 2>/dev/null
  rc=$?
  note "$c: TERM exit code $rc after $elapsed ms"
  check "$c: TERM makes entrypoint exit within 2 s" "$prompt"
  if [ "$rc" -eq 0 ]; then r=0; else r=1; fi
  check "$c: TERM exit code is 0" "$r"
  # Stop only this test's own leftover sleep child.
  for k in $kids; do
    if [ "$(ps -o comm= -p "$k" 2>/dev/null | tr -d ' ')" = sleep ]; then kill "$k" 2>/dev/null; fi
  done
}

note "et-repl-bridge idle test, $(date '+%F %T %Z')"
note "entrypoint sha256: $(sha256sum "$EP" | cut -d' ' -f1)"
note "test shell: $(readlink -f /bin/sh)"

run_case case1-unset unset
run_case case2-empty empty
run_case case3-present present

one_line_eq() {
  n=$(grep -c . "$1")
  [ "$n" -eq 1 ] && [ "$(cat "$1")" = "$2" ]
}
if one_line_eq "$OUT/case1-unset.stdout.txt" "$IDLE_LINE"; then r=0; else r=1; fi
check "case1-unset: stdout is exactly the one fixed idle line" "$r"
if one_line_eq "$OUT/case2-empty.stdout.txt" "$IDLE_LINE"; then r=0; else r=1; fi
check "case2-empty: stdout is exactly the one fixed idle line" "$r"
if one_line_eq "$OUT/case3-present.stdout.txt" "$REFUSE_LINE"; then r=0; else r=1; fi
check "case3-present: stdout is exactly the one fixed refusal line" "$r"

if [ -e "$OUT/stub-called.log" ]; then r=1; else r=0; fi
check "no tailscale, tailscaled, containerboot or socat stub was called" "$r"

hits=0
for p in 'login\.tailscale' 'https://' 'http://' 'tskey' 'stub-not-a-real-key' 'auth'; do
  h=$(cat "$OUT"/case*.stdout.txt "$OUT"/case*.stderr.txt | grep -c -i -e "$p")
  note "output hits for '$p': $h"
  hits=$((hits+h))
done
if [ "$hits" -eq 0 ]; then r=0; else r=1; fi
check "output has no login.tailscale, https://, http://, tskey, key value or auth string" "$r"

# Static check of the entrypoint, comments and the two fixed-line definitions excluded.
st=$(grep -v '^[[:space:]]*#' "$EP" | grep -v '^[[:space:]]*[A-Z_]*LINE=' | grep -c -E 'tailscaled|tailscale|containerboot|socat|printenv|https?://|login\.')
note "entrypoint code hits (tailscale, forwarder, env dump, URL): $st"
if [ "$st" -eq 0 ]; then r=0; else r=1; fi
check "entrypoint code starts no tailscale or forwarder, dumps no env, has no URL" "$r"

note "--- captured output ---"
for c in case1-unset case2-empty case3-present; do
  note "[$c stdout]"
  cat "$OUT/$c.stdout.txt"
  note "[$c stderr bytes: $(wc -c < "$OUT/$c.stderr.txt")]"
  note "[$c child processes]"
  cat "$OUT/$c.children.txt"
done
note "--- end captured output ---"
if [ "$FAILS" -eq 0 ]; then note "RESULT: PASS"; exit 0; else note "RESULT: FAIL ($FAILS)"; exit 1; fi
