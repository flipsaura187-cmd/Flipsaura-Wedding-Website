import { initializeApp, getApps, getApp } from "firebase/app";
import { getAnalytics, isSupported as isAnalyticsSupported } from "firebase/analytics";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
} from "firebase/auth";

// Web app's Firebase configuration
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyAna4j7-kk-SJHPjrYjrnn7m9CQjYxGu98",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "beplanr.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "beplanr",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "beplanr.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "79761495442",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:79761495442:web:aa5079497272fe45a11d4b",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-91RFWVDHN5",
};

// Reuse existing app instance during Vite HMR
export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: "select_account",
});

// Initialize Analytics safely only in supported browser environments
let analyticsPromise = null;
if (typeof window !== "undefined") {
  analyticsPromise = isAnalyticsSupported()
    .then((supported) => (supported ? getAnalytics(firebaseApp) : null))
    .catch(() => null);
}
export const getFirebaseAnalytics = () => analyticsPromise;

export const PENDING_GOOGLE_ROLE_KEY = "fa_google_pending_role";

export function formatFirebaseAuthError(err) {
  const code = err?.code || "";
  switch (code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Google sign-in popup was closed before completing.";
    case "auth/popup-blocked":
      return "Popup was blocked by your browser. Redirecting to Google Sign-In...";
    case "auth/unauthorized-domain":
      return `Domain "${typeof window !== "undefined" ? window.location.hostname : ""}" is not authorized in Firebase Authentication settings.`;
    case "auth/operation-not-allowed":
      return "Google Sign-In is not enabled yet in Firebase Console (Authentication -> Sign-in method -> Google).";
    case "auth/network-request-failed":
      return "Network error during Google sign-in. Please check your internet connection.";
    default:
      return err?.message || "Google authentication failed. Please try again.";
  }
}

export async function triggerGooglePopupOrRedirect(role = "user") {
  try {
    const result = await signInWithPopup(firebaseAuth, googleProvider);
    const idToken = await result.user.getIdToken();
    return { redirected: false, idToken, firebaseUser: result.user };
  } catch (err) {
    if (err?.code === "auth/popup-blocked" && typeof window !== "undefined") {
      try {
        sessionStorage.setItem(PENDING_GOOGLE_ROLE_KEY, role);
      } catch {}
      await signInWithRedirect(firebaseAuth, googleProvider);
      return { redirected: true, idToken: null, firebaseUser: null };
    }
    throw new Error(formatFirebaseAuthError(err));
  }
}

export async function consumeGoogleRedirectToken() {
  try {
    const result = await getRedirectResult(firebaseAuth);
    if (!result?.user) return null;
    const idToken = await result.user.getIdToken();
    let role = "user";
    try {
      role = sessionStorage.getItem(PENDING_GOOGLE_ROLE_KEY) || "user";
      sessionStorage.removeItem(PENDING_GOOGLE_ROLE_KEY);
    } catch {}
    return { idToken, role, firebaseUser: result.user };
  } catch (err) {
    throw new Error(formatFirebaseAuthError(err));
  }
}

export async function signOutFirebase() {
  try {
    await signOut(firebaseAuth);
  } catch {
    // Non-blocking
  }
}
