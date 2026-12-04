import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export function loadEnv() {
  const file = resolve(__dirname, "../../.env");
  try {
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = line.match(/^([^#=]+)=(.*)$/);
      if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
    }
  } catch {
    // The process environment is already populated in CI and Docker.
  }
}
