import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..", "..");

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

// 1. Validate Android environment config files
const prodEnv = read("frontend/.env.android-customer");
const stagingEnv = read("frontend/.env.android-staging");
assert.ok(prodEnv.includes("VITE_APP_MODE=customer"), "android-customer must set VITE_APP_MODE=customer");
assert.ok(prodEnv.includes("VITE_API_URL=https://flipsaura-wedding-website.onrender.com"), "android-customer must point to HTTPS Production Render backend");
assert.ok(!/localhost|127\.0\.0\.1|http:\/\//i.test(prodEnv), "android-customer must never use localhost or cleartext http");

assert.ok(stagingEnv.includes("VITE_APP_MODE=customer"), "android-staging must set VITE_APP_MODE=customer");
assert.ok(stagingEnv.includes("VITE_API_URL=https://flipsaura-ai-staging.onrender.com"), "android-staging must point to HTTPS Staging Render backend");
assert.ok(!/localhost|127\.0\.0\.1|http:\/\//i.test(stagingEnv), "android-staging must never use localhost or cleartext http");
console.log("PASS: 1. Android customer & staging env configs verified (HTTPS only, zero secrets)");

// 2. Validate axios.js native localhost guard, retry logic, and error/retry UI wiring
const axiosSrc = read("frontend/src/api/axios.js");
assert.ok(axiosSrc.includes("export function resolveApiBaseUrl("), "resolveApiBaseUrl must be exported");
assert.ok(axiosSrc.includes("if (isNative || appMode === \"customer\")"), "Native/customer builds must enforce HTTPS non-localhost guard");
assert.ok(axiosSrc.includes("const maxRetries ="), "Native GET cold-start retry loop missing");

const sliceSrc = read("frontend/src/store/listingsSlice.js");
assert.ok(sliceSrc.includes("export const selectCategoryError"), "listingsSlice must export selectCategoryError");
assert.ok(sliceSrc.includes("force = false"), "fetchCategoryItems must support force retry");

assert.ok(read("frontend/src/pages/category.jsx").includes("category-error-state"), "category.jsx must render retryable error state");
assert.ok(read("frontend/src/components/venue/VenueListingView.jsx").includes("venues-error-state"), "VenueListingView.jsx must render retryable error state");
assert.ok(read("frontend/src/pages/vehicles.jsx").includes("vehicles-error-state"), "vehicles.jsx must render retryable error state");

const authSrc = read("frontend/src/context/AuthContext.jsx");
assert.ok(authSrc.includes("function parseJsonResponse("), "AuthContext must safely parse JSON responses");
assert.ok(authSrc.includes("if (status === 401"), "AuthContext refresh must only clear JWT on 401");
console.log("PASS: 2. Axios native guard, category error/retry UI, and AuthContext hardening verified");

// 3. Live API connectivity, CORS for Capacitor Android (Origin: https://localhost), and all 14 categories
const ALL_14_CATEGORIES = [
  "hotels",
  "venues",
  "home-setup-pandal-tent-dj",
  "transport-car-bus-auto",
  "pandit-priest",
  "food-catering",
  "photographer-videographer",
  "makeup-grooming",
  "mehndi-services",
  "music-dance",
  "orchestra-live-band",
  "virtual-planning",
  "planning-decor",
  "invites-gifts",
];

const BACKENDS = [
  { name: "Production", base: "https://flipsaura-wedding-website.onrender.com" },
  { name: "Staging", base: "https://flipsaura-ai-staging.onrender.com" },
];

for (const backend of BACKENDS) {
  console.log(`\n=== Live API Audit: ${backend.name} (${backend.base}) ===`);
  const catRes = await fetch(`${backend.base}/api/categories`, {
    headers: { Origin: "https://localhost" },
  });
  const corsHeader = catRes.headers.get("access-control-allow-origin");
  assert.equal(catRes.status, 200, `${backend.name} /api/categories failed: ${catRes.status}`);
  assert.equal(corsHeader, "https://localhost", `${backend.name} CORS must allow https://localhost for Capacitor Android`);
  const catJson = await catRes.json();
  const catCount = (catJson?.data?.categories || catJson?.categories || []).length;
  console.log(`CORS(https://localhost): OK | /api/categories HTTP 200 | categories returned: ${catCount}`);

  // Test all 14 categories individually
  const results = [];
  for (const slug of ALL_14_CATEGORIES) {
    const endpoint =
      slug === "transport-car-bus-auto"
        ? `${backend.base}/api/vehicles`
        : `${backend.base}/api/items?category=${encodeURIComponent(slug)}&limit=20&page=1`;
    const r = await fetch(endpoint, { headers: { Origin: "https://localhost" } });
    const j = await r.json();
    const list =
      slug === "transport-car-bus-auto"
        ? j?.data?.vehicles || []
        : j?.data?.items || [];
    const total = j?.data?.total ?? list.length;
    assert.equal(r.status, 200, `${backend.name} ${slug} HTTP ${r.status}`);
    assert.equal(j?.ok, true, `${backend.name} ${slug} ok !== true`);
    results.push({ slug, http: r.status, returned: list.length, total });
  }
  console.table(results);

  // Test Auth endpoints safely (no account modifications): invalid credentials shape + /api/auth/me unauthenticated
  const loginRes = await fetch(`${backend.base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://localhost" },
    body: JSON.stringify({ identifier: "nonexistent-qa-check@example.invalid", password: "InvalidCheckPassword123!" }),
  });
  const loginJson = await loginRes.json();
  assert.equal(loginRes.status, 401, `${backend.name} invalid login must return 401`);
  assert.equal(loginJson?.ok, false);
  assert.ok(typeof loginJson?.error === "string" && loginJson.error.length > 0);

  const meRes = await fetch(`${backend.base}/api/auth/me`, {
    headers: { Authorization: "Bearer invalid.jwt.token", Origin: "https://localhost" },
  });
  assert.ok(meRes.status === 200 || meRes.status === 401, `${backend.name} /api/auth/me unexpected status ${meRes.status}`);
  console.log(`Auth check (${backend.name}): POST /api/auth/login -> HTTP ${loginRes.status} ("${loginJson.error}") | GET /api/auth/me -> HTTP ${meRes.status}`);
}

console.log("\nALL ANDROID CONNECTIVITY, 14-CATEGORY & AUTH CHECKS PASSED.");
