import i18next from "i18next";
import en from "../locales/en.json" with { type: "json" };

/** To add a language (LANG-2): create locales/<code>.json and add one line here. */
export const languages = {
  en: { name: "English", texts: en },
} satisfies Record<string, { name: string; texts: Partial<Record<keyof typeof en, string>> }>;

export type Language = keyof typeof languages;

type WithoutPlural<Key extends string> =
  Key extends `${infer Base}_${"zero" | "one" | "two" | "few" | "many" | "other"}` ? Base : Key;

/** Only keys that exist in en.json are accepted, so a missing English text fails the type check. */
export type TextKey = WithoutPlural<keyof typeof en>;
export type Translate = (key: TextKey, values?: Record<string, string | number>) => string;

export function createTranslator(language: Language): Translate {
  const instance = i18next.createInstance();
  void instance.init({
    lng: language,
    fallbackLng: "en",
    initAsync: false,
    keySeparator: false,
    nsSeparator: false,
    // React and our email templates escape output; escaping here too would double it.
    interpolation: { escapeValue: false },
    resources: Object.fromEntries(
      Object.entries(languages).map(([code, { texts }]) => [code, { translation: texts }]),
    ),
  });
  return (key, values) => instance.t(key, values ?? {});
}

/** Picks the first supported language from a browser preference list. */
export function pickLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split("-")[0] ?? "";
    if (Object.hasOwn(languages, base)) return base as Language;
  }
  return "en";
}
