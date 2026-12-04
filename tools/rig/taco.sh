#!/bin/bash
# The rig with our own Grapevine server (server/ in this repo) instead of the upstream checkout. env.sh switches to it
# when there is no $GV checkout (or RIG_TACO=1). Same ports and archive id, so every launcher suite runs unchanged.
#   taco.sh start [K=V...] | stop | reset | broker
. "$(dirname "$0")/env.sh"
SRV="$HG/server"
LOG=/tmp/rig-taco.log
taco_stop() { for p in $(ps -eo pid,args | grep -E "node (index.js|test/broker.js)" | grep -v grep | awk '{print $1}'); do [ "$1" = all ] || ps -o args= -p "$p" | grep -q index.js && kill "$p" 2>/dev/null; done; sleep 0.5; }
taco_broker() { ps -eo args | grep -q "[n]ode test/broker.js 9001" || (cd "$SRV" && nohup node test/broker.js 9001 > /tmp/rig-mqtt.log 2>&1 < /dev/null &); }
taco_start() {
  [ -d "$SRV/node_modules/pg" ] || (cd "$SRV" && npm install --no-audit --no-fund >/dev/null 2>&1)
  taco_broker
  # the server must not keep this script's output open: callers (execFileSync in the suites) wait for it to close
  (cd "$SRV" && exec env GV_ARCHIVE_ID=rig-archive-a GV_SEED="${RIG_SEED:-0f1e2d3c4b5a69788796a5b4c3d2e1f00f1e2d3c4b5a69788796a5b4c3d2e1f0}" \
    GV_RELAYS=ws://127.0.0.1:9001 GV_SHARDS=2 POW_BITS=8 NEW_ACCOUNT_MS=0 GV_DIRECT_PORT=8787 GV_DIRECT_URL=ws://127.0.0.1:8787/gv \
    DATABASE_URL="$RIG_DB_URL" $( [ -n "$RIG_RELAY_ONLY" ] && echo GV_DIRECT_URL= ) "$@" nohup node index.js >> "$LOG" 2>&1 < /dev/null) > /dev/null 2>&1 < /dev/null &
  disown 2>/dev/null || true
  for i in $(seq 1 40); do rig_up http://127.0.0.1:8787/health && return 0; sleep 0.25; done; echo "[rig] our server did not start: see $LOG"; return 1
}
taco_reset() {
  taco_stop
  psql "$ADMIN_URL" -q -c "DROP SCHEMA IF EXISTS grapevine CASCADE; CREATE SCHEMA grapevine AUTHORIZATION grapevine_archive;" >/dev/null 2>&1
  : > "$LOG"; taco_start
}
case "$1" in
  start) shift; taco_stop; taco_start "$@" ;;
  stop) taco_stop ;;
  reset) taco_reset ;;
  broker) taco_broker ;;
  *) echo "usage: taco.sh start [K=V...] | stop | reset | broker"; exit 1 ;;
esac
