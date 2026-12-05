import jwt from "jsonwebtoken";

const GOOGLE_CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

let cachedCerts = null;
let certsExpiresAt = 0;
let lastFetchAt = 0;

function parseMaxAgeMs(cacheControlHeader) {
  const match = String(cacheControlHeader || "").match(/max-age=(\d+)/i);
  const seconds = match ? Number(match[1]) : 3600;
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 3600 * 1000;
}

async function defaultFetchGoogleCerts() {
  const res = await fetch(GOOGLE_CERTS_URL, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public keys (HTTP ${res.status})`);
  }
  const certs = await res.json();
  if (!certs || typeof certs !== "object") {
    throw new Error("Invalid Firebase public key payload");
  }
  const ttlMs = parseMaxAgeMs(res.headers.get("cache-control"));
  return { certs, ttlMs };
}

async function getGoogleCerts({ forceRefresh = false, fetchCerts = defaultFetchGoogleCerts } = {}) {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < certsExpiresAt) {
    return cachedCerts;
  }
  const { certs, ttlMs } = await fetchCerts();
  cachedCerts = certs;
  certsExpiresAt = now + (ttlMs || 3600 * 1000);
  lastFetchAt = now;
  return cachedCerts;
}

/**
 * Verifies a Firebase Auth ID Token (RS256) against Google's public x509 certificates.
 * Throws an error if signature, audience, issuer, expiration, or subject is invalid.
 */
export async function verifyFirebaseIdToken(idToken, options = {}) {
  if (!idToken || typeof idToken !== "string") {
    throw new Error("Missing Firebase ID token");
  }

  const projectId = String(
    options.projectId || process.env.FIREBASE_PROJECT_ID || "beplanr"
  ).trim();
  if (!projectId) {
    throw new Error("FIREBASE_PROJECT_ID is not configured");
  }

  const decodedUnverified = jwt.decode(idToken, { complete: true });
  if (!decodedUnverified || !decodedUnverified.header) {
    throw new Error("Malformed authentication token");
  }

  const { alg, kid } = decodedUnverified.header;
  if (alg !== "RS256" || !kid || typeof kid !== "string") {
    throw new Error("Invalid authentication token header");
  }

  const fetchCerts = options.fetchCerts;
  let certs = await getGoogleCerts({ forceRefresh: false, fetchCerts });
  let certPem = certs[kid];

  // Refresh once if Google rotated keys and this kid is not in the cached set
  if (!certPem && Date.now() - lastFetchAt > 10_000) {
    certs = await getGoogleCerts({ forceRefresh: true, fetchCerts });
    certPem = certs[kid];
  }

  if (!certPem) {
    throw new Error("Unable to verify Google token signing key");
  }

  const payload = jwt.verify(idToken, certPem, {
    algorithms: ["RS256"],
    audience: projectId,
    issuer: `https://securetoken.google.com/${projectId}`,
    clockTolerance: 60,
  });

  if (!payload || typeof payload !== "object") {
    throw new Error("Invalid Firebase token payload");
  }

  const uid = String(payload.sub || "").trim();
  if (!uid || uid.length > 128) {
    throw new Error("Invalid Firebase user subject");
  }

  const nowSec = Math.floor(Date.now() / 1000) + 60;
  if (typeof payload.auth_time === "number" && payload.auth_time > nowSec) {
    throw new Error("Firebase token auth_time is in the future");
  }

  return {
    uid,
    email: payload.email ? String(payload.email).trim().toLowerCase() : "",
    emailVerified: Boolean(payload.email_verified),
    name: typeof payload.name === "string" ? payload.name.trim() : "",
    picture: typeof payload.picture === "string" ? payload.picture.trim() : "",
    signInProvider: payload.firebase?.sign_in_provider || "",
  };
}
