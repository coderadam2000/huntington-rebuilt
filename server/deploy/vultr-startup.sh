#!/bin/bash
# Taco Games: our own Grapevine server on a Vultr "Cloud Compute, Regular, $5" box (1 CPU, 1 GB, 25 GB, Ubuntu 24.04).
# Paste this whole file into Vultr's "Startup Script" box (Products > Orchestration > Scripts > Add, type "Boot"),
# then pick it when deploying the server. It runs once, as root, on the first boot, and takes about 5 minutes.
# Progress: /var/log/grapevine-setup.log   Result (send the GV_INFO line to Claude): /root/grapevine-info.txt
#
# Safe to run again by hand (bash vultr-startup.sh): every step is skipped when it is already done, and the server's
# key and database password are never replaced once made.
set -euo pipefail
exec >>/var/log/grapevine-setup.log 2>&1
echo "=== setup started $(date -u)"

OWNER="${GV_OWNER:-YOUR LAUNCHER NAME}"   # <- put your launcher name here: that account owns the server once it moves
[ "$OWNER" = "YOUR LAUNCHER NAME" ] && OWNER=""

REPO="https://github.com/coderadam2000/huntington-rebuilt.git"
main="${GV_REF:-server-transfer}"      # the branch the server is built on until it ships; later a release tag (e.g. r90) or main
APP=/opt/taco
ETC=/etc/grapevine
export DEBIAN_FRONTEND=noninteractive

# ---- address: <ip with dashes>.sslip.io gives a free https name, no domain needed ----
IP="$(curl -fsS -m 5 http://169.254.169.254/v1/interfaces/0/ipv4/address 2>/dev/null || curl -fsS -m 10 https://api.ipify.org)"
HOST="${GV_HOST:-${IP//./-}.sslip.io}"
echo "ip $IP host $HOST"

# ---- 1 GB of swap (the box has 1 GB of memory) ----
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  grep -q /swapfile /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# ---- packages: Node 22, Postgres, Caddy (https), firewall ----
apt-get update -q
apt-get install -y -q curl git ufw postgresql debian-keyring debian-archive-keyring apt-transport-https gnupg unattended-upgrades
if ! command -v node >/dev/null || ! node -v | grep -q '^v22'; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y -q nodejs
fi
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -q && apt-get install -y -q caddy
fi
ufw allow OpenSSH >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null; ufw --force enable >/dev/null

