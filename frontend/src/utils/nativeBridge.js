import { Capacitor } from "@capacitor/core";

const PRODUCTION_PUBLIC_ORIGIN = "https://www.beplanr.com";

export function isNativePlatform() {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isNativeAndroid() {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
  } catch {
    return false;
  }
}

/**
 * Customer-only app guard:
 * - Returns true when built with VITE_APP_MODE=customer OR running inside the native Android/iOS app.
 * - Always false on the standard website build so web customer/vendor/admin flows remain unchanged.
 */
export function isCustomerOnlyApp() {
  const mode = String(import.meta.env.VITE_APP_MODE || "").trim().toLowerCase();
  if (mode === "customer") return true;
  if (mode === "full") return false;
  return isNativePlatform();
}

/**
 * Ensures public invitation URLs never leak Capacitor's local origin (`https://localhost`).
 */
export function normalizeShareUrlForNative(rawUrl = "") {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || parsed.protocol === "capacitor:") {
      return `${PRODUCTION_PUBLIC_ORIGIN}${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    return trimmed;
  } catch {
    if (trimmed.startsWith("/")) {
      return `${PRODUCTION_PUBLIC_ORIGIN}${trimmed}`;
    }
    return trimmed;
  }
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file data for native export."));
    reader.onloadend = () => {
      const result = String(reader.result || "");
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * Configures the Android system status bar so web content never hides underneath it.
 * Safe no-op on normal web browsers.
 */
export async function configureNativeStatusBar() {
  if (!isNativeAndroid()) return;
  try {
    const { StatusBar, Style } = await import("@capacitor/status-bar");
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: "#8B1E3F" });
    await StatusBar.setStyle({ style: Style.Dark });
  } catch (err) {
    if (import.meta.env.DEV) {
      console.warn("[BEPLANR Native] StatusBar setup skipped:", err?.message || err);
    }
  }
}

/**
 * Saves an exported PNG/PDF Blob natively on Android and opens the native Share sheet
 * (WhatsApp, Files, Drive, etc.). Falls back gracefully if Documents write is denied.
 */
export async function saveAndShareBlobNative(
  blob,
  filename,
  { title = "BEPLANR Wedding Invitation", text = "", shareAfterSave = true } = {}
) {
  if (!isNativePlatform()) return { handled: false };
  if (!blob) throw new Error("No file data available to save.");

  const safeName = String(filename || "beplanr-invitation.png").replace(/[^a-zA-Z0-9._-]/g, "-");
  const base64Data = await blobToBase64(blob);

  const { Filesystem, Directory } = await import("@capacitor/filesystem");
  const { Share } = await import("@capacitor/share");

  let savedUri = "";
  let savedDirectory = "";

  // 1. Write to Cache first (always permitted on Android 10–15 without runtime permissions,
  //    and FileProvider-shareable via @capacitor/share).
  try {
    const cacheWrite = await Filesystem.writeFile({
      path: `beplanr-exports/${safeName}`,
      data: base64Data,
      directory: Directory.Cache,
      recursive: true,
    });
    savedUri = cacheWrite.uri;
    savedDirectory = "Cache";
  } catch (cacheErr) {
    if (import.meta.env.DEV) {
      console.warn("[BEPLANR Native] Cache write failed:", cacheErr?.message || cacheErr);
    }
    throw new Error("Unable to prepare invitation file on device storage.");
  }

  // 2. Best-effort copy into Documents/BEPLANR for persistent user access.
  try {
    await Filesystem.writeFile({
      path: `BEPLANR/${safeName}`,
      data: base64Data,
      directory: Directory.Documents,
      recursive: true,
    });
    savedDirectory = "Documents/BEPLANR";
  } catch (docErr) {
    if (import.meta.env.DEV) {
      console.info("[BEPLANR Native] Documents copy skipped (permission/scoped storage):", docErr?.message || docErr);
    }
  }

  if (shareAfterSave && savedUri) {
    try {
      await Share.share({
        title,
        text: text || title,
        url: savedUri,
        files: [savedUri],
        dialogTitle: title,
      });
      return { handled: true, shared: true, uri: savedUri, location: savedDirectory };
    } catch (shareErr) {
      const msg = String(shareErr?.message || "");
      if (/cancel/i.test(msg)) {
        return { handled: true, shared: false, cancelled: true, uri: savedUri, location: savedDirectory };
      }
      if (import.meta.env.DEV) {
        console.warn("[BEPLANR Native] Share sheet failed after save:", msg);
      }
      return { handled: true, shared: false, uri: savedUri, location: savedDirectory };
    }
  }

  return { handled: true, shared: false, uri: savedUri, location: savedDirectory };
}

/**
 * Shares a text/link via Android's native Share sheet, normalizing localhost URLs to www.beplanr.com.
 */
export async function shareNativeTextOrUrl({ title = "BEPLANR", text = "", url = "" } = {}) {
  if (!isNativePlatform()) return { handled: false };
  const safeUrl = normalizeShareUrlForNative(url);
  try {
    const { Share } = await import("@capacitor/share");
    await Share.share({
      title,
      text: text || title,
      url: safeUrl || undefined,
      dialogTitle: title,
    });
    return { handled: true, shared: true };
  } catch (err) {
    const msg = String(err?.message || "");
    if (/cancel/i.test(msg)) {
      return { handled: true, shared: false, cancelled: true };
    }
    if (import.meta.env.DEV) {
      console.warn("[BEPLANR Native] Native text share error:", msg);
    }
    throw err;
  }
}

/**
 * Opens an external URL safely via @capacitor/browser on native Android,
 * without breaking internal React Router navigation.
 */
export async function openExternalUrl(url) {
  const safeUrl = String(url || "").trim();
  if (!safeUrl) return;
  if (isNativePlatform()) {
    try {
      const { Browser } = await import("@capacitor/browser");
      await Browser.open({ url: safeUrl });
      return;
    } catch (err) {
      if (import.meta.env.DEV) {
        console.warn("[BEPLANR Native] Browser.open failed, falling back:", err?.message || err);
      }
    }
  }
  window.open(safeUrl, "_blank", "noopener,noreferrer");
}

/**
 * Native Google Sign-In via @capacitor-firebase/authentication on Android.
 * Returns `{ idToken }` to be exchanged via existing POST /api/auth/google.
 * Never logs tokens or credentials.
 */
export async function signInWithGoogleNative() {
  if (!isNativePlatform()) {
    throw new Error("Native Google Sign-In is only available on native mobile platforms.");
  }
  try {
    const { FirebaseAuthentication } = await import("@capacitor-firebase/authentication");
    await FirebaseAuthentication.signInWithGoogle();
    const tokenResult = await FirebaseAuthentication.getIdToken({ forceRefresh: true });
    const idToken = String(tokenResult?.token || "").trim();
    if (!idToken) {
      throw new Error("Unable to obtain authentication token from Google Sign-In.");
    }
    return { idToken };
  } catch (err) {
    const msg = String(err?.message || "");
    if (/cancel|dismiss|12501/i.test(msg)) {
      const cancelledErr = new Error("Google sign-in was cancelled.");
      cancelledErr.code = "auth/popup-closed-by-user";
      throw cancelledErr;
    }
    if (/no credential|no credentials available|NoCredentialException/i.test(msg)) {
      throw new Error(
        "No Google account is available on this device. Please add a Google account in Android Settings or sign in with email/mobile."
      );
    }
    if (/network|timeout|offline/i.test(msg)) {
      throw new Error("Network error during Google sign-in. Please check your internet connection and try again.");
    }
    throw new Error("Google sign-in could not be completed. Please try again or sign in with email/mobile.");
  }
}

/**
 * Signs out of native Firebase Authentication on Android so users can switch Google accounts cleanly.
 * Safe no-op on normal web browsers.
 */
export async function signOutGoogleNative() {
  if (!isNativePlatform()) return;
  try {
    const { FirebaseAuthentication } = await import("@capacitor-firebase/authentication");
    await FirebaseAuthentication.signOut();
  } catch (err) {
    if (import.meta.env.DEV) {
      console.warn("[BEPLANR Native] Native Google signOut skipped:", err?.message || err);
    }
  }
}
