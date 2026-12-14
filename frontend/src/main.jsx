import React from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { store } from "./store/store";

import "./globals.css";
import App from "./app";
import { ToastProvider } from "./components/ui/ToastProvider";
import ErrorBoundary from "./components/ErrorBoundary";
import { triggerChunkReload } from "./utils/chunkRecovery";

if (typeof window !== "undefined") {
  window.addEventListener("vite:preloadError", (event) => {
    event.preventDefault();
    triggerChunkReload();
  });
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <Provider store={store}>
        <ToastProvider>
          <App />
        </ToastProvider>
      </Provider>
    </ErrorBoundary>
  </React.StrictMode>
);
