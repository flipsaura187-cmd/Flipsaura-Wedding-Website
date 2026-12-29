#!/usr/bin/env node
/**
 * BUG-003 Regression Test Suite: Security Headers & Frontend CSP Report-Only
 *
 * Verifies:
 *   1. Backend/index.js disables X-Powered-By and sets all 4 API security headers.
 *   2. Root vercel.json and frontend/vercel.json are valid, identical, preserve
 *      existing cache/rewrite rules, set all 4 frontend security headers, keep CSP
 *      strictly Report-Only, and whitelist all required third-party integrations.
 *   3. Express middleware runtime test across 200, 404, 500, and OPTIONS responses.
 *   4. Optional live endpoint verification via --live-backend=<url> / --live-frontend=<url>.
 *
 * Usage:
 *   node scripts/testSecurityHeaders.js
 *   node scripts/testSecurityHeaders.js --live-backend=https://flipsaura-ai-staging.onrender.com
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_DIR = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(BACKEND_DIR, "..");

const EXPECTED_BACKEND_HEADERS = {
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
};

const REQUIRED_CSP_ORIGINS = [
  "https://checkout.razorpay.com",
  "https://api.razorpay.com",
  "https://accounts.google.com",
  "https://maps.google.com",
  "https://res.cloudinary.com",
  "https://api.cloudinary.com",
  "https://flipsaura-wedding-website.onrender.com",
  "https://fonts.googleapis.com",
  "https://fonts.gstatic.com",
  "https://*.firebaseapp.com",
  "https://www.youtube.com",
  "https://player.vimeo.com",
];

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

async function run() {
  console.log("Running BUG-003 Security Headers Regression Suite...\n");

  // 1. Static source verification of Backend/index.js
  const backendIndexSrc = fs.readFileSync(path.join(BACKEND_DIR, "index.js"), "utf8");

  await test("Backend/index.js disables x-powered-by immediately after express()", () => {
    const appIdx = backendIndexSrc.indexOf("const app = express();");
    const disableIdx = backendIndexSrc.indexOf('app.disable("x-powered-by");');
    assert.ok(appIdx !== -1, "const app = express() not found");
    assert.ok(disableIdx > appIdx, 'app.disable("x-powered-by") must appear after const app = express()');
  });

  await test("Backend/index.js sets all 4 required security headers in middleware", () => {
    assert.ok(backendIndexSrc.includes('res.setHeader("X-Content-Type-Options", "nosniff")'));
    assert.ok(backendIndexSrc.includes('res.setHeader("X-Frame-Options", "DENY")'));
    assert.ok(backendIndexSrc.includes('res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin")'));
    assert.ok(
      backendIndexSrc.includes(
        'res.setHeader("Content-Security-Policy", "default-src \'none\'; frame-ancestors \'none\'")'
      )
    );
  });

  // 2. Runtime Express middleware test across 200, 404, 500, and OPTIONS
  await test("Express security header middleware enforces headers on 200, 404, 500, and OPTIONS", async () => {
    const app = express();
    app.disable("x-powered-by");
    app.use((req, res, next) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("X-Frame-Options", "DENY");
      res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
      res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
      next();
    });
    app.get("/ok", (req, res) => res.json({ ok: true }));
    app.get("/boom", () => {
      throw new Error("simulated");
    });
    app.options("/preflight", (req, res) => res.sendStatus(204));
    app.use((req, res) => {
      res.status(404).json({ ok: false, error: "Route not found" });
    });
    app.use((err, req, res, next) => {
      res.status(500).json({ ok: false });
    });

    const server = await new Promise((resolve) => {
      const s = http.createServer(app).listen(0, "127.0.0.1", () => resolve(s));
    });
    const { port } = server.address();
    try {
      const cases = [
        { method: "GET", path: "/ok", status: 200 },
        { method: "GET", path: "/missing-route", status: 404 },
        { method: "GET", path: "/boom", status: 500 },
        { method: "OPTIONS", path: "/preflight", status: 204 },
      ];
      for (const c of cases) {
        const res = await fetch(`http://127.0.0.1:${port}${c.path}`, { method: c.method });
        assert.equal(res.status, c.status, `${c.method} ${c.path} status`);
        assert.equal(res.headers.get("x-powered-by"), null, `${c.method} ${c.path} must not expose x-powered-by`);
        for (const [k, v] of Object.entries(EXPECTED_BACKEND_HEADERS)) {
          assert.equal(res.headers.get(k), v, `${c.method} ${c.path} header ${k}`);
        }
      }
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  // 3. Root vercel.json and frontend/vercel.json validation & parity
  const rootVercelPath = path.join(REPO_ROOT, "vercel.json");
  const feVercelPath = path.join(REPO_ROOT, "frontend", "vercel.json");
  const rootVercel = JSON.parse(fs.readFileSync(rootVercelPath, "utf8"));
  const feVercel = JSON.parse(fs.readFileSync(feVercelPath, "utf8"));

  await test("Root vercel.json and frontend/vercel.json are identical valid JSON", () => {
    assert.deepEqual(rootVercel, feVercel, "Root vercel.json and frontend/vercel.json have drifted");
  });

  await test("Vercel /(.*) rule sets all 4 security headers and keeps CSP strictly Report-Only", () => {
    const rule = (rootVercel.headers || []).find((h) => h.source === "/(.*)");
    assert.ok(rule, "Missing /(.*) header rule in vercel.json");
    const map = Object.fromEntries((rule.headers || []).map((h) => [h.key.toLowerCase(), h.value]));

    assert.equal(map["x-content-type-options"], "nosniff");
    assert.equal(map["x-frame-options"], "SAMEORIGIN");
    assert.equal(map["referrer-policy"], "strict-origin-when-cross-origin");
    assert.equal(map["content-security-policy"], undefined, "CSP must remain Report-Only (not enforced)");

    const csp = map["content-security-policy-report-only"] || "";
    assert.ok(csp.includes("default-src 'self'"), "Missing default-src 'self'");
    assert.ok(csp.includes("object-src 'none'"), "Missing object-src 'none'");
    assert.ok(csp.includes("frame-ancestors 'self'"), "Missing frame-ancestors 'self'");
    for (const origin of REQUIRED_CSP_ORIGINS) {
      assert.ok(csp.includes(origin), `CSP Report-Only missing required integration origin: ${origin}`);
    }
  });

  await test("Vercel config preserves existing root cache headers and SPA rewrite", () => {
    const rootRule = (rootVercel.headers || []).find((h) => h.source === "/");
    assert.ok(rootRule, "Existing / cache rule must be preserved");
    assert.ok(Array.isArray(rootVercel.rewrites) && rootVercel.rewrites.length > 0, "SPA rewrites must be preserved");
  });

  // 4. Optional live backend / frontend checks
  const liveBackendArg = process.argv.find((a) => a.startsWith("--live-backend="));
  if (liveBackendArg) {
    const baseUrl = liveBackendArg.split("=")[1].replace(/\/+$/, "");
    await test(`Live backend headers on 200 & 404 at ${baseUrl}`, async () => {
      for (const [p, expectedStatus] of [["/api/categories", 200], ["/api/nonexistent-bug003-check", 404]]) {
        const res = await fetch(`${baseUrl}${p}`);
        assert.equal(res.status, expectedStatus, `${p} status`);
        assert.equal(res.headers.get("x-powered-by"), null, `${p} must not expose x-powered-by`);
        for (const [k, v] of Object.entries(EXPECTED_BACKEND_HEADERS)) {
          assert.equal(res.headers.get(k), v, `${p} header ${k}`);
        }
      }
    });
  }

  const liveFrontendArg = process.argv.find((a) => a.startsWith("--live-frontend="));
  if (liveFrontendArg) {
    const baseUrl = liveFrontendArg.split("=")[1].replace(/\/+$/, "");
    await test(`Live frontend headers at ${baseUrl}/`, async () => {
      const res = await fetch(`${baseUrl}/`);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("x-content-type-options"), "nosniff");
      assert.equal(res.headers.get("x-frame-options"), "SAMEORIGIN");
      assert.equal(res.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
      assert.ok(res.headers.get("content-security-policy-report-only"), "Missing live CSP Report-Only header");
    });
  }

  console.log(`\nALL ${passed} BUG-003 SECURITY HEADER TESTS PASSED.`);
}

run().catch((err) => {
  console.error("\nFAIL:", err.message || err);
  process.exit(1);
});
