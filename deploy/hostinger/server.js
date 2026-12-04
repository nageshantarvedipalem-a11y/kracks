// Single-process entry for Hostinger Node.js hosting.
// The NestJS API listens on PORT and serves /api/v1, /uploads, /socket.io and /docs;
// every other request is handed to the Next.js shop in the same process.
const path = require("node:path");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");

const root = __dirname;
const envFile = path.join(root, ".env");
if (fs.existsSync(envFile) && typeof process.loadEnvFile === "function") process.loadEnvFile(envFile);

process.env.NODE_ENV = "production";
const port = process.env.PORT || 3000;

// The shop's server-side rendering calls the API over HTTP. With a numeric port that is this
// same process on loopback; otherwise (socket-based hosting) fall back to the public site URL.
if (!process.env.API_INTERNAL_URL) {
  process.env.API_INTERNAL_URL = /^\d+$/.test(String(port))
    ? `http://127.0.0.1:${port}`
    : process.env.SITE_URL || "";
}

if (process.env.RUN_MIGRATIONS !== "false") {
  console.log("Applying database migrations…");
  execFileSync(
    process.execPath,
    [require.resolve("prisma/build/index.js"), "migrate", "deploy", "--schema", path.join(root, "prisma", "schema.prisma")],
    { stdio: "inherit", env: process.env },
  );
}

const apiPaths = /^\/(api|uploads|socket\.io|docs)(\/|\?|$)/;

async function main() {
  const next = require("next");
  const web = next({ dev: false, dir: path.join(root, "web") });
  await web.prepare();
  const handle = web.getRequestHandler();

  const { createApp } = require("./api/dist/main.js");
  const app = await createApp({
    mount(nest) {
      nest.use((req, res, nextMiddleware) => (apiPaths.test(req.url) ? nextMiddleware() : handle(req, res)));
    },
  });
  await app.listen(port);
  console.log(`KRACS running on port ${port}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
