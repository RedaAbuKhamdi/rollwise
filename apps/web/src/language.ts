import { createTranslator, pickLanguage, type Translate } from "@rollwise/i18n";
import { createContext, useContext } from "react";

export const language = pickLanguage(globalThis.navigator.languages);

const TranslateContext = createContext<Translate>(createTranslator(language));

export const useTranslate = () => useContext(TranslateContext);
