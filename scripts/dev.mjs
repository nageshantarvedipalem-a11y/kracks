import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(new URL("../apps/api/package.json", import.meta.url));
const embedded = await import(pathToFileURL(require.resolve("embedded-postgres")).href);
const EmbeddedPostgres = embedded.default;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const apiDir = path.join(root, "apps", "api");
const dataDir = path.join(root, ".data", "pg");

function randomHex(bytes = 32) {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(bytes))).toString("hex");
}

function ensureEnv() {
  const apiEnv = path.join(apiDir, ".env");
  const webEnv = path.join(root, "apps", "web", ".env.local");
  if (!existsSync(apiEnv)) {
    const access = randomHex();
    const refresh = randomHex();
    const bank = randomHex();
    writeFileSync(
      apiEnv,
      [
        "DATABASE_URL=postgresql://kracs:kracs@127.0.0.1:5433/kracs?schema=public",
        "PORT=4000",
        "WEB_ORIGIN=http://localhost:3000",
        `JWT_ACCESS_SECRET=${access}`,
        `JWT_REFRESH_SECRET=${refresh}`,
        `BANK_ENCRYPTION_KEY=${bank}`,
        "NODE_ENV=development",
        "",
      ].join("\n"),
    );
  }
  if (!existsSync(webEnv)) {
    writeFileSync(webEnv, "API_INTERNAL_URL=http://127.0.0.1:4000\nNEXT_PUBLIC_API_URL=http://127.0.0.1:4000\n");
  }
  const text = readFileSync(apiEnv, "utf8");
  for (const line of text.split("\n")) {
    const match = line.match(/^([^#=]+)=(.*)$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
  }
}

async function ensureDatabase() {
  mkdirSync(dataDir, { recursive: true });
  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: "kracs",
    password: "kracs",
    port: 5433,
    persistent: true,
  });
  if (!existsSync(path.join(dataDir, "PG_VERSION"))) {
    await pg.initialise();
  }
  await pg.start();
  try {
    await pg.createDatabase("kracs");
  } catch {
    // Database already exists.
  }
  console.log("PostgreSQL is ready on 127.0.0.1:5433");
  return pg;
}

function run(command, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, stdio: "inherit", shell: true, env: process.env });
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${command} ${args.join(" ")} exited ${code}`))));
  });
}

ensureEnv();
const pg = await ensureDatabase();
const pnpm = "corepack pnpm";
await run(pnpm, ["--filter", "@kracs/api", "exec", "prisma", "generate"], root);
const migrationDir = path.join(apiDir, "prisma", "migrations", "20261111000000_init");
if (!existsSync(path.join(migrationDir, "migration.sql"))) {
  mkdirSync(migrationDir, { recursive: true });
  const diff = spawn(pnpm, ["--filter", "@kracs/api", "exec", "prisma", "migrate", "diff", "--from-empty", "--to-schema-datamodel", "prisma/schema.prisma", "--script"], {
    cwd: root,
    shell: true,
    env: process.env,
  });
  let sql = "";
  diff.stdout.on("data", (chunk) => {
    sql += chunk.toString();
  });
  diff.stderr.on("data", (chunk) => process.stderr.write(chunk));
  await new Promise((resolve, reject) => {
    diff.on("exit", (code) => (code === 0 ? resolve() : reject(new Error("prisma migrate diff failed"))));
  });
  sql += `
ALTER TABLE "Inventory" ADD CONSTRAINT "inventory_non_negative" CHECK ("onHand" >= 0 AND "reserved" >= 0 AND "reserved" <= "onHand");
ALTER TABLE "CartItem" ADD CONSTRAINT "cart_qty_positive" CHECK (quantity > 0);
ALTER TABLE "Order" ADD CONSTRAINT "order_amounts_non_negative" CHECK ("grandTotalPaise" >= 0 AND "subtotalPaise" >= 0);
`;
  writeFileSync(path.join(migrationDir, "migration.sql"), sql);
}
await run(pnpm, ["--filter", "@kracs/api", "exec", "prisma", "migrate", "deploy"], root);
await run(pnpm, ["--filter", "@kracs/api", "db:seed"], root);

const children = [
  spawn(pnpm, ["--filter", "@kracs/api", "dev"], { cwd: root, stdio: "inherit", shell: true, env: process.env }),
  spawn(pnpm, ["--filter", "@kracs/api", "dev:worker"], { cwd: root, stdio: "inherit", shell: true, env: process.env }),
  spawn(pnpm, ["--filter", "@kracs/web", "dev"], { cwd: root, stdio: "inherit", shell: true, env: process.env }),
];

const stop = async () => {
  for (const child of children) child.kill();
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
