import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import {
  TEST_RUN_PREFIX,
  assertCleanupTargetSafe,
  buildDisposableIdentity,
  buildDisposableRunId,
  evaluateDevEnvironmentSafety,
  isCleanupRecordAllowed,
} from "./safetyGuard.mjs";
import {
  EXPECTED_MUSIC_TRACK_KEYS,
  EXPECTED_PLANS,
  MOCK_PAYMENT_POLICY,
  RESPONSIVE_VIEWPORTS,
  UI_SELECTORS,
  buildLongLuxuryDraftPayload,
} from "./fixtures.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKTREE_ROOT = path.resolve(__dirname, "..", "..");

/**
 * Complete 12-Case Authenticated E2E Test Matrix.
 */
export const E2E_TEST_CASES = [
  { id: "TC-01", area: "Auth & Builder Access", requiresLiveBackend: true, description: "Disposable test user registers/logs in, accesses /invites/builder, and receives isolated owner storage scope." },
  { id: "TC-02", area: "Plan Selection (299/499/699)", requiresLiveBackend: true, description: "Switch between Basic ₹299, Premium ₹499, Luxury ₹699; confirm server rejects forged Basic portrait/venue/crop/music payloads." },
  { id: "TC-03", area: "Bride, Groom, Venue & Cover Uploads", requiresLiveBackend: true, description: "Request signed Cloudinary upload signature and upload JPEG/PNG/WEBP (<=5MB) into all 4 photo slots; reject invalid MIME/oversize." },
  { id: "TC-04", area: "Crop, Zoom, Reposition, Replace & Remove", requiresLiveBackend: true, description: "Adjust focalX/focalY/zoom via drag and sliders, verify renderer framing, test Replace in-place and Remove slot." },
  { id: "TC-05", area: "6-Tune Music Library & Restrictions", requiresLiveBackend: true, description: "Verify Basic locks all 6 tunes, Premium/Luxury unlock all 6 with Audition/Pause, and Live Preview dock reflects selected track." },
  { id: "TC-06", area: "Draft Persistence & Reload", requiresLiveBackend: true, description: "Save draft to flipsaura_invite_dev, hard-reload browser, confirm uploaded photos, crop coordinates, and music track restore." },
  { id: "TC-07", area: "Invitation Publishing (Mocked Payment)", requiresLiveBackend: true, description: "Transition dev draft to PUBLISHED via isolated dev test harness without triggering Razorpay; verify watermark removed strictly on PUBLISHED." },
  { id: "TC-08", area: "High-Res PNG & Multi-Page A4 PDF", requiresLiveBackend: true, description: "Trigger Download PNG (2x retina, zero UI chrome) and Download Printable PDF (multi-page A4 for 6+ ceremonies) on published /i/:slug." },
  { id: "TC-09", area: "WhatsApp & Native Sharing", requiresLiveBackend: true, description: "Verify WhatsApp wa.me URI encoding, Web Share API / clipboard fallback, and strict refusal to share unpublished draft URLs." },
  { id: "TC-10", area: "Post-Publish Media Mutation Lock", requiresLiveBackend: true, description: "PATCH published invitation with bridePhoto/groomPhoto/venuePhoto/coverPhotoCrop/gallery/music -> expect HTTP 403 Forbidden." },
  { id: "TC-11", area: "Mobile Responsiveness (360/390/768px)", requiresLiveBackend: false, description: "Verify zero horizontal overflow and zero overlapping controls across 360×800, 390×844, 768×1024, and 1440×900." },
  { id: "TC-12", area: "Ownership & Authorization Isolation", requiresLiveBackend: true, description: "Secondary disposable user attempts GET/PATCH/DELETE/share on Owner's invitation -> expect HTTP 403 Forbidden." },
];

function assert(cond, msg) {
  if (!cond) throw new Error(`HARNESS VALIDATION FAILED: ${msg}`);
}

/**
 * Recursively collects JSX/JS files under a directory for offline selector parity verification.
 */
function collectSourceText(dir) {
  let combined = "";
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      combined += collectSourceText(full);
    } else if (/\.(jsx?|mjs)$/.test(entry.name)) {
      combined += "\n" + fs.readFileSync(full, "utf8");
    }
  }
  return combined;
}

/**
 * Formats standardized E2E execution/failure report.
 */
