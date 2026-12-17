import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import http from "node:http";
import { PassThrough } from "node:stream";
import jwt from "jsonwebtoken";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_ROOT = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(BACKEND_ROOT, "..");
const FRONTEND_ROOT = path.join(REPO_ROOT, "frontend");

process.env.BEPLANR_SKIP_LISTEN = "1";

const origEnv = { ...process.env };

const authMod = await import(pathToFileURL(path.join(BACKEND_ROOT, "middleware", "auth.js")).href);
const indexMod = await import(pathToFileURL(path.join(BACKEND_ROOT, "index.js")).href);
const { renderOpenGraphHtml } = await import(
  pathToFileURL(path.join(BACKEND_ROOT, "lib", "invitationUtils.js")).href
);

function invokeRequireAuth(headers = {}, cookies = {}) {
  return new Promise((resolve) => {
    const req = { headers, cookies };
    let statusCode = 200;
    let payload = null;
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(body) {
        payload = body;
        resolve({ statusCode, body: payload, nextCalled: false });
      },
    };
    authMod.requireAuth(req, res, () => {
      resolve({ statusCode, body: null, nextCalled: true, user: req.user });
    });
  });
}

function runExpressRequest({ method = "GET", url = "/health", headers = {} }) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout on ${method} ${url}`)), 3000);
    const socket = new PassThrough();
    socket.remoteAddress = "127.0.0.1";
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = Object.fromEntries(
      Object.entries({ host: "127.0.0.1:5000", ...headers }).map(([k, v]) => [k.toLowerCase(), v])
    );

    const res = new http.ServerResponse(req);
    const outSocket = new PassThrough();
    outSocket.writable = true;
    res.assignSocket(outSocket);

    const chunks = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      return origWrite(chunk, encoding, cb);
    };
    res.end = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      clearTimeout(timer);
      const body = Buffer.concat(chunks).toString("utf8");
      const out = { status: res.statusCode, headers: res.getHeaders(), body };
      origEnd(chunk, encoding, cb);
      resolve(out);
    };
    res.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });

    indexMod.app.handle(req, res, (err) => {
      clearTimeout(timer);
      if (err) reject(err);
    });
  });
}

try {
  // =========================================================================
  // 1. JWT Production Security Tests
  // =========================================================================
  process.env.NODE_ENV = "production";
  delete process.env.JWT_SECRET;

  assert.equal(authMod.validateJwtSecurityConfig().ok, false);
  assert.throws(() => authMod.validateJwtSecurityConfig({ allowThrow: true }));
  assert.throws(() => authMod.signToken({ uid: "user-prod-missing" }));

  const forgedDevToken = jwt.sign({ uid: "user-prod-missing" }, "dev-only-secret", {
    expiresIn: "1h",
  });
  assert.equal(
    authMod.verifyToken(forgedDevToken),
    null,
    "Production verifyToken must never verify against dev-only-secret when JWT_SECRET is missing"
  );

  const authFailMissing = await invokeRequireAuth({
    authorization: `Bearer ${forgedDevToken}`,
  });
  assert.equal(
    authFailMissing.statusCode,
    500,
    "requireAuth must fail closed when production JWT_SECRET is missing"
  );
  assert.equal(authFailMissing.nextCalled, false);

  for (const weakSecret of [
    "dev-only-secret",
    "secret",
    "your_jwt_secret_key_here",
    "short_secret_1234567890",
  ]) {
    process.env.JWT_SECRET = weakSecret;
    assert.equal(
      authMod.validateJwtSecurityConfig().ok,
      false,
      `Must reject weak/placeholder secret "${weakSecret}" in production`
    );
    assert.throws(() => authMod.signToken({ uid: "user-weak" }));
    const forgedWeak = jwt.sign({ uid: "user-weak" }, weakSecret, { expiresIn: "1h" });
    assert.equal(authMod.verifyToken(forgedWeak), null);
  }

  // Startup fail-closed check via actual Node subprocess (no listen / no DB connection allowed)
  for (const badSecret of ["", "dev-only-secret", "too-short"]) {
    const proc = spawnSync(process.execPath, [path.join(BACKEND_ROOT, "index.js")], {
      cwd: BACKEND_ROOT,
      env: {
        ...process.env,
        NODE_ENV: "production",
        BEPLANR_SKIP_LISTEN: "0",
        JWT_SECRET: badSecret,
      },
      encoding: "utf8",
      timeout: 5000,
    });
    assert.notEqual(
      proc.status,
      0,
      `Backend startup must abort cleanly in production for invalid JWT_SECRET="${badSecret}"`
    );
    assert.match(
      `${proc.stderr}${proc.stdout}`,
      /JWT_SECRET/,
      "Startup failure output must report JWT_SECRET misconfiguration"
    );
  }

  // Strong production secret (>= 32 chars)
  process.env.JWT_SECRET = "prod_strong_random_jwt_secret_key_at_least_32_bytes_2026";
  assert.equal(authMod.validateJwtSecurityConfig().ok, true);
  const prodToken = authMod.signToken({ uid: "user-prod-ok" });
  assert.equal(authMod.verifyToken(prodToken)?.uid, "user-prod-ok");
  assert.equal(authMod.verifyToken(forgedDevToken), null);

  // Local development preservation
  process.env.NODE_ENV = "development";
  delete process.env.JWT_SECRET;
  assert.equal(authMod.validateJwtSecurityConfig().ok, true);
  const devToken = authMod.signToken({ uid: "user-dev-fallback" });
  assert.equal(authMod.verifyToken(devToken)?.uid, "user-dev-fallback");

  process.env.JWT_SECRET = "local-dev-override";
  assert.equal(authMod.validateJwtSecurityConfig().ok, true);
  const devCustomToken = authMod.signToken({ uid: "user-dev-custom" });
  assert.equal(authMod.verifyToken(devCustomToken)?.uid, "user-dev-custom");
  assert.equal(authMod.verifyToken(devToken), null);

  console.log("PASS [1/3]: JWT production fail-closed & local dev regression tests passed.");

  // =========================================================================
  // 2. Razorpay Environment Guard Tests (frontend/src/pages/invite-builder.jsx)
  // =========================================================================
  const inviteBuilderPath = path.join(FRONTEND_ROOT, "src", "pages", "invite-builder.jsx");
  const inviteBuilderSource = fs.readFileSync(inviteBuilderPath, "utf8");
  assert.ok(
    !inviteBuilderSource.includes("RAZORPAY_KEY_SECRET") &&
      !inviteBuilderSource.includes("RAZORPAY_WEBHOOK_SECRET") &&
      !inviteBuilderSource.includes("rzp_live_test") &&
      !/rzp_live_[A-Za-z0-9]{6,}/.test(inviteBuilderSource),
    "Frontend invite-builder.jsx must never embed Razorpay secrets or concrete live key IDs"
  );

  const viteMod = await import(
    pathToFileURL(path.join(FRONTEND_ROOT, "node_modules", "vite", "dist", "node", "index.js")).href
  );
  const viteServer = await viteMod.createServer({
    root: FRONTEND_ROOT,
    configFile: path.join(FRONTEND_ROOT, "vite.config.js"),
    resolve: {
      alias: {
        "@": path.join(FRONTEND_ROOT, "src"),
      },
    },
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
    logLevel: "silent",
  });

  try {
    const builderMod = await viteServer.ssrLoadModule("/src/pages/invite-builder.jsx");
    const myInvitationsMod = await viteServer.ssrLoadModule(
      "/src/components/invites/MyInvitationsSection.jsx"
    );
    const { evaluateRazorpayKeyPolicy } = builderMod;
    assert.equal(typeof evaluateRazorpayKeyPolicy, "function");
    assert.equal(typeof myInvitationsMod.default, "function");

    const myInvitationsPath = path.join(
      FRONTEND_ROOT,
      "src",
      "components",
      "invites",
      "MyInvitationsSection.jsx"
    );
    const myInvitationsSource = fs.readFileSync(myInvitationsPath, "utf8");
    assert.ok(
      !myInvitationsSource.includes("RAZORPAY_KEY_SECRET") &&
        !myInvitationsSource.includes("RAZORPAY_WEBHOOK_SECRET") &&
        !/rzp_live_[A-Za-z0-9]{6,}/.test(myInvitationsSource),
      "MyInvitationsSection.jsx must never embed Razorpay secrets or concrete live key IDs"
    );
    assert.match(
      myInvitationsSource,
      /import\s*\{\s*evaluateRazorpayKeyPolicy\s*\}\s*from\s*["']@\/pages\/invite-builder["']/,
      "MyInvitationsSection.jsx must reuse evaluateRazorpayKeyPolicy from invite-builder"
    );
    const upgradePolicyIdx = myInvitationsSource.indexOf("evaluateRazorpayKeyPolicy({ keyId })");
    const upgradeSdkIdx = myInvitationsSource.indexOf("loadRazorpayCheckoutSdk()", upgradePolicyIdx);
    const upgradeRzpIdx = myInvitationsSource.indexOf("new window.Razorpay(", upgradePolicyIdx);
    assert.ok(
      upgradePolicyIdx > -1 && upgradeSdkIdx > upgradePolicyIdx && upgradeRzpIdx > upgradeSdkIdx,
      "Upgrade flow must enforce evaluateRazorpayKeyPolicy before loading SDK or opening Razorpay"
    );

    // Default env path (omitting razorpayMode) allows both live (real) & test Razorpay keys cleanly
    const defaultEnvTest = evaluateRazorpayKeyPolicy({ keyId: "rzp_test_default_env_ok" });
    assert.equal(defaultEnvTest.allowed, true);
    assert.equal(defaultEnvTest.mode, "test");
    const defaultEnvLive = evaluateRazorpayKeyPolicy({ keyId: "rzp_live_default_env_ok" });
    assert.equal(defaultEnvLive.allowed, true);
    assert.equal(defaultEnvLive.mode, "live");

    for (const defaultMode of [undefined, "", "auto"]) {
      const okTest = evaluateRazorpayKeyPolicy({
        keyId: "rzp_test_1DP5mmOlF5G5ag",
        razorpayMode: defaultMode,
      });
      assert.equal(okTest.allowed, true, `Mode ${String(defaultMode)} should allow rzp_test_`);

      const okLiveDefault = evaluateRazorpayKeyPolicy({
        keyId: "rzp_live_1DP5mmOlF5G5ag",
        razorpayMode: defaultMode,
      });
      assert.equal(okLiveDefault.allowed, true, `Mode ${String(defaultMode)} should allow rzp_live_`);
    }

    // Explicit test mode allows rzp_test_ and rejects rzp_live_
    const okExplicitTest = evaluateRazorpayKeyPolicy({
      keyId: "rzp_test_1DP5mmOlF5G5ag",
      razorpayMode: "test",
    });
    assert.equal(okExplicitTest.allowed, true);
    assert.equal(okExplicitTest.mode, "test");
    const blockedLiveInTest = evaluateRazorpayKeyPolicy({
      keyId: "rzp_live_1DP5mmOlF5G5ag",
      razorpayMode: "test",
    });
    assert.equal(blockedLiveInTest.allowed, false);
    assert.match(blockedLiveInTest.error, /Test Mode/i);

    // Explicit live mode allows rzp_live_ and rejects rzp_test_
    const okLive = evaluateRazorpayKeyPolicy({
      keyId: "rzp_live_9876543210abc",
      razorpayMode: "live",
    });
    assert.equal(okLive.allowed, true);
    assert.equal(okLive.mode, "live");

    const blockedTestInLive = evaluateRazorpayKeyPolicy({
      keyId: "rzp_test_9876543210abc",
      razorpayMode: "live",
    });
    assert.equal(blockedTestInLive.allowed, false);

    // Missing / malformed keys rejected in all modes
    for (const mode of ["test", "live"]) {
      assert.equal(evaluateRazorpayKeyPolicy({ keyId: "", razorpayMode: mode }).allowed, false);
      assert.equal(
        evaluateRazorpayKeyPolicy({ keyId: "pk_live_123", razorpayMode: mode }).allowed,
        false
      );
    }
  } finally {
    await viteServer.close();
  }

  console.log("PASS [2/3]: Razorpay environment-aware guard regression tests passed.");

  // =========================================================================
  // 3. Vercel OpenGraph Crawler Routing & OG Payload Tests
  // =========================================================================
  const rootVercelRaw = fs.readFileSync(path.join(REPO_ROOT, "vercel.json"), "utf8");
  const frontendVercelRaw = fs.readFileSync(path.join(FRONTEND_ROOT, "vercel.json"), "utf8");
  assert.equal(
    rootVercelRaw.trim(),
    frontendVercelRaw.trim(),
    "Root and frontend vercel.json files must stay synchronized"
  );

  const vercelConfig = JSON.parse(rootVercelRaw);
  assert.ok(Array.isArray(vercelConfig.rewrites) && vercelConfig.rewrites.length === 2);
  const [ogRule, spaRule] = vercelConfig.rewrites;
  assert.equal(ogRule.source, "/i/:slug");
  assert.equal(
    ogRule.destination,
    "https://flipsaura-wedding-website.onrender.com/api/invitations/og/:slug"
  );
  assert.equal(spaRule.source, "/(.*)");
  assert.equal(spaRule.destination, "/index.html");

  const uaHasRule = ogRule.has?.find((h) => h.type === "header" && h.key === "user-agent");
  assert.ok(uaHasRule?.value, "OG rewrite rule must inspect User-Agent header");
  const vercelUaRegex = new RegExp(uaHasRule.value);

  function simulateVercelRewrite(pathname, userAgent = "") {
    const inviteMatch = pathname.match(/^\/i\/([^/?#]+)$/);
    if (inviteMatch && vercelUaRegex.test(userAgent)) {
      return ogRule.destination.replace(":slug", inviteMatch[1]);
    }
    return spaRule.destination;
  }

  for (const botUa of [
    "WhatsApp/2.24.10.81 A",
    "whatsapp/2.0",
    "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    "Facebot",
    "Twitterbot/1.0",
    "LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)",
    "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
    "TelegramBot (like TwitterBot)",
    "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)",
  ]) {
    assert.equal(
      simulateVercelRewrite("/i/ananya-weds-rohan", botUa),
      "https://flipsaura-wedding-website.onrender.com/api/invitations/og/ananya-weds-rohan",
      `Bot UA "${botUa}" must route /i/:slug to backend OG endpoint`
    );
  }

  for (const browserUa of [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1",
  ]) {
    assert.equal(
      simulateVercelRewrite("/i/ananya-weds-rohan", browserUa),
      "/index.html",
      "Normal browser GET /i/:slug must preserve SPA routing"
    );
  }

  for (const unrelatedPath of [
    "/",
    "/categories/photography",
    "/product/66c9e0b1a2b3c4d5e6f70809",
    "/invitations",
    "/checkout",
    "/account",
  ]) {
    assert.equal(
      simulateVercelRewrite(unrelatedPath, "WhatsApp/2.24.10.81 A"),
      "/index.html",
      `Unrelated route ${unrelatedPath} must preserve SPA routing even for crawler UA`
    );
  }

  const sampleOgHtml = renderOpenGraphHtml({
    slug: "ananya-weds-rohan",
    content: {
      brideName: "Ananya",
      groomName: "Rohan",
      weddingDateText: "14 December 2026",
      city: "Patna",
      coverImageUrl: "https://res.cloudinary.com/demo/image/upload/v1/invite.jpg",
    },
  });
  assert.match(sampleOgHtml, /<meta property="og:title" content="[^"]*Ananya/);
  assert.match(sampleOgHtml, /<meta property="og:url" content="https:\/\/beplanr\.com\/i\/ananya-weds-rohan"/);

  process.env.NODE_ENV = "production";
  const badSlugRes = await runExpressRequest({ method: "GET", url: "/api/invitations/og/x" });
  assert.equal(badSlugRes.status, 404);
  assert.match(badSlugRes.body, /Not Found/);

  console.log("PASS [3/3]: Vercel OpenGraph crawler routing & OG rendering regression tests passed.");
} finally {
  process.env = origEnv;
}