# ---- secrets (made once, kept forever; never in the repository) ----
mkdir -p "$ETC"; chmod 700 "$ETC"
[ -f "$ETC/seed" ] || { head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$ETC/seed"; chmod 600 "$ETC/seed"; }
[ -f "$ETC/archive" ] || { echo "grapevine-t-$(head -c 6 /dev/urandom | od -An -tx1 | tr -d ' \n')" > "$ETC/archive"; }
[ -f "$ETC/dbpass" ] || { head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$ETC/dbpass"; chmod 600 "$ETC/dbpass"; }

# ---- database ----
systemctl enable --now postgresql
DBPASS="$(cat "$ETC/dbpass")"
su postgres -c "psql -tAc \"SELECT 1 FROM pg_roles WHERE rolname='grapevine'\"" | grep -q 1 || su postgres -c "psql -qc \"CREATE ROLE grapevine LOGIN PASSWORD '$DBPASS'\""
su postgres -c "psql -tAc \"SELECT 1 FROM pg_database WHERE datname='grapevine'\"" | grep -q 1 || su postgres -c "createdb -O grapevine grapevine"

# ---- the code (only the server and the relay library it shares with the launcher) ----
id grapevine >/dev/null 2>&1 || useradd --system --home "$APP" --shell /usr/sbin/nologin grapevine
if [ ! -d "$APP/.git" ]; then
  git clone --filter=blob:none --sparse "$REPO" "$APP"
  git -C "$APP" sparse-checkout set server gv/vendor
fi
git -C "$APP" fetch -q --tags origin && git -C "$APP" checkout -q "$REF" && { git -C "$APP" pull -q --ff-only 2>/dev/null || true; }
(cd "$APP/server" && npm ci --omit=dev --no-audit --no-fund)
chown -R grapevine:grapevine "$APP"

cat > "$ETC/env" <<EOF
DATABASE_URL=postgres://grapevine:$DBPASS@127.0.0.1:5432/grapevine
GV_ARCHIVE_ID=$(cat "$ETC/archive")
GV_SEED_FILE=$ETC/seed
GV_SHARDS=4
GV_DIRECT_PORT=8787
GV_DIRECT_URL=wss://$HOST/gv
GV_PUBLIC_HOST=$HOST
GV_OWNER=$OWNER
# the old server, so players can move from it (Account tab: Move to the new server)
GV_OLD_ARCHIVE=grapevine-a-f9c20eec06f3
GV_OLD_PUB=114bee3b10b7d63870478007f5008b1dc5230389e4f5ad0786ef68b86a408ba0
EOF
chmod 640 "$ETC/env"; chown root:grapevine "$ETC" "$ETC/env" "$ETC/seed"; chmod 750 "$ETC"; chmod 640 "$ETC/seed"

cat > /etc/systemd/system/grapevine.service <<EOF
[Unit]
Description=Taco Games Grapevine server
After=network-online.target postgresql.service
Wants=network-online.target

[Service]
User=grapevine
WorkingDirectory=$APP/server
EnvironmentFile=$ETC/env
ExecStart=/usr/bin/node index.js
Restart=always
RestartSec=3
MemoryMax=600M
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload && systemctl enable grapevine && systemctl restart grapevine

# ---- https: Caddy gets a certificate for $HOST and passes everything to the server ----
cat > /etc/caddy/Caddyfile <<EOF
$HOST {
  encode gzip
  reverse_proxy 127.0.0.1:8787
}
EOF
systemctl enable caddy && systemctl reload caddy || systemctl restart caddy

# ---- nightly database backup, kept 14 days (Vultr's own backups are the copy that survives losing the box) ----
mkdir -p /var/backups/grapevine && chown postgres /var/backups/grapevine
cat > /etc/cron.daily/grapevine-backup <<'EOF'
#!/bin/sh
su postgres -c "pg_dump grapevine | gzip > /var/backups/grapevine/grapevine-$(date +%F).sql.gz"
find /var/backups/grapevine -name 'grapevine-*.sql.gz' -mtime +14 -delete
EOF
chmod 755 /etc/cron.daily/grapevine-backup

# ---- updating later: grapevine-update r91 ----
cat > /usr/local/bin/grapevine-update <<EOF
#!/bin/bash
set -e
git -C $APP fetch -q --tags origin && git -C $APP checkout -q "\${1:-main}" && { git -C $APP pull -q --ff-only 2>/dev/null || true; }
(cd $APP/server && npm ci --omit=dev --no-audit --no-fund)
chown -R grapevine:grapevine $APP
systemctl restart grapevine && sleep 3 && curl -fsS http://127.0.0.1:8787/health && echo
EOF
chmod 755 /usr/local/bin/grapevine-update

# ---- tell the owner what to send back ----
for i in $(seq 1 30); do curl -fsS -m 2 http://127.0.0.1:8787/health >/dev/null 2>&1 && break; sleep 2; done
PUB="$(curl -fsS -m 3 http://127.0.0.1:8787/info 2>/dev/null | sed -n 's/.*"pub":"\([0-9a-f]*\)".*/\1/p')"
cat > /root/grapevine-info.txt <<EOF
Grapevine server is set up.
Send this line to Claude:
GV_INFO archive=$(cat "$ETC/archive") pub=$PUB host=$HOST

Health: https://$HOST/health    Info: https://$HOST/info
Logs:   journalctl -u grapevine -f
Update: grapevine-update <release tag>
EOF
echo "=== setup finished $(date -u)"; cat /root/grapevine-info.txt
