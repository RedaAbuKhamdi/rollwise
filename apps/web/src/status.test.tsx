import { ErrorCode } from "@rollwise/contracts";
import { languages } from "@rollwise/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StatusView } from "./status.tsx";

const ignore = () => undefined;

describe("StatusView", () => {
  it("shows which service is down and offers a retry", () => {
    const html = renderToStaticMarkup(
      <StatusView
        onRetry={ignore}
        state={{
          kind: "loaded",
          data: {
            status: "degraded",
            services: [
              { name: "game", status: "down" },
              { name: "rooms", status: "up" },
            ],
          },
        }}
      />,
    );
    expect(html).toContain("1 party member is unconscious");
    expect(html).toContain("Game session");
    expect(html).toContain("<button");
  });

  it("explains when the server cannot be reached", () => {
    const html = renderToStaticMarkup(
      <StatusView onRetry={ignore} state={{ kind: "unreachable" }} />,
    );
    expect(html).toContain("Cannot reach the server");
  });
});

it("has an English text for every error code", () => {
  for (const code of ErrorCode.options)
    expect(languages.en.texts).toHaveProperty([`error.${code}`]);
});
