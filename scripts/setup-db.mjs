// Applies migrations and seeds demo data into the MySQL database named by DATABASE_URL.
import { spawn } from "node:child_process";
import { ensureEnv, root } from "./env.mjs";

function run(command) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, { cwd: root, stdio: "inherit", shell: true, env: process.env });
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${command} exited ${code}`))));
  });
}

ensureEnv();
await run("corepack pnpm --filter @kracs/api exec prisma generate");
await run("corepack pnpm --filter @kracs/api exec prisma migrate deploy");
await run("corepack pnpm --filter @kracs/api db:seed");
console.log("Database is migrated and seeded.");
