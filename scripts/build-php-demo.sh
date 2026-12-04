#!/usr/bin/env bash
# Builds demo.sql (the optional demo catalogue for the PHP site) from a freshly seeded MySQL database.
# Usage: scripts/build-php-demo.sh <mysql host> <port> <user> <password> <database> <out file>
# The demo admin account (published password in README) is removed: never ship it to a live site.
set -euo pipefail
host=$1 port=$2 user=$3 pass=$4 db=$5 out=$6
args=(-h "$host" -P "$port" -u "$user")
[ -n "$pass" ] && args+=("-p$pass")

admin=$(mysql "${args[@]}" -N "$db" -e "SELECT id FROM \`User\` WHERE email = 'admin@kracs.test'")
if [ -n "$admin" ]; then
  mysql "${args[@]}" "$db" -e "
    DELETE FROM \`AuditLog\` WHERE actorId = '$admin';
    DELETE FROM \`UserRole\` WHERE userId = '$admin';
    DELETE FROM \`User\` WHERE id = '$admin';"
fi

mysqldump "${args[@]}" --no-create-info --skip-triggers --complete-insert --no-tablespaces \
  --skip-comments --skip-add-locks --skip-disable-keys --set-gtid-purged=OFF \
  --ignore-table="$db._prisma_migrations" "$db" > "$out"
echo "Wrote $out ($(wc -c < "$out") bytes, $(grep -c '^INSERT' "$out") INSERT statements)"
