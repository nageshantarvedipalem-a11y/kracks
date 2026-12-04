# Deploying to a Hostinger VPS

Pipeline: push to `main` → **CI** (tests + typecheck) → if green, **Deploy** SSHes into the VPS, pulls the commit, runs `scripts/deploy.sh` (install, build, `prisma migrate deploy`, PM2 reload), then smoke-tests the site.

Runtime layout on the server:

| Process | Port | Notes |
| --- | --- | --- |
| `kracs-web` (Next.js) | 3000 | Public, behind Nginx |
| `kracs-api` (NestJS) | 4000 | Web proxies `/api/v1/*` to it |
| PostgreSQL | 5432 | Required. Redis and Meilisearch are optional |

The Hostinger **MySQL** database is not used: the Prisma schema targets PostgreSQL.

## 1. One-time server setup (Ubuntu VPS, as root or sudo)

```bash
# Node 22 + PM2 + git + Nginx + PostgreSQL
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs git nginx postgresql
npm i -g pm2
corepack enable

# Database
sudo -u postgres psql -c "CREATE USER kracs WITH PASSWORD 'CHANGE_ME';"
sudo -u postgres psql -c "CREATE DATABASE kracs OWNER kracs;"

# Deploy user
adduser --disabled-password --gecos "" deploy
```

As the `deploy` user:

```bash
# Let the server read the repo: add ~/.ssh/id_ed25519.pub as a read-only Deploy key on GitHub
ssh-keygen -t ed25519 -N "" -f ~/.ssh/id_ed25519
cat ~/.ssh/id_ed25519.pub

git clone git@github.com:nageshantarvedipalem-a11y/kracks.git ~/kracks
cd ~/kracks
```

Create `apps/api/.env` (generate secrets with `openssl rand -hex 32`):

```
DATABASE_URL=postgresql://kracs:CHANGE_ME@127.0.0.1:5432/kracs?schema=public
PORT=4000
NODE_ENV=production
WEB_ORIGIN=https://marine-palegreen-cheetah-79.hostingersite.com
JWT_ACCESS_SECRET=<64 hex>
JWT_REFRESH_SECRET=<64 hex>
BANK_ENCRYPTION_KEY=<64 hex>
```

Create `apps/web/.env.local`:

```
API_INTERNAL_URL=http://127.0.0.1:4000
NEXT_PUBLIC_API_URL=https://marine-palegreen-cheetah-79.hostingersite.com
```

First deploy, optional demo data, and start PM2 on boot:

```bash
bash scripts/deploy.sh
corepack pnpm db:seed          # optional: demo shops and users
pm2 startup                    # run the command it prints (as root)
```

## 2. Nginx and HTTPS

`/etc/nginx/sites-available/kracs`:

```nginx
server {
  server_name marine-palegreen-cheetah-79.hostingersite.com;
  client_max_body_size 20m;

  location /uploads/ { proxy_pass http://127.0.0.1:4000; }
  location /socket.io/ {
    proxy_pass http://127.0.0.1:4000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
  }
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

```bash
ln -s /etc/nginx/sites-available/kracs /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
apt-get install -y certbot python3-certbot-nginx
certbot --nginx -d marine-palegreen-cheetah-79.hostingersite.com
```

Point the domain's **A record** at the VPS IP in hPanel → DNS.

## 3. GitHub secrets

Repo → Settings → Secrets and variables → Actions. Use a **separate** SSH key for GitHub Actions (its public key goes in the deploy user's `~/.ssh/authorized_keys`).

| Name | Kind | Value |
| --- | --- | --- |
| `SSH_HOST` | secret | VPS IP |
| `SSH_PORT` | secret | `22` (or your port) |
| `SSH_USER` | secret | `deploy` |
| `SSH_KEY` | secret | private key for that user |
| `APP_DIR` | secret | `/home/deploy/kracks` |
| `SITE_URL` | variable | `https://marine-palegreen-cheetah-79.hostingersite.com` |

The workflow uses the `production` environment, so you can add required reviewers there to gate deploys.

## Operating

- Logs: `pm2 logs kracs-api`, `pm2 logs kracs-web`
- Redeploy without a push: Actions → Deploy → Run workflow
- Roll back: revert the bad commit on `main` and push, or on the server run `git reset --hard <sha> && bash scripts/deploy.sh`
