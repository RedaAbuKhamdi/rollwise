import { baseConfig, exitOnError, listen, loadConfig } from "@rollwise/service-kit";
import { z } from "zod";
import { createGateway } from "./app.ts";

const gatewayConfig = baseConfig.extend({
  IDENTITY_URL: z.url(),
  ROOMS_URL: z.url(),
  ASSETS_URL: z.url(),
  GAME_URL: z.url(),
  /** Folder with the built front end. Unset during development, where Vite serves it. */
  WEB_ROOT: z.string().optional(),
});

async function main() {
  const config = loadConfig(gatewayConfig);
  const app = await createGateway({
    logLevel: config.LOG_LEVEL,
    webRoot: config.WEB_ROOT,
    services: {
      identity: config.IDENTITY_URL,
      rooms: config.ROOMS_URL,
      assets: config.ASSETS_URL,
      game: config.GAME_URL,
    },
  });
  await listen(app, config);
}

exitOnError(main());
