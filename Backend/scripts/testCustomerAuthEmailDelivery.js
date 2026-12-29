import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  sendMail,
  sendPasswordResetMail,
  sendVendorLoginMail,
  passwordResetHtml,
  bookingConfirmationHtml,
  adminBookingAlertHtml,
  vendorBookingAlertHtml,
  invitationPublishedHtml,
  isEmailServiceConfigured,
  getEmailTransportStatus,
  smtpConfig,
} from "../lib/mailer.js";
import User from "../models/User.js";
import {
  login,
  register,
  logout,
  forgotPassword,
  resetPassword,
} from "../controllers/authController.js";
import { COOKIE_NAME, signToken } from "../middleware/auth.js";
import { redisGet, redisSet, redisIncrWithTTL, redisDel } from "../lib/redis.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "../..");

let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  try {
    await fn();
    console.log(`PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error("  ", err?.stack || err?.message || err);
    failed++;
  }
}

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    cookies: [],
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    cookie(name, value, opts) {
      this.cookies.push({ name, value, opts });
      return this;
    },
  };
  return res;
}

// ---------------------------------------------------------------------------
// 1. Mailer / Resend HTTPS API / SMTP Fallback / Timeout / Template Tests
// ---------------------------------------------------------------------------

await runTest("1. Missing Resend & SMTP credentials returns skipped and configured=false", async () => {
  const emptyEnv = {};
  assert.equal(isEmailServiceConfigured(emptyEnv), false);
  assert.deepEqual(getEmailTransportStatus(emptyEnv), {
    configured: false,
    primaryProvider: "none",
    resendConfigured: false,
    smtpConfigured: false,
  });

  const res = await sendMail(
    { to: "user@example.com", subject: "Test", html: "<p>Hi</p>", text: "Hi" },
    { env: emptyEnv }
  );
  assert.equal(res.skipped, true);

  // RESEND_API_KEY without RESEND_FROM_EMAIL must NOT invent a sender address
  const partialResendEnv = { RESEND_API_KEY: "re_test_key_only" };
  assert.equal(isEmailServiceConfigured(partialResendEnv), false);
  const res2 = await sendMail(
    { to: "user@example.com", subject: "Test", html: "<p>Hi</p>", text: "Hi" },
    { env: partialResendEnv }
  );
  assert.equal(res2.skipped, true);
});

await runTest("2. Resend HTTPS API success sends once via port 443 and never invokes SMTP (no duplicates)", async () => {
  let fetchCalls = 0;
  let smtpCalls = 0;
  let capturedUrl = "";
  let capturedInit = null;

  const mockFetch = async (url, init) => {
    fetchCalls++;
    capturedUrl = url;
    capturedInit = init;
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ id: "re_msg_12345" }),
    };
  };

  const mockCreateTransport = () => {
    smtpCalls++;
    throw new Error("SMTP must not be called when Resend succeeds");
  };

  const env = {
    RESEND_API_KEY: "re_secret_test_key",
    RESEND_FROM_EMAIL: "Beplanr <noreply@beplanr.com>",
    SMTP_USER: "fallback@gmail.com",
    SMTP_PASS: "fallback_pass",
  };

  const result = await sendMail(
    {
      to: "customer@example.com",
      subject: "Reset your Beplanr password",
      html: "<p>Reset</p>",
      text: "Reset",
    },
    { env, fetchImpl: mockFetch, createTransportImpl: mockCreateTransport }
  );

  assert.equal(fetchCalls, 1);
  assert.equal(smtpCalls, 0);
  assert.equal(capturedUrl, "https://api.resend.com/emails");
  assert.equal(capturedInit.method, "POST");
  assert.equal(capturedInit.headers.Authorization, "Bearer re_secret_test_key");
  const parsedBody = JSON.parse(capturedInit.body);
  assert.equal(parsedBody.from, "Beplanr <noreply@beplanr.com>");
  assert.deepEqual(parsedBody.to, ["customer@example.com"]);
  assert.equal(result.provider, "resend");
  assert.equal(result.messageId, "re_msg_12345");
});

await runTest("3. Resend deterministic 401/422 failure fails fast without SMTP fallback or key leakage", async () => {
  let smtpCalls = 0;
  const loggedLines = [];
  const origError = console.error;
  console.error = (...args) => loggedLines.push(args.join(" "));

  try {
    const env = {
      RESEND_API_KEY: "re_super_secret_should_never_log",
      RESEND_FROM_EMAIL: "Beplanr <noreply@beplanr.com>",
      SMTP_USER: "fallback@gmail.com",
      SMTP_PASS: "fallback_pass",
    };

    const mockFetch401 = async () => ({
      ok: false,
      status: 401,
      text: async () => JSON.stringify({ message: "API key is invalid" }),
    });

    await assert.rejects(
      () =>
        sendMail(
          { to: "customer@example.com", subject: "Test", html: "<p>Hi</p>" },
          {
            env,
            fetchImpl: mockFetch401,
            createTransportImpl: () => {
              smtpCalls++;
              return { sendMail: async () => ({ messageId: "smtp_1" }) };
            },
          }
        ),
      (err) => err.provider === "resend" && err.code === "EAUTH" && err.statusCode === 401
    );

    assert.equal(smtpCalls, 0, "Must not fall back to SMTP on deterministic 401 auth error");
    assert.equal(
      loggedLines.some((l) => l.includes("re_super_secret_should_never_log")),
      false,
      "RESEND_API_KEY must never appear in logs"
    );
  } finally {
    console.error = origError;
  }
});

await runTest("4. Resend transient 503 failure falls back once to bounded SMTP when enabled", async () => {
  let smtpCalls = 0;
  const env = {
    RESEND_API_KEY: "re_test_key",
    RESEND_FROM_EMAIL: "Beplanr <noreply@beplanr.com>",
    SMTP_USER: "fallback@gmail.com",
    SMTP_PASS: "fallback_pass",
  };

  const mockFetch503 = async () => ({
    ok: false,
    status: 503,
    text: async () => JSON.stringify({ message: "Service temporarily unavailable" }),
  });

  const mockCreateTransport = (cfg) => {
    smtpCalls++;
    assert.ok(cfg.connectionTimeout <= 6000, "SMTP connectionTimeout must be bounded");
    return {
      sendMail: async () => ({ messageId: "smtp_fallback_id_1" }),
      close: () => {},
    };
  };

  const res = await sendMail(
    { to: "customer@example.com", subject: "Test", html: "<p>Hi</p>" },
    { env, fetchImpl: mockFetch503, createTransportImpl: mockCreateTransport }
  );

  assert.equal(smtpCalls, 1);
  assert.equal(res.provider, "smtp");
  assert.equal(res.messageId, "smtp_fallback_id_1");

  // When SMTP_FALLBACK_DISABLED=true, must NOT fall back
  let disabledSmtpCalls = 0;
  await assert.rejects(
    () =>
      sendMail(
        { to: "customer@example.com", subject: "Test", html: "<p>Hi</p>" },
        {
          env: { ...env, SMTP_FALLBACK_DISABLED: "true" },
          fetchImpl: mockFetch503,
          createTransportImpl: () => {
            disabledSmtpCalls++;
            return { sendMail: async () => ({ messageId: "nope" }) };
          },
        }
      ),
    (err) => err.provider === "resend" && err.statusCode === 503
  );
  assert.equal(disabledSmtpCalls, 0);
});

await runTest("5. Resend HTTPS timeout aborts cleanly with ETIMEDOUT", async () => {
  const env = {
    RESEND_API_KEY: "re_test_key",
    RESEND_FROM_EMAIL: "Beplanr <noreply@beplanr.com>",
    RESEND_TIMEOUT_MS: "1000",
  };

  const abortingFetch = (_url, init) =>
    new Promise((_resolve, reject) => {
      init.signal.addEventListener("abort", () => {
        const e = new Error("Aborted");
        e.name = "AbortError";
        reject(e);
      });
    });

  await assert.rejects(
    () =>
      sendMail(
        { to: "customer@example.com", subject: "Timeout test", html: "<p>Hi</p>" },
        { env, fetchImpl: abortingFetch }
      ),
    (err) => err.code === "ETIMEDOUT" && err.provider === "resend"
  );
});

await runTest("6. Bounded SMTP fails fast on EAUTH without retrying port 465 and avoids duplicates", async () => {
  const cfg = smtpConfig({ SMTP_USER: "a@gmail.com", SMTP_PASS: "p" });
  assert.equal(cfg.connectionTimeout, 6000);
  assert.equal(cfg.greetingTimeout, 6000);
  assert.equal(cfg.socketTimeout, 8000);

  const portsAttempted = [];
  await assert.rejects(
    () =>
      sendMail(
        { to: "customer@example.com", subject: "SMTP auth test", html: "<p>Hi</p>" },
        {
          env: { SMTP_USER: "a@gmail.com", SMTP_PASS: "badpass" },
          createTransportImpl: (c) => {
            portsAttempted.push(c.port);
            return {
              sendMail: async () => {
                const err = new Error("Invalid login");
                err.code = "EAUTH";
                throw err;
              },
              close: () => {},
            };
          },
        }
      ),
    (err) => err.code === "EAUTH"
  );
  assert.deepEqual(portsAttempted, [587], "Must not retry port 465 on EAUTH");
});

await runTest("7. Password reset email uses Beplanr branding, 24-hour expiry, and escapes HTML", async () => {
  const html = passwordResetHtml({
    name: '<script>alert("x")</script>Aditi',
    resetUrl: "https://www.beplanr.com/reset-password?token=abc123",
  });
  assert.ok(html.includes("BEPLANR"), "Reset HTML must use Beplanr branding");
  assert.ok(!/flipsaura/i.test(html), "Reset HTML must not contain legacy FlipsAura branding");
  assert.ok(html.includes("24 hours"), "Reset HTML must state 24 hours validity");
  assert.ok(!html.includes("<script>"), "Name must be HTML-escaped");

  let capturedPayload = null;
  await sendPasswordResetMail(
    {
      to: "aditi@example.com",
      name: "Aditi",
      resetUrl: "https://www.beplanr.com/reset-password?token=abc123",
    },
    {
      env: {
        RESEND_API_KEY: "re_test",
        RESEND_FROM_EMAIL: "Beplanr <noreply@beplanr.com>",
      },
      fetchImpl: async (_url, init) => {
        capturedPayload = JSON.parse(init.body);
        return { ok: true, status: 200, text: async () => JSON.stringify({ id: "re_reset_1" }) };
      },
    }
  );
  assert.equal(capturedPayload.subject, "Reset your Beplanr password");
  assert.ok(capturedPayload.text.includes("24 hours"));
  assert.ok(!/1 hour/i.test(capturedPayload.text));
  assert.ok(!/flipsaura/i.test(capturedPayload.text));
});

await runTest("8. All other transactional email templates & sendVendorLoginMail route through sendMail", async () => {
  assert.ok(bookingConfirmationHtml({ name: "Riya", itemTitle: "Hotel", bookingId: "123", amount: 5000 }).includes("Riya"));
  assert.ok(adminBookingAlertHtml({ booking: { _id: "123", name: "Riya", amount: 5000 }, item: { title: "Hotel" }, vendor: { name: "Host" } }).includes("Hotel"));
  assert.ok(vendorBookingAlertHtml({ booking: { _id: "123", name: "Riya", amount: 5000 }, item: { title: "Hotel" }, vendor: { name: "Host" } }).includes("Riya"));
  assert.ok(invitationPublishedHtml({ ownerName: "Riya", coupleTitle: "Riya & Raj", amountInr: 499 }).includes("Riya &amp; Raj"));

  const res = await sendVendorLoginMail(
    {
      to: "vendor@example.com",
      name: "Vendor",
      email: "vendor@example.com",
      password: "TempPassword1!",
      loginUrl: "https://www.beplanr.com/login",
    },
    {
      env: {
        RESEND_API_KEY: "re_test",
        RESEND_FROM_EMAIL: "Beplanr <noreply@beplanr.com>",
      },
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ id: "re_vendor_1" }),
      }),
    }
  );
  assert.equal(res.provider, "resend");
  assert.equal(res.messageId, "re_vendor_1");
});

// ---------------------------------------------------------------------------
// 2. Customer Auth Controller Tests (Isolated In-Memory Mocks, Zero DB Writes)
// ---------------------------------------------------------------------------

// Save original mongoose/User methods and env
const origFindOne = User.findOne;
const origFind = User.find;
const origEnv = { ...process.env };
const origGlobalFetch = globalThis.fetch;

// Stub dbConnect's cached connection object (mutating in-place so module-level `cached` sees it)
import mongoose from "mongoose";
if (!global._mongoose) global._mongoose = { conn: null, promise: null };
const origConn = global._mongoose.conn;
const origPromise = global._mongoose.promise;
global._mongoose.conn = mongoose.connection;
global._mongoose.promise = Promise.resolve(mongoose.connection);

// In-memory user store for controller tests
const users = [];
function makeUserDoc(data) {
  const doc = {
    _id: data._id || new mongoose.Types.ObjectId(),
    name: data.name || "Test Customer",
    email: data.email || "",
    phone: data.phone || "",
    passwordHash: data.passwordHash,
    role: data.role || "user",
    googleUid: data.googleUid || undefined,
    isPhoneVerified: data.isPhoneVerified ?? true,
    isEmailVerified: data.isEmailVerified ?? true,
    resetPasswordToken: data.resetPasswordToken ?? null,
    resetPasswordExpires: data.resetPasswordExpires ?? null,
    resetPasswordLastSent: data.resetPasswordLastSent ?? null,
    async verifyPassword(pwd) {
      return User.schema.methods.verifyPassword.call(this, pwd);
    },
    async save() {
      return this;
    },
  };
  return doc;
}

User.findOne = async (query) => {
  if (query.email) {
    return users.find((u) => u.email === query.email) || null;
  }
  if (query.$or && query.resetPasswordExpires?.$gt) {
    const now = query.resetPasswordExpires.$gt;
    const tokenVals = query.$or.map((c) => c.resetPasswordToken).filter(Boolean);
    return (
      users.find(
        (u) =>
          u.resetPasswordToken &&
          tokenVals.includes(u.resetPasswordToken) &&
          u.resetPasswordExpires &&
          new Date(u.resetPasswordExpires) > now
      ) || null
    );
  }
  return null;
};

User.find = async (query) => {
  if (query.phone?.$in) {
    return users.filter((u) => query.phone.$in.includes(u.phone));
  }
  return [];
};

// Ensure Item.find doesn't touch real DB during autoLinkAdminServicesToVendor
import Item from "../models/Item.js";
const origItemFind = Item.find;
Item.find = () => ({
  select: () => ({
    limit: () => ({
      lean: async () => [],
    }),
  }),
});

try {
  const customerHash = await User.hashPassword("CustomerPass123!");
  const customer = makeUserDoc({
    name: "Priya Sharma",
    email: "priya.test@example.com",
    phone: "+919876543210",
    passwordHash: customerHash,
  });
  users.push(customer);

  const googleOnlyHash = await User.hashPassword(crypto.randomBytes(32).toString("hex"));
  const googleCustomer = makeUserDoc({
    name: "Aarav Google",
    email: "aarav.google@example.com",
    googleUid: "google_uid_abc123",
    passwordHash: googleOnlyHash,
  });
  users.push(googleCustomer);

  await runTest("9. Existing customer email/password login succeeds and sets fa_token cookie", async () => {
    const res = createMockRes();
    await login(
      { body: { identifier: "priya.test@example.com", password: "CustomerPass123!" } },
      res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.data.user.email, "priya.test@example.com");
    assert.ok(res.body.data.token);
    assert.ok(res.cookies.some((c) => c.name === COOKIE_NAME && c.value === res.body.data.token));
  });

  await runTest("10. Customer phone login works with 10-digit and +91 variants", async () => {
    const res = createMockRes();
    await login({ body: { identifier: "9876543210", password: "CustomerPass123!" } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.data.user.phone, "+919876543210");
  });

  await runTest("11. Invalid password returns 401; Google-only user gets helpful Continue with Google hint", async () => {
    const res1 = createMockRes();
    await login({ body: { identifier: "priya.test@example.com", password: "WrongPassword!" } }, res1);
    assert.equal(res1.statusCode, 401);
    assert.equal(res1.body.error, "Invalid credentials. Incorrect password.");

    const res2 = createMockRes();
    await login({ body: { identifier: "aarav.google@example.com", password: "SomePassword!" } }, res2);
    assert.equal(res2.statusCode, 401);
    assert.ok(res2.body.error.includes("Continue with Google"));
    assert.ok(res2.body.error.includes("Forgot password?"));
    assert.ok(res2.body.error.startsWith("Invalid credentials. If you signed up with Google"));
  });

  await runTest("12. forgotPassword returns 503 BEFORE user lookup when email service is unconfigured", async () => {
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_FROM_EMAIL;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    delete process.env.EMAIL_USER;
    delete process.env.EMAIL_PASSWORD;

    const resUnknown = createMockRes();
    await forgotPassword({ body: { email: "nonexistent@example.com" } }, resUnknown);
    assert.equal(resUnknown.statusCode, 503);
    assert.equal(resUnknown.body.ok, false);

    const resKnown = createMockRes();
    await forgotPassword({ body: { email: "priya.test@example.com" } }, resKnown);
    assert.equal(resKnown.statusCode, 503);
    assert.equal(resKnown.body.ok, false);
  });

  await runTest("13. forgotPassword -> resetPassword full lifecycle (hashed token, single-use, expired, rate-limit cleanup, no token logs)", async () => {
    process.env.RESEND_API_KEY = "re_live_mock_key";
    process.env.RESEND_FROM_EMAIL = "Beplanr <noreply@beplanr.com>";

    let sentPayload = null;
    let sendCount = 0;
    globalThis.fetch = async (url, init) => {
      if (String(url).includes("api.resend.com")) {
        sendCount++;
        sentPayload = JSON.parse(init.body);
        return { ok: true, status: 200, text: async () => JSON.stringify({ id: "re_test_reset_99" }) };
      }
      return origGlobalFetch(url, init);
    };

    const logged = [];
    const origLog = console.log;
    console.log = (...a) => logged.push(a.join(" "));

    let rawToken = "";
    try {
      // Unknown email returns generic 200 and sends 0 emails
      const resUnknown = createMockRes();
      await forgotPassword({ body: { email: "nobody@example.com" } }, resUnknown);
      assert.equal(resUnknown.statusCode, 200);
      assert.equal(sendCount, 0);

      // Existing email sends 1 email and returns the exact same generic message (enumeration protection)
      const resKnown = createMockRes();
      await forgotPassword({ body: { email: "priya.test@example.com" } }, resKnown);
      assert.equal(resKnown.statusCode, 200);
      assert.equal(resKnown.body.message, resUnknown.body.message);
      assert.equal(sendCount, 1);
      assert.ok(sentPayload.html.includes("https://beplanr.com/reset-password?token=") || sentPayload.html.includes("/reset-password?token="));

      const match = sentPayload.text.match(/\/reset-password\?token=([a-f0-9]{64})/);
      assert.ok(match, "Reset link must contain 64-hex raw token");
      rawToken = match[1];

      // Stored token must be SHA-256 hash, NEVER raw token
      const expectedHash = crypto.createHash("sha256").update(rawToken).digest("hex");
      assert.equal(customer.resetPasswordToken, expectedHash);
      assert.notEqual(customer.resetPasswordToken, rawToken);

      // Raw token must NEVER be logged
      assert.equal(logged.some((l) => l.includes(rawToken)), false, "Raw reset token must never be logged");
    } finally {
      console.log = origLog;
    }

    // Simulate failed login attempts on BOTH email and phone (triggering lockout when Redis is active)
    for (let i = 0; i < 5; i++) {
      await redisIncrWithTTL("auth:login:attempts:priya.test@example.com", 900);
      await redisIncrWithTTL("auth:login:attempts:9876543210", 900);
    }

    // Expired token test
    const savedExpiry = customer.resetPasswordExpires;
    customer.resetPasswordExpires = new Date(Date.now() - 1000);
    const resExpired = createMockRes();
    await resetPassword({ body: { token: rawToken, newPassword: "NewPassword456!" }, params: {} }, resExpired);
    assert.equal(resExpired.statusCode, 400);
    customer.resetPasswordExpires = savedExpiry;

    // Valid password reset
    const resReset = createMockRes();
    await resetPassword({ body: { token: rawToken, newPassword: "NewPassword456!" }, params: {} }, resReset);
    assert.equal(resReset.statusCode, 200);
    assert.equal(resReset.body.ok, true);
    assert.equal(customer.resetPasswordToken, null);
    assert.equal(customer.resetPasswordExpires, null);

    // Both email and phone rate-limit keys must be cleared
    assert.equal(await redisGet("auth:login:attempts:priya.test@example.com"), null);
    assert.equal(await redisGet("auth:login:attempts:9876543210"), null);

    // Reused token must be rejected (single-use)
    const resReuse = createMockRes();
    await resetPassword({ body: { token: rawToken, newPassword: "AnotherPassword789!" }, params: {} }, resReuse);
    assert.equal(resReuse.statusCode, 400);

    // Customer can now log in with the new password via both email and phone
    const resNewLoginEmail = createMockRes();
    await login({ body: { identifier: "priya.test@example.com", password: "NewPassword456!" } }, resNewLoginEmail);
    assert.equal(resNewLoginEmail.statusCode, 200);

    const resNewLoginPhone = createMockRes();
    await login({ body: { identifier: "9876543210", password: "NewPassword456!" } }, resNewLoginPhone);
    assert.equal(resNewLoginPhone.statusCode, 200);
  });

  await runTest("14. forgotPassword clears token and returns 503 when email provider fails", async () => {
    process.env.RESEND_API_KEY = "re_live_mock_key";
    process.env.RESEND_FROM_EMAIL = "Beplanr <noreply@beplanr.com>";
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    await redisDel("auth:forgot:attempts:priya.test@example.com");

    globalThis.fetch = async () => ({
      ok: false,
      status: 503,
      text: async () => JSON.stringify({ message: "Resend outage" }),
    });

    const res = createMockRes();
    await forgotPassword({ body: { email: "priya.test@example.com" } }, res);
    assert.equal(res.statusCode, 503);
    assert.equal(res.body.ok, false);
    assert.equal(customer.resetPasswordToken, null, "Unused reset token must be cleared on delivery failure");
  });

  await runTest("15. logout reads fa_token cookie, clears Redis session, and clears fa_token cookie", async () => {
    const uid = String(customer._id);
    const token = signToken({ uid, role: "user" });
    await redisSet(`auth:session:${uid}`, JSON.stringify({ id: uid }), 3600);

    const res = createMockRes();
    await logout({ cookies: { [COOKIE_NAME]: token }, headers: {} }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);
    assert.equal(await redisGet(`auth:session:${uid}`), null, "Redis session must be deleted on logout");
    assert.ok(
      res.cookies.some((c) => c.name === COOKIE_NAME && c.value === "" && c.opts?.maxAge === 0),
      "fa_token cookie must be cleared"
    );

    // Static check that logout reads COOKIE_NAME (fa_token) rather than only req.cookies?.token
    const authCtrlSrc = fs.readFileSync(
      path.join(repoRoot, "Backend/controllers/authController.js"),
      "utf8"
    );
    assert.ok(
      authCtrlSrc.includes("req.cookies?.[COOKIE_NAME]"),
      "logout() must read req.cookies?.[COOKIE_NAME]"
    );
  });

  await runTest("16. BUG-002 security regression: public register rejects admin/ADMIN roles", async () => {
    for (const role of ["admin", "ADMIN"]) {
      const res = createMockRes();
      await register(
        {
          body: {
            name: "Attacker",
            email: "attacker@example.com",
            password: "Password123!",
            role,
          },
        },
        res
      );
      assert.equal(res.statusCode, 400);
      assert.equal(res.body.ok, false);
    }
  });

  await runTest("17. Frontend /login -> /forgot-password eager route & timeout handling check", async () => {
    const appRoutesSrc = fs.readFileSync(
      path.join(repoRoot, "frontend/src/routes/AppRoutes.jsx"),
      "utf8"
    );
    assert.ok(
      appRoutesSrc.includes('import ForgotPasswordPage from "@/pages/forgot-password"'),
      "ForgotPasswordPage must be eagerly imported so /login -> /forgot-password transitions immediately"
    );
    assert.ok(
      !appRoutesSrc.includes("const ForgotPasswordPage = lazyWithRetry"),
      "ForgotPasswordPage must not be lazy-loaded"
    );

    const forgotSrc = fs.readFileSync(
      path.join(repoRoot, "frontend/src/pages/forgot-password.jsx"),
      "utf8"
    );
    assert.ok(forgotSrc.includes("ECONNABORTED"), "ForgotPasswordPage must handle request timeouts cleanly");
  });
} finally {
  User.findOne = origFindOne;
  User.find = origFind;
  Item.find = origItemFind;
  globalThis.fetch = origGlobalFetch;
  global._mongoose.conn = origConn;
  global._mongoose.promise = origPromise;
  for (const k of Object.keys(process.env)) {
    if (!(k in origEnv)) delete process.env[k];
  }
  Object.assign(process.env, origEnv);
}

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
process.exit(0);
