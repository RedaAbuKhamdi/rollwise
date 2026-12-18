import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { parseEnv } from "node:util";
import { readFileSync } from "node:fs";

const FILE = "deploy/.env";
const SECRETS = [
  "POSTGRES_PASSWORD",
  "IDENTITY_DB_PASSWORD",
  "ROOMS_DB_PASSWORD",
  "ASSETS_DB_PASSWORD",
  "GAME_DB_PASSWORD",
  "REDIS_PASSWORD",
];

/** Creates random local secrets on the first run. The file is never committed (SEC-14). */
export function loadEnv(): Record<string, string> {
  if (!existsSync(FILE)) {
    const lines = SECRETS.map((name) => `${name}=${randomBytes(24).toString("hex")}\n`);
    writeFileSync(FILE, lines.join(""), { mode: 0o600, flag: "wx" });
    console.log(`Created ${FILE} with random passwords.`);
  }
  const env = parseEnv(readFileSync(FILE, "utf8")) as Record<string, string>;
  const missing = SECRETS.filter((name) => !env[name]);
  if (missing.length > 0) throw new Error(`Missing in ${FILE}: ${missing.join(", ")}`);
  return env;
}

export function compose(files: string[], ...args: string[]) {
  const fileArgs = files.flatMap((file) => ["-f", file]);
  const result = spawnSync("docker", ["compose", "--env-file", FILE, ...fileArgs, ...args], {
    stdio: "inherit",
  });
  if (result.error) {
    console.error("Could not run Docker. Is it installed? See README.md.");
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}
