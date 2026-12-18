import { readdirSync } from "node:fs";
import { build } from "esbuild";

// Each service becomes one file, so its image contains no package manager or node_modules.
await Promise.all(
  readdirSync("services").map((name) =>
    build({
      entryPoints: [`services/${name}/src/main.ts`],
      outfile: `dist/${name}/main.cjs`,
      bundle: true,
      platform: "node",
      target: "node26",
      format: "cjs",
      sourcemap: true,
      external: ["pg-native"],
      logLevel: "warning",
    }),
  ),
);
