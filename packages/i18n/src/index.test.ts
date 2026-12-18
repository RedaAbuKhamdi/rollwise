import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createTranslator, languages, pickLanguage } from "./index.ts";

const PLURAL = /_(zero|one|two|few|many|other)$/;
const base = (key: string) => key.replace(PLURAL, "");
const placeholders = (text: string) => [...text.matchAll(/{{(.*?)}}/g)].map((m) => m[1]).sort();

describe("localization files", () => {
  it("registers every file in locales/", () => {
    const files = readdirSync(new URL("../locales", import.meta.url));
    expect(files.sort()).toEqual(
      Object.keys(languages)
        .map((code) => `${code}.json`)
        .sort(),
    );
  });

  const english = new Map(Object.entries(languages.en.texts).map(([k, v]) => [base(k), v]));

  it.each(Object.entries(languages))("%s has only known keys and matching values", (_, lang) => {
    for (const [key, text] of Object.entries(lang.texts)) {
      const original = english.get(base(key));
      expect(original, `unknown key ${key}`).toBeDefined();
      expect(text.trim(), `empty text ${key}`).not.toBe("");
      expect(placeholders(text), key).toEqual(placeholders(original ?? ""));
    }
  });
});

describe("createTranslator", () => {
  const t = createTranslator("en");

  it("looks up a text", () => {
    expect(t("app.tagline")).toBe("Every move, well played.");
  });

  it("rejects a key that is missing from en.json during the type check", () => {
    // If unknown keys were ever accepted, this comment itself would fail `pnpm typecheck`.
    // @ts-expect-error -- deliberately unknown key
    expect(t("no.such.key")).toBe("no.such.key");
  });

  it("uses plural forms and values", () => {
    expect(t("status.degraded", { count: 1 })).toMatch(/^1 party member is/);
    expect(t("status.degraded", { count: 3 })).toMatch(/^3 party members are/);
  });
});

describe("pickLanguage", () => {
  it("matches regional variants and falls back to English", () => {
    expect(pickLanguage(["en-GB"])).toBe("en");
    expect(pickLanguage(["xx", "constructor"])).toBe("en");
  });
});
