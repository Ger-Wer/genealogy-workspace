#!/usr/bin/env bash
set -euo pipefail

# Каноничный деплой портала tree.kuld.uk строго в /var/www/family-portal/dist (Caddy root)
PORTAL_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PORTAL_DIR"

npm run build

ssh amsterdam "rm -rf /tmp/portal_dist && mkdir -p /tmp/portal_dist"
scp -r dist/* amsterdam:/tmp/portal_dist/
ssh amsterdam "sudo rm -rf /var/www/family-portal/dist && sudo mkdir -p /var/www/family-portal/dist && sudo cp -r /tmp/portal_dist/* /var/www/family-portal/dist/ && sudo chown -R caddy:caddy /var/www/family-portal/dist && rm -rf /tmp/portal_dist"

LOCAL_SHA=$(shasum -a 256 dist/index.html | awk '{print $1}')
REMOTE_SHA=$(ssh amsterdam "sha256sum /var/www/family-portal/dist/index.html" | awk '{print $1}')

echo "LOCAL_SHA : $LOCAL_SHA"
echo "REMOTE_SHA: $REMOTE_SHA"
test "$LOCAL_SHA" = "$REMOTE_SHA"
curl -sI https://tree.kuld.uk | head -n 5
