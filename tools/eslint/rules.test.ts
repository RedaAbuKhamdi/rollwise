import path from "node:path";
import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { afterAll, describe, it } from "vitest";
import { boundaries } from "./boundaries.ts";
import { noHardcodedText } from "./no-hardcoded-text.ts";

Object.assign(RuleTester, { afterAll, describe, it });

const tester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});
const file = (name: string) => path.join(process.cwd(), name);

tester.run("no-hardcoded-text", noHardcodedText, {
  valid: [
    `<p>{t("home.title")}</p>`,
    `<p>{count} / 10</p>`,
    `<img className="logo" alt={t("logo")} />`,
    `<img alt="" />`,
    `<p>{kind === "ready" && <b>{name}</b>}</p>`,
  ],
  invalid: [
    `<p>Hello</p>`,
    `<p>{"Hello"}</p>`,
    "<p>{`Hello ${name}`}</p>",
    `<p>{ready ? "Yes" : t("no")}</p>`,
    `<p>¡Olé!</p>`,
    `<p>{ready && "Yes"}</p>`,
    `<p>{"Hello " + name}</p>`,
    `<input placeholder="Room code" />`,
    `<button aria-label={"Close"} />`,
  ].map((code) => ({ code, errors: [{ messageId: "text" }] })),
});

tester.run("boundaries", boundaries, {
  valid: [
    { filename: file("services/game/src/a.ts"), code: `import "./b.ts";` },
    { filename: file("services/game/src/deep/a.ts"), code: `import "../b.ts";` },
    { filename: file("services/game/src/a.ts"), code: `import "@rollwise/contracts";` },
    { filename: file("plugins/dice/server.ts"), code: `import "@rollwise/plugin-api";` },
  ],
  invalid: [
    {
      filename: file("services/game/src/a.ts"),
      code: `import "../../rooms/src/a.ts";`,
      errors: [{ messageId: "escape" }],
    },
    {
      filename: file("services/game/src/a.ts"),
      code: `import "@rollwise/rooms";`,
      errors: [{ messageId: "service" }],
    },
    {
      filename: file("plugins/dice/server.ts"),
      code: `export * from "@rollwise/service-kit";`,
      errors: [{ messageId: "plugin" }],
    },
    {
      filename: file("plugins/dice/server.ts"),
      code: `await import("../fog/server.ts");`,
      errors: [{ messageId: "escape" }],
    },
  ],
});