export function formatFailureReport(caseId, area, expected, actual, severity = "HIGH") {
  return {
    caseId,
    area,
    severity,
    status: "FAIL",
    expected,
    actual,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Runs 100% OFFLINE validation of the entire Phase 6 E2E harness:
 * - Zero MongoDB connections
 * - Zero Cloudinary network calls
 * - Zero Razorpay calls
 * - Zero `.env` reads or mutations
 */
export async function runOfflineHarnessValidation() {
  const results = [];
  const recordPass = (check, detail) => results.push({ check, status: "PASS", detail });

  // 1. Verify all 12 E2E test cases are defined with unique IDs
  assert(E2E_TEST_CASES.length === 12, "Must define exactly 12 E2E test cases");
  const uniqueIds = new Set(E2E_TEST_CASES.map((t) => t.id));
  assert(uniqueIds.size === 12, "All 12 test case IDs must be unique");
  recordPass("test_case_matrix", "12 unique test cases (TC-01..TC-12) defined");

  // 2. Verify Safety Guard rejects production, flipsaura_staging, dvvpsnea0, rzp_live_, and remote URLs
  const prodBlock = evaluateDevEnvironmentSafety({
    NODE_ENV: "development",
    MONGODB_URI: "mongodb+srv://u:p@cluster0.uldltgr.mongodb.net/Flipsaura-Website",
    CLOUDINARY_CLOUD_NAME: "dvvpsnea0",
    RAZORPAY_KEY_ID: "rzp_live_123456",
    E2E_API_BASE_URL: "https://api.beplanr.com",
  });
  assert(prodBlock.safe === false && prodBlock.errors.length >= 4, "Safety guard must block production/live configs");

  const stagingBlock = evaluateDevEnvironmentSafety({
    NODE_ENV: "development",
    MONGODB_URI: "mongodb+srv://u:p@flipsaura-staging.mongodb.net/flipsaura_staging",
    CLOUDINARY_CLOUD_NAME: "dev-cloud",
  });
  assert(stagingBlock.safe === false, "Safety guard must block flipsaura_staging");

  const safeDevPass = evaluateDevEnvironmentSafety({
    NODE_ENV: "development",
    MONGODB_URI: "mongodb+srv://beplanr_invite_dev:DevPass123@flipsaura-invite-dev-cl.j4ctpdu.mongodb.net/flipsaura_invite_dev",
    CLOUDINARY_CLOUD_NAME: "dev-invite-cloud",
    E2E_API_BASE_URL: "http://127.0.0.1:5000",
    E2E_WEB_BASE_URL: "http://127.0.0.1:5173",
  });
  assert(safeDevPass.safe === true, `Valid isolated dev config must pass: ${JSON.stringify(safeDevPass.errors)}`);
  recordPass("safety_guard_isolation", "Blocks production, flipsaura_staging, dvvpsnea0, rzp_live_, and non-localhost URLs");

  // 3. Verify Cleanup Safeguards block real/existing records and allow only disposable e2e_invite_qa_ records
  const runId = buildDisposableRunId(1733770000000);
  const id = buildDisposableIdentity(runId);
  assert(isCleanupRecordAllowed({ email: id.ownerEmail }) === true, "Allows disposable test owner email");
  assert(isCleanupRecordAllowed({ slug: `${id.slugPrefix}-test` }) === true, "Allows disposable test slug");
  assert(isCleanupRecordAllowed({ email: "real.customer@gmail.com" }) === false, "Blocks real user email from cleanup");
  assert(isCleanupRecordAllowed({ slug: "rohan-weds-ananya" }) === false, "Blocks real invitation slug from cleanup");

  let refusedRealRecord = false;
  try {
    assertCleanupTargetSafe({ email: "flipsaura187@gmail.com" });
  } catch {
    refusedRealRecord = true;
  }
  assert(refusedRealRecord === true, "assertCleanupTargetSafe must throw on non-test record");
  recordPass("cleanup_safeguards", "Only records prefixed with e2e_invite_qa_ / e2e-invite-qa- can be deleted");

  // 4. Verify UI Selector Parity against actual Frontend source files
  const invitesUiSrc = collectSourceText(
    path.join(WORKTREE_ROOT, "frontend", "src", "components", "invites")
  );
  const missingSelectors = [];
  for (const [name, testId] of Object.entries(UI_SELECTORS)) {
    const dynamicPrefix = testId.replace(/-(basic|premium|luxury)$/, "-");
    const found =
      invitesUiSrc.includes(testId) ||
      (dynamicPrefix !== testId && invitesUiSrc.includes(dynamicPrefix));
    if (!found) {
      missingSelectors.push(`${name} (${testId})`);
    }
  }
  assert(
    missingSelectors.length === 0,
    `UI selectors missing from frontend source: ${missingSelectors.join(", ")}`
  );
  recordPass(
    "ui_selector_parity",
    `All ${Object.keys(UI_SELECTORS).length} data-testid selectors verified in frontend components`
  );

  // 5. Verify Fixtures & Long Luxury Payload pass real Backend Sanitization & Package Validation offline
  process.env.CLOUDINARY_CLOUD_NAME = "dev-test-cloud";
  const backendUtils = await import(
    pathToFileURL(path.join(WORKTREE_ROOT, "Backend", "lib", "invitationUtils.js")).href
  );
  const { DEFAULT_INVITATION_PACKAGES } = await import(
    pathToFileURL(path.join(WORKTREE_ROOT, "Backend", "scripts", "seedInvitations.js")).href
  );
  const pkgByCode = Object.fromEntries(DEFAULT_INVITATION_PACKAGES.map((p) => [p.code, p]));

  const longPayload = buildLongLuxuryDraftPayload("dev-test-cloud", id.slugPrefix);
  const sanitized = backendUtils.sanitizeContentPayload(longPayload.content);
  assert(sanitized.ok === true, `Long Luxury fixture must sanitize cleanly: ${sanitized.error || ""}`);

  const luxuryValid = backendUtils.validateContentAgainstPackage(sanitized.content, pkgByCode.luxury);
  assert(luxuryValid.ok === true, `Long Luxury fixture must pass Luxury limits: ${JSON.stringify(luxuryValid.errors)}`);

  const basicRejected = backendUtils.validateContentAgainstPackage(sanitized.content, pkgByCode.basic);
  assert(basicRejected.ok === false && basicRejected.errors.length >= 4, "Long Luxury fixture must be rejected on Basic");
  recordPass("fixture_backend_compatibility", "6-event Luxury fixture passes Luxury limits & fails Basic enforcement");

  // 6. Verify Plan Matrix, Music Track Keys & Mock Payment Policy
  assert(EXPECTED_PLANS.basic.priceInr === 299 && EXPECTED_PLANS.premium.priceInr === 499 && EXPECTED_PLANS.luxury.priceInr === 699, "Pricing 299/499/699");
  assert(EXPECTED_MUSIC_TRACK_KEYS.length === 6, "6 music tracks");
  assert(RESPONSIVE_VIEWPORTS.length === 4, "4 responsive viewports configured (360, 390, 768, 1440)");
  assert(MOCK_PAYMENT_POLICY.allowRealRazorpayCalls === false, "Real Razorpay calls disabled");
  recordPass("mock_payment_and_matrix", "Pricing 299/499/699, 6 tracks, 4 viewports, and zero-Razorpay mock policy verified");

  return {
    mode: "OFFLINE_VALIDATION_ONLY",
    overallStatus: "PASS",
    passedCount: results.length,
    failedCount: 0,
    testPrefix: TEST_RUN_PREFIX,
    checks: results,
  };
}

// CLI Entrypoint
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = new Set(process.argv.slice(2));

  if (args.has("--offline-validate") || args.has("--dry-run") || !args.has("--confirm-dev-e2e")) {
    runOfflineHarnessValidation()
      .then((summary) => {
        console.log(JSON.stringify(summary, null, 2));
        process.exit(0);
      })
      .catch((err) => {
        console.error(JSON.stringify(formatFailureReport("HARNESS", "Offline Validation", "PASS", err.message), null, 2));
        process.exit(1);
      });
  } else {
    // Live authenticated E2E mode requires explicit --confirm-dev-e2e AND passing safetyGuard
    const safety = evaluateDevEnvironmentSafety(process.env);
    if (!safety.safe) {
      console.error(
        JSON.stringify(
          {
            mode: "LIVE_DEV_E2E_BLOCKED",
            reason: "Environment safety guard failed. Refusing to connect.",
            errors: safety.errors,
          },
          null,
          2
        )
      );
      process.exit(2);
    }
    console.log(
      JSON.stringify(
        {
          mode: "LIVE_DEV_E2E_READY",
          message:
            "Safety guard passed for flipsaura_invite_dev. Execute with explicit user approval after starting local Backend (:5000) and Frontend (:5173).",
          testCases: E2E_TEST_CASES.map((t) => `${t.id}: ${t.area}`),
        },
        null,
        2
      )
    );
  }
}
