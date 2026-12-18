import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./brand/brand.css";
import "./app.css";
import { APP_NAME } from "./brand/brand.ts";
import { language, useTranslate } from "./language.ts";
import { StatusPanel } from "./status.tsx";

function App() {
  const t = useTranslate();
  return (
    <main>
      <h1>{APP_NAME}</h1>
      <p className="tagline">{t("app.tagline")}</p>
      <StatusPanel />
    </main>
  );
}

document.documentElement.lang = language;
const root = document.getElementById("root");
if (!root) throw new Error("Missing #root");
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
