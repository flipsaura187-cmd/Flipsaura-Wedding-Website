import React from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { store } from "./store/store";

import "./globals.css";
import i18n from "./i18n";
import App from "./app";
import { startDomTranslations } from "./i18n/domTranslate";

startDomTranslations(i18n);

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </React.StrictMode>
);
