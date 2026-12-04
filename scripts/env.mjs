// Shared by dev.mjs and setup-db.mjs: creates local env files on first run and loads the API env.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const apiEnv = path.join(root, "apps", "api", ".env");
const webEnv = path.join(root, "apps", "web", ".env.local");

const randomHex = (bytes = 32) => Buffer.from(crypto.getRandomValues(new Uint8Array(bytes))).toString("hex");

export function ensureEnv() {
  if (!existsSync(apiEnv)) {
    writeFileSync(
      apiEnv,
      [
        "# Local MySQL. Create the database first: CREATE DATABASE kracs;",
        "DATABASE_URL=mysql://root@127.0.0.1:3306/kracs",
        "PORT=4000",
        "WEB_ORIGIN=http://localhost:3000",
        `JWT_ACCESS_SECRET=${randomHex()}`,
        `JWT_REFRESH_SECRET=${randomHex()}`,
        `BANK_ENCRYPTION_KEY=${randomHex()}`,
        "NODE_ENV=development",
        "",
      ].join("\n"),
    );
  }
  if (!existsSync(webEnv)) {
    writeFileSync(webEnv, "API_INTERNAL_URL=http://127.0.0.1:4000\nNEXT_PUBLIC_API_URL=http://127.0.0.1:4000\n");
  }
  for (const line of readFileSync(apiEnv, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([^#=]+)=(.*)$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
  }
  if (!process.env.DATABASE_URL?.startsWith("mysql://")) {
    console.error(`DATABASE_URL in ${path.relative(root, apiEnv)} must be a mysql:// URL (the schema now targets MySQL).`);
    process.exit(1);
  }
}
