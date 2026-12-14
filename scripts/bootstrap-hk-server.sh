#!/usr/bin/env bash
# One-shot idempotent provisioning script for HK 4C8G Ubuntu server (bobochess.top)
set -euo pipefail

APP_DIR="/opt/bobochess"
BACKUP_DIR="/opt/bobochess/backups"

echo "[1/5] Updating apt & installing base utilities..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq ca-certificates curl gnupg ufw python3 tar unzip

echo "[2/5] Installing Docker Engine & Docker Compose plugin (if needed)..."
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
  systemctl enable --now docker
else
  echo "  Docker already installed: $(docker --version)"
fi

echo "[3/5] Configuring UFW firewall (22/80/443 only)..."
ufw allow 22/tcp >/dev/null 2>&1 || true
ufw allow 80/tcp >/dev/null 2>&1 || true
ufw allow 443/tcp >/dev/null 2>&1 || true
ufw allow 443/udp >/dev/null 2>&1 || true
ufw --force enable >/dev/null 2>&1 || true

echo "[4/5] Creating persistent directories ($APP_DIR)..."
mkdir -p "$APP_DIR/dist" "$APP_DIR/server/data/telemetry" "$BACKUP_DIR"

echo "[5/5] Installing daily 03:30 automated player-data backup cron (14-day retention)..."
cat >/usr/local/bin/bobochess-backup.sh <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
STAMP=$(date +%Y%m%d_%H%M%S)
mkdir -p /opt/bobochess/backups
tar -czf "/opt/bobochess/backups/data_${STAMP}.tar.gz" -C /opt/bobochess/server data
find /opt/bobochess/backups -name "data_*.tar.gz" -mtime +14 -delete
EOF
chmod +x /usr/local/bin/bobochess-backup.sh
(crontab -l 2>/dev/null | grep -v bobochess-backup.sh; echo "30 3 * * * /usr/local/bin/bobochess-backup.sh") | crontab -

echo "[OK] HK 4C8G server provisioned cleanly! Ready for Docker Compose deploy."
docker --version
docker compose version
free -h
