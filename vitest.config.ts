import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["{apps,packages,services,plugins,tools}/**/*.test.{ts,tsx}"],
  },
});
