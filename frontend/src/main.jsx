import React from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { I18nextProvider } from "react-i18next";
import { store } from "./store/store";
import i18n from "./i18n";

import "./globals.css";
import App from "./app";
import { ToastProvider } from "./components/ui/ToastProvider";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <I18nextProvider i18n={i18n}>
      <Provider store={store}>
        <ToastProvider>
          <App />
        </ToastProvider>
      </Provider>
    </I18nextProvider>
  </React.StrictMode>
);
