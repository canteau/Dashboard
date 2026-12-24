import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { I18nProvider } from "./i18n.jsx";
import "@fontsource-variable/inter"; // police Inter embarquée (hors ligne)
import "./style.css";
import "./theme-zenith.css";
import "./theme-lightning.css";
import "./theme-mint.css";
import "./theme-ember.css";

createRoot(document.getElementById("root")).render(<I18nProvider><App /></I18nProvider>);
