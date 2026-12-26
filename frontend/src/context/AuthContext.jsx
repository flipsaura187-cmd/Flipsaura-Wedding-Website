"use client";
import { createContext, useContext, useEffect, useState, useCallback } from "react";

import api from "@/api/axios";
import { detachAccountDraftsOnLogout } from "@/components/invites/builder/builderSchema";
import { isNativePlatform, signInWithGoogleNative, signOutGoogleNative } from "@/utils/nativeBridge";
const AuthContext = createContext(null);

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
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = async (identifier, password) => {
    const { data: raw } = await api.post("/api/auth/login", { identifier, password });
    const j = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!j?.ok) throw new Error(j?.error || "Login failed");

    if (!j.data || !j.data.user) {
      throw new Error("Invalid login response from server. Please try again.");
    }

    if (j.data?.token && typeof window !== "undefined") {
      try {
        localStorage.setItem("fa_token", j.data.token);
      } catch {
        // Non-blocking storage error
      }
      api.defaults.headers.common["Authorization"] = `Bearer ${j.data.token}`;
    }

    setUser(j.data.user);
    return j.data.user;
  };

  const loginWithGoogle = async (role = "user") => {
    if (isNativePlatform()) {
      const { idToken } = await signInWithGoogleNative();
      const { data: raw } = await api.post("/api/auth/google", { idToken, role });
      const j = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (!j?.ok || !j.data?.user) {
        throw new Error(j?.error || "Google sign-in failed");
      }
      if (j.data?.token && typeof window !== "undefined") {
        try {
          localStorage.setItem("fa_token", j.data.token);
        } catch {
          // Non-blocking storage error
        }
        api.defaults.headers.common["Authorization"] = `Bearer ${j.data.token}`;
      }
      setUser(j.data.user);
      return { redirected: false, user: j.data.user };
    }
    throw new Error("Google sign-in is only enabled on native Android in this branch.");
  };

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
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        loginWithGoogle,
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
