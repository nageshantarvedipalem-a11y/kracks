import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(new URL("../apps/api/package.json", import.meta.url));
const embedded = await import(pathToFileURL(require.resolve("embedded-postgres")).href);
const EmbeddedPostgres = embedded.default;
const dataDir = path.join(root, ".data", "pg");
if (!existsSync(path.join(dataDir, "PG_VERSION"))) {
  console.error("Run node scripts/setup-db.mjs first.");
  process.exit(1);
}
const pg = new EmbeddedPostgres({ databaseDir: dataDir, user: "kracs", password: "kracs", port: 5433, persistent: true });
await pg.start();
console.log("PostgreSQL listening on 127.0.0.1:5433");
setInterval(() => undefined, 60_000);
