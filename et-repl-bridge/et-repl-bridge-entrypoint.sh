#!/bin/sh
# et-repl-bridge entrypoint, draft r2. Idle mode only.
# - TS_AUTHKEY unset or empty: do not start tailscaled, log one fixed line, sleep forever.
# - TS_AUTHKEY set: the join path is not approved. Refuse: log one fixed line, do not join, sleep forever.
# Never prints a login URL or auth link. Never echoes env. Binds no port. Starts no forwarder.
# Does not read BRIDGE_DEST_HOST or BRIDGE_DEST_PORT; the destination is used only by a later approved mode.

# This script runs as PID 1 in the container; stop promptly on TERM or INT.
trap 'exit 0' TERM INT

IDLE_LINE='et-repl-bridge: idle mode, tailscaled not started, no port bound'
REFUSE_LINE='et-repl-bridge: key present but join path not approved, staying idle, tailscaled not started'

if [ -n "${TS_AUTHKEY:-}" ]; then
  printf '%s\n' "$REFUSE_LINE"
else
  printf '%s\n' "$IDLE_LINE"
fi

# Sleep forever. Background sleep plus wait lets the trap run promptly when this script is PID 1.
sleep infinity 2>/dev/null &
wait $!
while :; do
  sleep 3600 &
  wait $!
done
