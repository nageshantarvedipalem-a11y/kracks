#!/usr/bin/env bash
# Server-side deploy. Run from the repo root on the server after the code is updated.
# Expects apps/api/.env and apps/web/.env.local to already exist on the server.
set -euo pipefail

cd "$(dirname "$0")/.."

for f in apps/api/.env apps/web/.env.local; do
  [ -f "$f" ] || { echo "Missing $f on server (see docs/DEPLOY.md)"; exit 1; }
done

corepack enable >/dev/null 2>&1 || true

echo "==> Installing dependencies"
# --prod=false: the build needs devDependencies (Nest CLI, Prisma, TypeScript)
corepack pnpm install --frozen-lockfile --prod=false

echo "==> Building"
corepack pnpm build

echo "==> Applying database migrations"
corepack pnpm --filter @kracs/api db:migrate

echo "==> Restarting app"
if pm2 describe kracs-api >/dev/null 2>&1; then
  pm2 reload ecosystem.config.cjs --update-env
else
  pm2 start ecosystem.config.cjs
fi
pm2 save

echo "==> Deployed $(git rev-parse --short HEAD)"
