/**
 * Phase 6 — Strict Isolation & Safety Guards for Digital Invitation E2E Testing.
 *
 * Enforces hard fail-closed rules before any authenticated E2E run or cleanup:
 * 1. Database MUST be `flipsaura_invite_dev` (blocks production & `flipsaura_staging`).
 * 2. Cloudinary MUST NOT be production cloud `dvvpsnea0`.
 * 3. Razorpay MUST NOT use live keys (`rzp_live_`).
 * 4. API/Frontend URLs MUST be localhost/127.0.0.1.
 * 5. Cleanup MUST target ONLY records stamped with `TEST_RUN_PREFIX`.
 */

export const TEST_RUN_PREFIX = "e2e_invite_qa_";
export const TEST_SLUG_PREFIX = "e2e-invite-qa-";

const FORBIDDEN_DB_PATTERN = /uldltgr|Flipsaura-Website|flipsaura_staging/i;
const FORBIDDEN_CLOUDINARY_CLOUDS = new Set(["dvvpsnea0"]);

export function buildDisposableRunId(now = Date.now()) {
  return `${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function buildDisposableIdentity(runId) {
  const cleanId = String(runId || buildDisposableRunId()).replace(/[^a-z0-9_]/gi, "").toLowerCase();
  return {
    runId: cleanId,
    ownerEmail: `${TEST_RUN_PREFIX}${cleanId}_owner@example.test`,
    secondaryEmail: `${TEST_RUN_PREFIX}${cleanId}_other@example.test`,
    slugPrefix: `${TEST_SLUG_PREFIX}${cleanId.replace(/_/g, "-")}`,
  };
}

/**
 * Validates environment config strictly without connecting to any external service
 * and without returning or logging any secret values.
 */
export function evaluateDevEnvironmentSafety(env = {}) {
  const errors = [];

  const nodeEnv = String(env.NODE_ENV || "").trim();
  if (nodeEnv !== "development") {
    errors.push(`NODE_ENV must be 'development' (got '${nodeEnv || "MISSING"}')`);
  }

  const uri = String(env.MONGODB_URI || "").trim();
  if (!uri) {
    errors.push("MONGODB_URI is missing");
  } else {
    if (FORBIDDEN_DB_PATTERN.test(uri)) {
      errors.push("SAFETY VIOLATION: MONGODB_URI references production or flipsaura_staging");
    }
    if (uri.includes("<PASTE_DEV_PASSWORD>")) {
      errors.push("MONGODB_URI still contains <PASTE_DEV_PASSWORD> placeholder");
    }
    const dbMatch = uri.match(/\/([^/?]+)(?:\?|$)/);
    const dbName = dbMatch ? dbMatch[1] : "";
    if (dbName !== "flipsaura_invite_dev") {
      errors.push(`MONGODB_URI database must be 'flipsaura_invite_dev' (got '${dbName || "UNKNOWN"}')`);
    }
  }

  const cloudName = String(env.CLOUDINARY_CLOUD_NAME || "").trim();
  if (!cloudName) {
    errors.push("CLOUDINARY_CLOUD_NAME is missing");
  } else if (FORBIDDEN_CLOUDINARY_CLOUDS.has(cloudName.toLowerCase())) {
    errors.push("SAFETY VIOLATION: CLOUDINARY_CLOUD_NAME references production cloud");
  }

  const rzpKey = String(env.RAZORPAY_KEY_ID || "").trim();
  if (rzpKey.startsWith("rzp_live_")) {
    errors.push("SAFETY VIOLATION: Live Razorpay key detected in dev environment");
  }

  const apiBase = String(env.E2E_API_BASE_URL || "http://127.0.0.1:5000").trim();
  const webBase = String(env.E2E_WEB_BASE_URL || "http://127.0.0.1:5173").trim();
  const isLocal = (u) => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(u);
  if (!isLocal(apiBase)) {
    errors.push(`E2E_API_BASE_URL must target localhost/127.0.0.1 (got '${apiBase}')`);
  }
  if (!isLocal(webBase)) {
    errors.push(`E2E_WEB_BASE_URL must target localhost/127.0.0.1 (got '${webBase}')`);
  }

  return {
    safe: errors.length === 0,
    errors,
  };
}

/**
 * Guard invoked before deleting ANY test user or test invitation during cleanup.
 * Guarantees pre-existing user records or invitations can NEVER be deleted.
 */
export function isCleanupRecordAllowed(record = {}) {
  if (!record || typeof record !== "object") return false;
  if (typeof record.email === "string") {
    const email = record.email.trim().toLowerCase();
    return email.startsWith(TEST_RUN_PREFIX) && email.endsWith("@example.test");
  }
  if (typeof record.slug === "string") {
    return record.slug.trim().toLowerCase().startsWith(TEST_SLUG_PREFIX);
  }
  if (typeof record.testTag === "string") {
    return record.testTag.trim().toLowerCase().startsWith(TEST_RUN_PREFIX);
  }
  return false;
}

export function assertCleanupTargetSafe(record) {
  if (!isCleanupRecordAllowed(record)) {
    throw new Error(
      "CLEANUP SAFETY BLOCK: Refused to delete record without disposable e2e_invite_qa_ marker."
    );
  }
  return true;
}
