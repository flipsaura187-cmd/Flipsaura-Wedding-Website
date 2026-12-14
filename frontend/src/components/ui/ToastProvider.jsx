import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle2, AlertCircle, Info, X, AlertTriangle } from "lucide-react";

const ToastContext = createContext({
  showToast: () => {},
  confirm: async () => false,
});

export function ToastProvider({ children }) {
  const { t: tCommon } = useTranslation("common");
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const confirmResolveRef = useRef(null);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message, type = "info", duration = 3500) => {
    if (!message) return;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    if (duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    }
  }, []);

  const confirm = useCallback(
    ({
      title = tCommon("toastDialog.confirmTitle"),
      message = tCommon("toastDialog.confirmMessage"),
      confirmLabel = tCommon("toastDialog.confirmBtn"),
      cancelLabel = tCommon("toastDialog.cancelBtn"),
      danger = false,
      showReasonInput = false,
      reasonPlaceholder = tCommon("toastDialog.reasonPlaceholder"),
    } = {}) => {
      return new Promise((resolve) => {
        confirmResolveRef.current = resolve;
        setConfirmState({
          title,
          message,
          confirmLabel,
          cancelLabel,
          danger,
          showReasonInput,
          reasonPlaceholder,
          reason: "",
        });
      });
    },
    []
  );

  const handleConfirmClose = (accepted) => {
    const resolver = confirmResolveRef.current;
    const current = confirmState;
    confirmResolveRef.current = null;
    setConfirmState(null);
    if (!resolver) return;
    if (current?.showReasonInput) {
      resolver(accepted ? { confirmed: true, reason: current.reason || "" } : { confirmed: false, reason: "" });
    } else {
      resolver(Boolean(accepted));
    }
  };

  useEffect(() => {
    if (!confirmState) return;
    const onKey = (e) => {
      if (e.key === "Escape") handleConfirmClose(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmState]);

  return (
    <ToastContext.Provider value={{ showToast, confirm }}>
      {children}

      {/* Floating Toasts */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 max-w-[calc(100vw-2rem)] sm:max-w-sm pointer-events-none"
      >
        {toasts.map((t) => {
          const isSuccess = t.type === "success";
          const isError = t.type === "error";
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-2xl shadow-xl border backdrop-blur-md transition-all duration-300 ${
                isSuccess
                  ? "bg-emerald-950/95 border-emerald-700/60 text-white"
                  : isError
                  ? "bg-rose-950/95 border-rose-700/60 text-white"
                  : "bg-slate-900/95 border-slate-700/60 text-white"
              }`}
            >
              <span className="mt-0.5 shrink-0">
                {isSuccess ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : isError ? (
                  <AlertCircle className="w-4 h-4 text-rose-400" />
                ) : (
                  <Info className="w-4 h-4 text-pink-300" />
                )}
              </span>
              <p className="text-xs sm:text-sm font-medium leading-snug flex-1 m-0">{t.message}</p>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label={tCommon("toastDialog.closeAria")}
                className="text-white/60 hover:text-white cursor-pointer shrink-0 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Global Confirmation Dialog */}
      {confirmState && (
        <div
          className="fixed inset-0 z-[10000] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => handleConfirmClose(false)}
        >
          <div
            className="bg-white w-full max-w-md rounded-3xl border border-brand-100 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                    confirmState.danger ? "bg-rose-50 text-rose-600" : "bg-brand-50 text-brand-600"
                  }`}
                >
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-serif text-lg font-bold text-ink m-0">{confirmState.title}</h3>
                  <p className="text-xs sm:text-sm text-muted mt-1 leading-relaxed m-0">
                    {confirmState.message}
                  </p>
                </div>
              </div>

              {confirmState.showReasonInput && (
                <div>
                  <textarea
                    rows={3}
                    value={confirmState.reason}
                    onChange={(e) =>
                      setConfirmState((prev) => (prev ? { ...prev, reason: e.target.value } : prev))
                    }
                    placeholder={confirmState.reasonPlaceholder}
                    className="w-full rounded-xl border border-brand-200 px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 resize-none"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => handleConfirmClose(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-ink text-xs sm:text-sm font-semibold hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  {confirmState.cancelLabel}
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirmClose(true)}
                  className={`px-5 py-2.5 rounded-xl text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer ${
                    confirmState.danger
                      ? "bg-rose-600 hover:bg-rose-700"
                      : "bg-brand-600 hover:bg-brand-700"
                  }`}
                >
                  {confirmState.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
