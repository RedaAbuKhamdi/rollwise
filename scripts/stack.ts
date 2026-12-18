import { compose, loadEnv } from "./env.ts";

// Runs everything in Docker, exactly as in production. Extra arguments go to Docker Compose,
// for example `pnpm stack down` or `pnpm stack logs game`.
loadEnv();
const args = process.argv.slice(2);
compose(["deploy/compose.yaml"], ...(args.length > 0 ? args : ["up", "--build", "-d", "--wait"]));
if (args.length === 0) console.log("RollWise is running at http://localhost:8080");
