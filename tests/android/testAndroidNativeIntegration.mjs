import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..", "..");
const FRONTEND_DIR = path.join(ROOT, "frontend");
const ANDROID_DIR = path.join(FRONTEND_DIR, "android");

const checks = [];
function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}
function pass(name, detail) {
  checks.push({ name, status: "PASS", detail });
}

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

async function main() {
  // 1. Capacitor configuration
  const capConfig = JSON.parse(readText("frontend/capacitor.config.json"));
  assert(capConfig.appId === "com.beplanr.app", `Unexpected appId: ${capConfig.appId}`);
  assert(capConfig.appName === "BEPLANR", `Unexpected appName: ${capConfig.appName}`);
  assert(capConfig.webDir === "dist", `Unexpected webDir: ${capConfig.webDir}`);
  assert(capConfig.server?.androidScheme === "https", "androidScheme must be https");
  assert(
    Array.isArray(capConfig.server?.allowNavigation) &&
      capConfig.server.allowNavigation.includes("checkout.razorpay.com") &&
      capConfig.server.allowNavigation.includes("api.razorpay.com"),
    "server.allowNavigation must allow Razorpay Checkout domains"
  );
  assert(capConfig.plugins?.CapacitorHttp?.enabled === true, "CapacitorHttp must be enabled");
  pass("capacitor_config_and_http_bridge", "com.beplanr.app, BEPLANR, https scheme, Razorpay WebView allowNavigation, CapacitorHttp enabled");

  // 2. AndroidManifest.xml & FileProvider
  const manifest = readText("frontend/android/app/src/main/AndroidManifest.xml");
  assert(manifest.includes('android:allowBackup="false"'), "AndroidManifest must disable allowBackup");
  assert(manifest.includes('android:usesCleartextTraffic="false"'), "AndroidManifest must disable cleartext traffic");
  assert(manifest.includes('android:windowSoftInputMode="adjustResize"'), "MainActivity missing adjustResize");
  assert(manifest.includes('android:host="www.beplanr.com"'), "App Links host www.beplanr.com missing");
  assert(manifest.includes('android:pathPrefix="/i/"'), "App Links /i/ prefix missing");
  assert(manifest.includes('android:pathPrefix="/preview/"'), "App Links /preview/ prefix missing");
  assert(manifest.includes("FileProvider"), "FileProvider missing from AndroidManifest.xml");
  const filePaths = readText("frontend/android/app/src/main/res/xml/file_paths.xml");
  assert(filePaths.includes("cache-path") && filePaths.includes("external-path"), "file_paths.xml missing cache/external paths");
  pass("android_manifest_and_file_provider", "adjustResize, App Links (/i/, /preview/), and FileProvider verified");

  // 3. Firebase google-services.json (validate package without printing secrets)
  const gsPath = path.join(ANDROID_DIR, "app", "google-services.json");
  assert(fs.existsSync(gsPath), "google-services.json missing");
  const gsJson = JSON.parse(fs.readFileSync(gsPath, "utf8"));
  const hasBeplanrPkg = (gsJson.client || []).some(
    (c) => c?.client_info?.android_client_info?.package_name === "com.beplanr.app"
  );
  assert(hasBeplanrPkg, "google-services.json does not contain package com.beplanr.app");
  pass("firebase_google_services_valid", "google-services.json present and bound to com.beplanr.app");

  // 4. Native bridge & AuthContext integration
  const bridgeSrc = readText("frontend/src/utils/nativeBridge.js");
  assert(bridgeSrc.includes("export async function signInWithGoogleNative"), "signInWithGoogleNative missing");
  assert(bridgeSrc.includes("export async function signOutGoogleNative"), "signOutGoogleNative missing");
  assert(bridgeSrc.includes("export async function saveAndShareBlobNative"), "saveAndShareBlobNative missing");
  assert(bridgeSrc.includes("export async function shareNativeTextOrUrl"), "shareNativeTextOrUrl missing");
  assert(bridgeSrc.includes("export function normalizeShareUrlForNative"), "normalizeShareUrlForNative missing");
  assert(bridgeSrc.includes("export async function configureNativeStatusBar"), "configureNativeStatusBar missing");
  assert(bridgeSrc.includes("export async function openExternalUrl"), "openExternalUrl missing");

  const authSrc = readText("frontend/src/context/AuthContext.jsx");
  assert(authSrc.includes("signInWithGoogleNative"), "AuthContext missing signInWithGoogleNative");
  assert(authSrc.includes("signOutGoogleNative"), "AuthContext missing signOutGoogleNative");
  pass("native_bridge_and_auth_wiring", "Google Sign-In/Sign-Out, native PNG/PDF save & share, URL normalizer, and deep-link parser wired");

  // 5. NativeAppController (cold-start & warm deep links + back button + safe area class)
  const ctrlSrc = readText("frontend/src/components/native/NativeAppController.jsx");
  assert(ctrlSrc.includes("App.getLaunchUrl"), "Cold-start App.getLaunchUrl missing");
  assert(ctrlSrc.includes("appUrlOpen"), "Warm appUrlOpen listener missing");
  assert(ctrlSrc.includes("backButton"), "Hardware backButton listener missing");
  assert(ctrlSrc.includes("beplanr-native-android"), "Safe-area class beplanr-native-android missing");
  pass("native_app_controller_lifecycle", "Cold-start/warm deep links, back button, and safe-area class verified");

  // 6. Phase 6 UX bug fixes (route scroll restoration + FAB hidden on auth & preview routes)
  const routesSrc = readText("frontend/src/routes/AppRoutes.jsx");
  assert(routesSrc.includes("window.scrollTo(0, 0)"), "Route ScrollToTop missing in AppRoutes.jsx");
  const chatSrc = readText("frontend/src/components/chat/BeplanrChatWidget.jsx");
  for (const hiddenRoute of ['"/preview/"', '"/login"', '"/register"', '"/verify-otp"', '"/invites/builder"']) {
    assert(chatSrc.includes(hiddenRoute), `BeplanrChatWidget should hide on ${hiddenRoute}`);
  }
  pass("phase6_ux_fixes", "Route scroll reset and chat FAB suppression on auth/preview routes verified");

  // 7. Post-conversion Sign In fix: native CapacitorHttp Axios adapter + AuthContext hardening
  const axiosSrc = readText("frontend/src/api/axios.js");
  assert(axiosSrc.includes("export async function capacitorNativeAdapter"), "capacitorNativeAdapter missing in axios.js");
  assert(axiosSrc.includes("CapacitorHttp.request"), "CapacitorHttp.request direct call missing in axios.js");
  assert(axiosSrc.includes("safeParseJsonPayload"), "Double-encoded JSON unwrapping helper missing in axios.js");
  assert(axiosSrc.includes('headers["Content-Type"]'), "Exact Content-Type header normalization missing in axios.js");
  assert(axiosSrc.includes("AxiosError"), "Proper AxiosError rejection missing in axios.js");
  assert(authSrc.includes("Invalid login response from server"), "AuthContext missing malformed session guard");
  assert(bridgeSrc.includes("NoCredentialException"), "Native Google Sign-In missing NoCredentialException handling");
  pass("android_signin_capacitor_adapter", "Direct CapacitorHttp Axios adapter, JSON unwrapping, AxiosError shaping, and Google Sign-In error mapping verified");

  // 8. Post-conversion Homepage Category display fix: loading skeleton, empty state, and adaptive grid
  const homeSrc = readText("frontend/src/pages/home.jsx");
  assert(homeSrc.includes("cat-skel-"), "Homepage category loading skeleton missing");
  assert(homeSrc.includes("categoriesToRender.length === 0"), "Homepage category empty state missing");
  assert(homeSrc.includes("categoriesToRender.length === 1"), "Homepage single-category centered grid guard missing");
  assert(homeSrc.includes("grid-cols-2"), "Homepage 2-column mobile grid missing for multi-category lists");
  pass("homepage_category_layout_and_states", "Loading skeleton, empty state, single-category centering, and 2-column mobile grid verified");

  // 9. Customer-only Android app guards (without altering web/backend)
  assert(bridgeSrc.includes("export function isCustomerOnlyApp"), "isCustomerOnlyApp missing in nativeBridge.js");
  assert(routesSrc.includes("isCustomerOnlyApp"), "AppRoutes.jsx missing customerOnly route guard");
  const navbarSrc = readText("frontend/src/components/Navbar.jsx");
  assert(navbarSrc.includes("isCustomerOnlyApp"), "Navbar.jsx missing customerOnly guard");
  const loginSrc = readText("frontend/src/pages/login.jsx");
  assert(loginSrc.includes("isCustomerOnlyApp"), "login.jsx missing customerOnly redirect guard");
  const registerSrc = readText("frontend/src/pages/register.jsx");
  assert(registerSrc.includes("isCustomerOnlyApp"), "register.jsx missing customerOnly signup guard");
  assert(axiosSrc.includes("DEFAULT_PRODUCTION_API_URL"), "axios.js missing native Render backend URL fallback");
  pass("customer_only_app_guards", "Customer-only Android mode guards in routes, auth, navbar, and native API URL fallback verified");

  console.log(
    JSON.stringify(
      {
        suite: "BEPLANR Android Native Integration & Phase 6 Regression Tests",
        overallStatus: "PASS",
        passedCount: checks.length,
        failedCount: 0,
        checks,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("ANDROID INTEGRATION TEST FAILED:", err);
  process.exit(1);
});
