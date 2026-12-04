// Local development: migrates + seeds MySQL, then runs the API, worker and web app.
import { spawn } from "node:child_process";
import { ensureEnv, root } from "./env.mjs";

function run(command) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, { cwd: root, stdio: "inherit", shell: true, env: process.env });
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${command} exited ${code}`))));
  });
}

ensureEnv();
const pnpm = "corepack pnpm";
await run(`${pnpm} --filter @kracs/api exec prisma generate`);
await run(`${pnpm} --filter @kracs/api exec prisma migrate deploy`);
await run(`${pnpm} --filter @kracs/api db:seed`);

const children = [
  spawn(`${pnpm} --filter @kracs/api dev`, { cwd: root, stdio: "inherit", shell: true, env: process.env }),
  spawn(`${pnpm} --filter @kracs/api dev:worker`, { cwd: root, stdio: "inherit", shell: true, env: process.env }),
  spawn(`${pnpm} --filter @kracs/web dev`, { cwd: root, stdio: "inherit", shell: true, env: process.env }),
];

const stop = () => {
  for (const child of children) child.kill();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
