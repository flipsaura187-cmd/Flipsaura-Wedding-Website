import React from "react";
import { withTranslation } from "react-i18next";
import { RefreshCw, Home, AlertTriangle } from "lucide-react";
import { isChunkLoadError, triggerChunkReload } from "@/utils/chunkRecovery";

/**
 * Application and route-level ErrorBoundary so runtime or stale-bundle exceptions
 * recover cleanly or display a styled fallback instead of a blank white screen.
 */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Beplanr UI ErrorBoundary caught:", error, errorInfo);
    if (isChunkLoadError(error)) {
      triggerChunkReload();
    }
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && this.props.resetKey !== prevProps.resetKey) {
      this.setState({ hasError: false, error: null });
    }
  }

  handleReload = () => {
    try {
      window.sessionStorage.removeItem("beplanr_chunk_reload_at");
    } catch {
      // Ignore storage access errors
    }
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.assign("/");
  };

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  translate = (key, defaultValue) => {
    if (typeof this.props.t === "function") {
      return this.props.t(key, { defaultValue });
    }
    return defaultValue;
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const chunkFailure = isChunkLoadError(this.state.error);

    return (
      <div className="min-h-[65vh] flex items-center justify-center px-4 py-16 bg-gradient-to-b from-brand-50/40 to-white">
        <div className="max-w-md w-full bg-white rounded-3xl border border-brand-100 shadow-xl p-7 text-center">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-brand-50 border border-brand-100 flex items-center justify-center text-brand-600">
            <AlertTriangle className="w-7 h-7" />
          </div>

          <h2 className="font-serif text-xl sm:text-2xl font-bold text-ink mb-2">
            {chunkFailure
              ? this.translate("errorBoundary.chunkTitle", "New Update Available")
              : this.translate("errorBoundary.genericTitle", "Something went wrong")}
          </h2>

          <p className="text-sm text-muted leading-relaxed mb-6">
            {chunkFailure
              ? this.translate(
                  "errorBoundary.chunkMessage",
                  "Beplanr was recently updated with improvements. Please reload this page to load the latest version."
                )
              : this.translate(
                  "errorBoundary.genericMessage",
                  "This page ran into a temporary display error. Please reload or return to the home page."
                )}
          </p>

          <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              {this.translate("errorBoundary.reloadBtn", "Reload Page")}
            </button>

            <button
              type="button"
              onClick={this.handleGoHome}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-stone-100 hover:bg-stone-200 text-ink text-sm font-semibold transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
              {this.translate("errorBoundary.goHomeBtn", "Go to Home")}
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export default withTranslation("common")(ErrorBoundary);
