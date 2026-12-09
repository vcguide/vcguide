#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# VC Guide — Automated VPS Setup for https://vcguide.com.br,
# https://grafana.vcguide.com.br, and Legacy Domain Migration Screen.
#
# Usage on the VPS (after DNS A/CNAME records propagate to the VPS IP):
#   sudo bash infra/scripts/setup-vcguide-https.sh [certbot-email]
# =============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
CERTBOT_EMAIL="${1:-${CERTBOT_EMAIL:-contato@vcguide.com.br}}"
APP_DOMAIN="${APP_DOMAIN:-vcguide.com.br}"
GRAFANA_DOMAIN="${GRAFANA_DOMAIN:-grafana.vcguide.com.br}"

LEGACY_DIR="/var/www/vcguide-legacy"
NGINX_AVAIL="/etc/nginx/sites-available"
NGINX_ENABLED="/etc/nginx/sites-enabled"

echo ">>> [1/5] Installing legacy domain notice page to ${LEGACY_DIR}..."
mkdir -p "${LEGACY_DIR}"
cp "${PROJECT_DIR}/infra/nginx/legacy-domain-notice.html" "${LEGACY_DIR}/legacy-domain-notice.html"
chmod 644 "${LEGACY_DIR}/legacy-domain-notice.html"

echo ">>> [2/5] Installing Host Nginx vhosts..."
cp "${PROJECT_DIR}/infra/nginx/host-vcguide.conf" "${NGINX_AVAIL}/vcguide.com.br.conf"
cp "${PROJECT_DIR}/infra/nginx/host-grafana.vcguide.conf" "${NGINX_AVAIL}/grafana.vcguide.com.br.conf"
cp "${PROJECT_DIR}/infra/nginx/host-legacy-domains.conf" "${NGINX_AVAIL}/vcguide-legacy-domains.conf"

ln -sfn "${NGINX_AVAIL}/vcguide.com.br.conf" "${NGINX_ENABLED}/vcguide.com.br.conf"
ln -sfn "${NGINX_AVAIL}/grafana.vcguide.com.br.conf" "${NGINX_ENABLED}/grafana.vcguide.com.br.conf"
ln -sfn "${NGINX_AVAIL}/vcguide-legacy-domains.conf" "${NGINX_ENABLED}/vcguide-legacy-domains.conf"

# Disable previous legacy vhosts if they still exist in sites-enabled
rm -f "${NGINX_ENABLED}/gta6maps" "${NGINX_ENABLED}/grafana.gta6maps" \
      "${NGINX_ENABLED}/host-gta6maps.conf" "${NGINX_ENABLED}/host-grafana.gta6maps.conf" || true

nginx -t
systemctl reload nginx

echo ">>> [3/5] Issuing/renewing Let's Encrypt HTTPS certificates via Certbot..."
if command -v certbot >/dev/null 2>&1; then
  certbot --nginx --non-interactive --agree-tos --email "${CERTBOT_EMAIL}" \
    --redirect --hsts -d "${APP_DOMAIN}" -d "www.${APP_DOMAIN}"

  certbot --nginx --non-interactive --agree-tos --email "${CERTBOT_EMAIL}" \
    --redirect --hsts -d "${GRAFANA_DOMAIN}"
else
  echo "WARNING: certbot not found. Install python3-certbot-nginx and rerun."
fi

nginx -t
systemctl reload nginx

echo ">>> [4/5] Rebuilding & starting VC Guide Docker stack..."
cd "${PROJECT_DIR}"

upsert_env() {
  local key="$1"
  local val="$2"
  local file="${PROJECT_DIR}/.env"
  if grep -qE "^${key}=" "${file}"; then
    sed -i "s|^${key}=.*|${key}=${val}|" "${file}"
  else
    printf '%s=%s\n' "${key}" "${val}" >> "${file}"
  fi
}

if [ -f "${PROJECT_DIR}/.env" ]; then
  upsert_env "NEXT_PUBLIC_APP_URL" "https://${APP_DOMAIN}"
  upsert_env "NEXT_PUBLIC_API_URL" "https://${APP_DOMAIN}"
  upsert_env "CORS_ORIGIN" "https://${APP_DOMAIN},https://www.${APP_DOMAIN},http://localhost:3000,http://localhost:3400"
  upsert_env "GRAFANA_ROOT_URL" "https://${GRAFANA_DOMAIN}"
  upsert_env "GRAFANA_DOMAIN" "${GRAFANA_DOMAIN}"
  upsert_env "TRUST_PROXY" "2"
fi

export NEXT_PUBLIC_APP_URL="https://${APP_DOMAIN}"
export NEXT_PUBLIC_API_URL="https://${APP_DOMAIN}"
docker compose up -d --build --remove-orphans

echo ">>> [5/5] Verifying endpoints..."
curl -fsS -I "https://${APP_DOMAIN}/robots.txt" | head -n 5 || true
curl -fsS -I "https://${GRAFANA_DOMAIN}/api/health" | head -n 5 || true
echo "Done! https://${APP_DOMAIN} and https://${GRAFANA_DOMAIN} are configured."
