#!/usr/bin/env bash
# Assembles .php-site/ = the contents of public_html for PHP/FTP hosting:
#   static shop (apps/web/out, built with NEXT_OUTPUT=export) + .htaccess + api/ (PHP API, migrations, demo.sql).
# Usage: scripts/build-php-site.sh [demo.sql]
set -euo pipefail
cd "$(dirname "$0")/.."
out=.php-site
demo=${1:-}

[ -f apps/web/out/index.html ] || { echo "apps/web/out is missing. Run: NEXT_OUTPUT=export pnpm --filter @kracs/web build"; exit 1; }
node scripts/gen-php-schema.mjs >/dev/null

rm -rf "$out"
mkdir -p "$out/api"
cp -R apps/web/out/. "$out/"
cp deploy/php/.htaccess "$out/.htaccess"
cp apps/php-api/public/index.php apps/php-api/public/.htaccess apps/php-api/public/config.example.php "$out/api/"
cp -R apps/php-api/src "$out/api/src"
mkdir -p "$out/api/migrations"
for dir in apps/api/prisma/migrations/*/; do
  name=$(basename "$dir")
  mkdir -p "$out/api/migrations/$name"
  cp "$dir/migration.sql" "$out/api/migrations/$name/"
done
[ -n "$demo" ] && cp "$demo" "$out/api/demo.sql"
echo "$(git rev-parse --short HEAD 2>/dev/null || echo local)" > "$out/api/VERSION"

echo "PHP site written to $out/ ($(du -sh "$out" | cut -f1), $(find "$out" -type f | wc -l | tr -d ' ') files)"
