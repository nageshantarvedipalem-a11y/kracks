#!/usr/bin/env bash
# Uploads a built site folder to FTP hosting with lftp.
# Env: FTP_SERVER, FTP_USERNAME, FTP_PASSWORD, optional FTP_SERVER_DIR (auto-detected when empty), FTP_PORT.
# Usage: scripts/ftp-deploy.sh <site folder>
set -euo pipefail
site=${1:?site folder}
host="${FTP_SERVER#ftp://}"; host="${host#ftps://}"; host="${host%/}"
port=${FTP_PORT:-21}

rc=$(mktemp)
cat > "$rc" <<EOF
set ftp:ssl-allow ${FTP_SSL:-true}
set ssl:verify-certificate false
set ftp:passive-mode true
set net:max-retries 3
set net:reconnect-interval-base 5
set net:timeout 30
set xfer:clobber on
EOF
export LFTP_PASSWORD="$FTP_PASSWORD"
# One command per connection; a failing command makes lftp exit non-zero.
ftp() { lftp --env-password -u "$FTP_USERNAME" -p "$port" -e "source $rc; $1 || exit 1; bye" "$host"; }

ftp "pwd" > /dev/null
dir="${FTP_SERVER_DIR:-}"
if [ -z "$dir" ]; then
  # Either the FTP root is the site's folder already, or it contains public_html/.
  if ftp "cls -1 public_html/" > /dev/null 2>&1; then dir="public_html"; else dir="."; fi
fi
echo "Uploading $site to FTP folder: $dir"

# Build assets have hashed names: mirror _next with --delete so old chunks are removed.
ftp "mirror -R --delete --parallel=4 --no-perms $site/_next $dir/_next"
# Everything else: upload only, never delete (keeps uploads/, .migrated and any files added on the server).
ftp "mirror -R --parallel=4 --no-perms --exclude-glob _next/ --exclude-glob api/.migrated $site $dir"
# Hostinger's "Coming soon" placeholder (default.php) can be shown instead of the shop by some browsers
# and caches. Remove it, but only if it really is the placeholder.
placeholder=$(mktemp)
if ftp "get $dir/default.php -o $placeholder" > /dev/null 2>&1 && grep -qiE "coming soon|hostinger" "$placeholder"; then
  ftp "rm $dir/default.php" && echo "Removed Hostinger's placeholder default.php."
fi
rm -f "$rc" "$placeholder"
echo "Upload finished."
