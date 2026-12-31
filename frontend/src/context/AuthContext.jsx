"use client";
import { createContext, useContext, useEffect, useState, useCallback } from "react";

import api from "@/api/axios";
import { detachAccountDraftsOnLogout } from "@/components/invites/builder/builderSchema";
import { store } from "@/store/store";
import { clearVendorCache } from "@/store/vendorSlice";
import { isNativePlatform, signInWithGoogleNative, signOutGoogleNative } from "@/utils/nativeBridge";
const AuthContext = createContext(null);

function parseJsonResponse(raw) {
  if (typeof raw !== "string") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const getAuthHeaders = () => {
    const headers = { "Content-Type": "application/json" };
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("fa_token");
      if (token) headers["Authorization"] = `Bearer ${token}`;
    }
    return headers;
  };

  const refresh = useCallback(async () => {
    try {
      const { data: j } = await api.get("/api/auth/me", {
        headers: { "Cache-Control": "no-cache" },
      });
      setUser(j.ok && j.data?.user ? j.data.user : null);
      if (!j.ok || !j.data?.user) {
        store.dispatch(clearVendorCache());
      }
    } catch (err) {
      const status = Number(err?.response?.status || 0);
      // Clear stale JWT only when the backend explicitly rejects it (401);
      // preserve token across transient network/cold-start failures on app restart.
      if (status === 401 && typeof window !== "undefined") {
        try {
          localStorage.removeItem("fa_token");
        } catch {}
        delete api.defaults.headers.common["Authorization"];
      }
      setUser(null);
      store.dispatch(clearVendorCache());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const applyAuthSession = useCallback((data) => {
    if (!data || !data.user) {
      throw new Error("Invalid login response from server. Please try again.");
    }
    if (data?.token && typeof window !== "undefined") {
      try {
        localStorage.setItem("fa_token", data.token);
      } catch {
        // Non-blocking storage error
      }
      api.defaults.headers.common["Authorization"] = `Bearer ${data.token}`;
    }
    store.dispatch(clearVendorCache());
    setUser(data.user);
    return data.user;
  }, []);

  const login = async (identifier, password) => {
    const { data: raw } = await api.post("/api/auth/login", { identifier, password });
    const j = parseJsonResponse(raw);
    if (!j || typeof j !== "object") {
      throw new Error("Invalid login response from server. Please try again.");
    }
    if (!j.ok) throw new Error(j.error || "Login failed");

    return applyAuthSession(j.data);
  };

  const exchangeFirebaseToken = useCallback(
    async (idToken, role = "user") => {
      try {
        const { data: raw } = await api.post("/api/auth/google", { idToken, role });
        const j = parseJsonResponse(raw);
        if (!j || typeof j !== "object") {
          throw new Error("Invalid login response from server. Please try again.");
        }
        if (!j.ok) throw new Error(j.error || "Google sign-in failed");
        return applyAuthSession(j.data);
      } catch (err) {
        const serverMsg = err?.response?.data?.error;
        if (serverMsg) throw new Error(serverMsg);
        throw err;
      }
    },
    [applyAuthSession]
  );

  const loginWithGoogle = async (role = "user") => {
    if (isNativePlatform()) {
      const { idToken } = await signInWithGoogleNative();
      const loggedInUser = await exchangeFirebaseToken(idToken, role);
      return { redirected: false, user: loggedInUser };
    }
    const { triggerGooglePopupOrRedirect } = await import("@/lib/firebase");
    const res = await triggerGooglePopupOrRedirect(role);
    if (res.redirected) {
      return { redirected: true, user: null };
    }
    const loggedInUser = await exchangeFirebaseToken(res.idToken, role);
    return { redirected: false, user: loggedInUser };
  };

  const completeGoogleRedirect = useCallback(async () => {
    if (typeof window === "undefined") return null;
    let hasPending = false;
    try {
      hasPending = Boolean(sessionStorage.getItem("fa_google_pending_role"));
    } catch {}
    if (!hasPending) return null;

    const { consumeGoogleRedirectToken } = await import("@/lib/firebase");
    const res = await consumeGoogleRedirectToken();
    if (!res?.idToken) return null;
    return exchangeFirebaseToken(res.idToken, res.role || "user");
  }, [exchangeFirebaseToken]);

  const register = async (payload) => {
    const { data: j } = await api.post("/api/auth/register", payload);
    if (!j.ok) throw new Error(j.error || "Register failed");

    // Do NOT auto-login — clear any existing session, user must sign in manually
    if (typeof window !== "undefined") {
      localStorage.removeItem("fa_token");
      delete api.defaults.headers.common["Authorization"];
    }
    setUser(null);

    return j;
  };

  const verifyOtp = async (email, otp) => {
    const { data: j } = await api.post("/api/auth/verify-otp", { email, otp });
    if (!j.ok) throw new Error(j.error || "Verification failed");

    // User must explicitly log in with their password
    if (typeof window !== "undefined") {
      localStorage.removeItem("fa_token");
      delete api.defaults.headers.common["Authorization"];
    }
    setUser(null);

    return j;
  };

  const resendOtp = async (email) => {
    const { data: j } = await api.post("/api/auth/resend-otp", { email });
    if (!j.ok) throw new Error(j.error || "Failed to resend OTP");
    return j;
  };

  const logout = async () => {
    try {
      await api.post("/api/auth/logout");
      import("@/lib/firebase").then((m) => m.signOutFirebase()).catch(() => {});
      if (isNativePlatform()) {
        signOutGoogleNative().catch(() => {});
      }
    } catch (e) {
      console.warn("Logout error:", e);
    }
    if (typeof window !== "undefined") {
      localStorage.removeItem("fa_token");
      delete api.defaults.headers.common["Authorization"];
      detachAccountDraftsOnLogout();
    }
    setUser(null);
    store.dispatch(clearVendorCache());
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        loginWithGoogle,
        completeGoogleRedirect,
        register,
        verifyOtp,
        resendOtp,
        logout,
        refresh,
        getAuthHeaders,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
