import { spawn, type ChildProcess } from "node:child_process";
import { compose, loadEnv } from "./env.ts";

// Databases run in Docker; the services and the front end run here and reload on every change.
const secrets = loadEnv();
const ports = { identity: 3001, rooms: 3002, assets: 3003, game: 3004 };
const files = ["deploy/compose.yaml", "deploy/compose.dev.yaml"];

// If `pnpm stack` left the services running in Docker, they would hold the gateway's port
// and the page would talk to that older build instead of the code being edited.
compose(files, "stop", "gateway", ...Object.keys(ports));
compose(files, "up", "-d", "--wait", "postgres", "redis");

const children: ChildProcess[] = [];
let stopping = false;

function stop(code: number) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill("SIGTERM");
  process.exitCode = code;
}

function run(command: string, args: string[], env: Record<string, string>) {
  const child = spawn(command, args, { stdio: "inherit", env: { ...process.env, ...env } });
  child.on("error", (error) => {
    console.error(error.message);
    stop(1);
  });
  child.on("exit", (code) => {
    stop(code ?? 0);
  });
  children.push(child);
}

const runService = (name: string, env: Record<string, string>) => {
  run("node", ["--watch", "--watch-preserve-output", `services/${name}/src/main.ts`], env);
};

for (const [name, port] of Object.entries(ports)) {
  const password = secrets[`${name.toUpperCase()}_DB_PASSWORD`] ?? "";
  runService(name, {
    PORT: String(port),
    DATABASE_URL: `postgres://${name}:${password}@127.0.0.1:5432/rollwise`,
    REDIS_URL: `redis://:${secrets.REDIS_PASSWORD ?? ""}@127.0.0.1:6379`,
  });
}
runService("gateway", {
  PORT: "8080",
  ...Object.fromEntries(
    Object.entries(ports).map(([name, port]) => [
      `${name.toUpperCase()}_URL`,
      `http://127.0.0.1:${port}`,
    ]),
  ),
});
run("pnpm", ["--filter", "@rollwise/web", "dev"], {});

process.on("SIGINT", () => {
  stop(0);
});
process.on("SIGTERM", () => {
  stop(0);
});
console.log("Open http://localhost:5173. Press Ctrl+C to stop.");
