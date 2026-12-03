import crypto from "crypto";
import net from "net";
import bcrypt from "bcryptjs";
import { z } from "zod";
import User from "../models/User.js";
import Item from "../models/Item.js";
import Room from "../models/Room.js";
import OtpRateLimit, {
  OTP_LEASE_TTL_MS,
  acquireOtpSendLease,
  assertOtpRateLimitReady,
  assertUserPhoneIndexReady,
  cancelOtpQuotaReservation,
  chargeOtpCounter,
  clearInvalidationPendingFlag,
  commitOtpQuotaReservation,
  inspectAndPersistCounter,
  isBadHintError,
  releaseOtpSendLease,
  reserveOtpQuotaSlot,
  resetTargetCounterOnSuccess,
  resetUserPhoneIndexVerificationState,
  transitionOtpSendLease,
} from "../models/OtpRateLimit.js";
import { dbConnect } from "../lib/db.js";
import { sendPasswordResetMail } from "../lib/mailer.js";
import {
  sendWhatsAppOtp,
  normalizePhoneNumber,
  maskPhoneNumber,
} from "../lib/whatsapp.js";
import {
  clearAuthCookie,
  getCurrentUser,
  setAuthCookie,
  signToken,
} from "../middleware/auth.js";
import {
  redisGet,
  redisGetJSON,
  redisSet,
  redisSetJSON,
  redisDel,
  redisAcquireLock,
  redisReleaseLock,
  redisIncrWithTTL,
  invalidateUserAuthCache,
} from "../lib/redis.js";

const LoginSchema = z.object({
  email: z.string().optional(),
  phone: z.string().optional(),
  identifier: z.string().optional(),
  password: z.string().min(1, "Password is required"),
});

export const ALLOWED_PUBLIC_ROLES = Object.freeze(["user", "customer", "vendor"]);

export const RegisterSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().min(10, "Valid 10-digit mobile number is required").max(20),
  password: z.string().min(6).max(120),
  role: z
    .string()
    .trim()
    .optional()
    .default("user")
    .refine(
      (val) => val === "" || ALLOWED_PUBLIC_ROLES.includes(val.toLowerCase()),
      {
        message:
          "Invalid account role. Public registration is only allowed for customer or vendor accounts.",
      }
    ),
  businessName: z.string().max(120).optional(),
  ownerName: z.string().max(80).optional(),
  vendorType: z.string().optional(),
  address: z.string().max(250).optional(),
  city: z.string().max(80).optional(),
  state: z.string().max(80).optional(),
  pincode: z.string().max(20).optional(),
  profilePhoto: z.string().optional(),
  coverPhoto: z.string().optional(),
  aadhar: z.string().max(16).optional(),
  pan: z.string().max(16).optional(),
});

function publicUser(user) {
  const isVendor = String(user.role || "").toLowerCase() === "vendor";
  const isApproved = Boolean(
    isVendor &&
    user.vendorProfile?.approved &&
    user.vendorProfile?.verificationStatus === "approved"
  );

  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    isPhoneVerified: Boolean(user.isPhoneVerified),
    isApproved,
    verificationStatus: user.vendorProfile?.verificationStatus || (user.vendorProfile?.approved ? "approved" : "profile_incomplete"),
    vendorProfile: isVendor
      ? {
        businessName: user.vendorProfile?.businessName || "",
        ownerName: user.vendorProfile?.ownerName || user.name || "",
        vendorType: user.vendorProfile?.vendorType || "Individual",
        city: user.vendorProfile?.city || "",
        approved: Boolean(user.vendorProfile?.approved),
        verificationStatus: user.vendorProfile?.verificationStatus || "profile_incomplete",
        profilePhoto: user.vendorProfile?.profilePhoto || "",
      }
      : undefined,
  };
}


/**
 * Automatically link admin-created listings matching a vendor's phone number to their vendor user account.
 */
export async function autoLinkAdminServicesToVendor(user) {
  if (!user || !user.phone) return;
  const cleanPhone = String(user.phone).replace(/\D/g, "").slice(-10);
  if (cleanPhone.length < 10) return;

  try {
    const phoneRegex = new RegExp(cleanPhone + "$");

    // Find all items where contactPhone matches this user's phone
    const matchingItems = await Item.find({
      contactPhone: phoneRegex,
    });

    if (matchingItems.length > 0) {
      // 1. Link items to this vendor
      await Item.updateMany(
        { contactPhone: phoneRegex },
        { $set: { vendor: user._id } }
      );

      // 2. Link rooms connected to these hotels
      const itemIds = matchingItems.map((i) => i._id);
      await Room.updateMany(
        { hotel: { $in: itemIds } },
        { $set: { vendor: user._id } }
      );

      // 3. Promote user to vendor role and mark approved
      user.role = "vendor";
      if (!user.vendorProfile) user.vendorProfile = {};
      user.vendorProfile.approved = true;
      user.vendorProfile.verificationStatus = "approved";
      if (!user.vendorProfile.businessName && matchingItems[0].title) {
        user.vendorProfile.businessName = matchingItems[0].title;
      }
      user.markModified("vendorProfile");
      await user.save();

      console.log(`[Auto-Link] Successfully linked ${matchingItems.length} items to vendor ${cleanPhone} (${user._id})`);
    }
  } catch (err) {
    console.error("[autoLinkAdminServicesToVendor Error]:", err);
  }
}

export async function login(req, res) {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    const errorMsg = parsed.error.issues?.[0]?.message || "Invalid mobile number, email, or password.";
    return res.status(400).json({ ok: false, error: errorMsg });
  }

  const rawInput = (parsed.data?.identifier || parsed.data?.email || parsed.data?.phone || "").trim();
  if (!rawInput) {
    return res.status(400).json({ ok: false, error: "Please enter your mobile number or email address." });
  }

  const isEmail = rawInput.includes("@");
  const cleanPhone = rawInput.replace(/\D/g, "").slice(-10);

  const normalizedEmail = isEmail ? rawInput.toLowerCase() : "";
  const rateLimitId = isEmail ? normalizedEmail : cleanPhone;

  // 1. Rate-limiting check: Shield against brute-force attacks via Redis (5 attempts / 15 min)
  const attemptsKey = `auth:login:attempts:${rateLimitId}`;
  const failedAttempts = await redisGet(attemptsKey);
  if (failedAttempts && Number(failedAttempts) >= 5) {
    return res.status(429).json({
      ok: false,
      error: "Too many failed login attempts. For security, please wait 15 minutes before trying again.",
    });
  }

  await dbConnect();
  console.log(`[Login Attempt] Identifier: ${rawInput}`);

  let user = null;
  if (isEmail) {
    user = await User.findOne({ email: normalizedEmail });
  } else if (cleanPhone.length >= 10) {
    const candidates = await User.find({ phone: new RegExp(cleanPhone + "$") });
    // If multiple accounts share this phone, check password prioritizing vendor/admin accounts
    const sorted = [...candidates].sort((a, b) => {
      const aIsPriv = a.role === "vendor" || a.role === "admin" ? 1 : 0;
      const bIsPriv = b.role === "vendor" || b.role === "admin" ? 1 : 0;
      return bIsPriv - aIsPriv;
    });

    for (const cand of sorted) {
      if (await cand.verifyPassword(parsed.data.password)) {
        user = cand;
        break;
      }
    }
    if (!user && sorted.length > 0) {
      user = sorted[0]; // fallback so invalid password error is triggered cleanly
    }
  }

  if (!user) {
    if (isEmail) {
      await redisSet(`auth:user:notfound:${normalizedEmail}`, "1", 60);
    }
    console.warn(`[Login Failed] User not found for: ${rawInput}`);
    return res.status(401).json({ ok: false, error: "Invalid credentials. No account found with these details." });
  }

  // 3. Strict password verification on the database user document
  const isPasswordValid = await user.verifyPassword(parsed.data.password);
  if (!isPasswordValid) {
    await redisIncrWithTTL(attemptsKey, 900); // 15 min TTL
    console.warn(`[Login Failed] Invalid password for: ${rawInput}`);
    return res.status(401).json({ ok: false, error: "Invalid credentials. Incorrect password." });
  }

  // Password matched: clear failed attempts counter
  await redisDel(attemptsKey);
  console.log(`[Login Succeeded] User: ${user.email || user.phone}, Role: ${user.role}`);

  // Ensure user phone is verified on successful login
  if (!user.isPhoneVerified) {
    user.isPhoneVerified = true;
    await user.save();
  }

  // Automatically link any services/venues/hotels created by Admin with this phone number!
  await autoLinkAdminServicesToVendor(user);

  // Check if admin email
  const configuredAdminEmail = String(process.env.ADMIN_EMAIL || "flipsaura187@gmail.com").trim().toLowerCase();
  if (user.email && user.email.toLowerCase() === configuredAdminEmail && user.role !== "admin") {
    user.role = "admin";
    await user.save();
  }

  // 4. Cache non-sensitive user metadata and active session in Redis
  await redisSetJSON(`auth:session:${user._id}`, {
    id: String(user._id),
    role: user.role,
    isPhoneVerified: Boolean(user.isPhoneVerified),
    loginAt: Date.now(),
  }, 604800); // 7 days (matches JWT expiration)

  // Cache user meta by email (if present) and by phone
  const metaPayload = {
    id: String(user._id),
    email: user.email || null,
    phone: user.phone || null,
    role: user.role,
    isPhoneVerified: Boolean(user.isPhoneVerified),
  };
  if (user.email) {
    await redisSetJSON(`auth:user:meta:${user.email.toLowerCase()}`, metaPayload, 3600);
  }
  if (user.phone) {
    const ph = String(user.phone).replace(/\D/g, "").slice(-10);
    if (ph.length >= 10) await redisSetJSON(`auth:user:meta:phone:${ph}`, metaPayload, 3600);
  }

  const token = signToken({ uid: String(user._id), role: user.role });
  setAuthCookie(res, token);

  res.json({
    ok: true,
    data: {
      user: publicUser(user),
      token,
    },
  });
}

export async function register(req, res) {
  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    const issues = parsed.error.flatten();
    const firstError = Object.values(issues.fieldErrors)?.[0]?.[0] || "Invalid input";
    return res.status(400).json({
      ok: false,
      error: firstError,
      issues,
    });
  }

  const {
    name,
    email,
    phone,
    password,
    role,
    businessName,
    ownerName,
    vendorType,
    address,
    city,
    state,
    pincode,
    profilePhoto,
    coverPhoto,
    aadhar,
    pan,
  } = parsed.data;

  const normalizedPhone = normalizePhoneNumber(phone);
  if (!normalizedPhone || normalizedPhone.length < 10) {
    return res.status(400).json({
      ok: false,
      error: "Please provide a valid 10-digit mobile number.",
    });
  }

  // Email is optional for customers; vendors must provide one
  const normalizedEmail = email && email.trim() ? email.trim().toLowerCase() : null;
  const rawNormalizedRole = String(role || "user").trim().toLowerCase() || "user";
  if (!ALLOWED_PUBLIC_ROLES.includes(rawNormalizedRole)) {
    return res.status(400).json({
      ok: false,
      error: "Invalid account role. Public registration is only allowed for customer or vendor accounts.",
    });
  }
  const normalizedRole = rawNormalizedRole === "customer" ? "user" : rawNormalizedRole;

  const configuredAdminEmail = String(process.env.ADMIN_EMAIL || "flipsaura187@gmail.com")
    .trim()
    .toLowerCase();
  if (normalizedEmail && normalizedEmail === configuredAdminEmail) {
    return res.status(403).json({
      ok: false,
      error: "This email address cannot be registered via public signup.",
    });
  }

  if (normalizedRole === "vendor" && !normalizedEmail) {
    return res.status(400).json({
      ok: false,
      error: "Email address is required for vendor registration.",
    });
  }

  // Lock key: use phone since email is optional
  const signupLockKey = `auth:signup:lock:${normalizedPhone}`;
  const lockAcquired = await redisAcquireLock(signupLockKey, 15);
  if (!lockAcquired) {
    return res.status(429).json({
      ok: false,
      error: "A registration request is already being processed. Please wait a moment.",
    });
  }

  try {
    await dbConnect();
    if (normalizedEmail) {
      await redisDel(`auth:user:notfound:${normalizedEmail}`);
    }

    // Check by phone first (primary identifier)
    let user = await User.findOne({ phone: normalizedPhone });

    if (!user && normalizedEmail) {
      // Also check by email if provided
      user = await User.findOne({ email: normalizedEmail });
    }

    if (user) {
      if (String(user.role || "").toLowerCase() === "admin") {
        return res.status(409).json({
          ok: false,
          error: "This account is already registered. Please sign in.",
        });
      }
      if (user.isPhoneVerified) {
        const conflictMsg =
          normalizedEmail && user.email === normalizedEmail
            ? "This email is already registered. Please sign in."
            : "This mobile number is already registered. Please sign in.";
        return res.status(409).json({ ok: false, error: conflictMsg });
      }
      // User exists but was never verified — update their info and complete registration
      user.name = (ownerName || name).trim();
      if (normalizedEmail) user.email = normalizedEmail;
      user.phone = normalizedPhone;
      user.passwordHash = await User.hashPassword(password);
      user.role = normalizedRole;
      if (normalizedRole === "vendor") {
        user.vendorProfile = {
          businessName: businessName?.trim() || "",
          ownerName: (ownerName || name).trim(),
          vendorType: vendorType || "Individual",
          isVehicleProvider: Boolean(
            vendorType === "Vehicle Provider" ||
            vendorType === "Vehicle Owner" ||
            String(vendorType).toLowerCase().includes("vehicle")
          ),
          address: address?.trim() || "",
          city: city?.trim() || "",
          state: state?.trim() || "",
          pincode: pincode?.trim() || "",
          profilePhoto: profilePhoto || "",
          coverPhoto: coverPhoto || "",
          aadhar: aadhar?.trim() || "",
          pan: pan?.trim() || "",
          approved: false,
          verificationStatus: "profile_incomplete",
        };
      }
    } else {
      // Brand new user
      const passwordHash = await User.hashPassword(password);
      const userDoc = {
        name: (ownerName || name).trim(),
        phone: normalizedPhone,
        passwordHash,
        role: normalizedRole,
        isPhoneVerified: false,
      };
      if (normalizedEmail) userDoc.email = normalizedEmail;
      if (normalizedRole === "vendor") {
        userDoc.vendorProfile = {
          businessName: businessName?.trim() || "",
          ownerName: (ownerName || name).trim(),
          vendorType: vendorType || "Individual",
          isVehicleProvider: Boolean(
            vendorType === "Vehicle Provider" ||
            vendorType === "Vehicle Owner" ||
            String(vendorType).toLowerCase().includes("vehicle")
          ),
          address: address?.trim() || "",
          city: city?.trim() || "",
          state: state?.trim() || "",
          pincode: pincode?.trim() || "",
          profilePhoto: profilePhoto || "",
          coverPhoto: coverPhoto || "",
          aadhar: aadhar?.trim() || "",
          pan: pan?.trim() || "",
          approved: false,
          verificationStatus: "profile_incomplete",
        };
      }
      user = new User(userDoc);
    }

    // OTP verification DISABLED — mark phone as verified immediately
    user.isPhoneVerified = true;
    user.phoneOtp = null;
    user.phoneOtpExpires = null;
    await user.save();

    // Auto-link vendor services if phone was used in admin listings
    await autoLinkAdminServicesToVendor(user);

    // DO NOT auto-login — user must sign in manually after registration
    clearAuthCookie(res);

    console.log(`[Register] New user registered: ${user.phone} / ${user.email || "no-email"} (role: ${user.role})`);

    res.status(200).json({
      ok: true,
      requiresVerification: false,
      message: "Account created successfully! Please sign in to continue.",
      data: {
        phone: user.phone,
        email: user.email || null,
      },
    });
  } finally {
    await redisReleaseLock(signupLockKey);
  }
}

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 45 * 1000;
export const OTP_MAX_VERIFY_ATTEMPTS = 5;
export const OTP_VERIFY_WINDOW_MS = 15 * 60 * 1000;
export const OTP_LOCKOUT_DURATION_MS = 15 * 60 * 1000;
export const OTP_MAX_IP_VERIFY_ATTEMPTS = 20;
export const OTP_UNKNOWN_IP_MAX_VERIFY_ATTEMPTS = 5;
export const OTP_MAX_SENDS_PER_HOUR = 5;
export const OTP_MAX_IP_SENDS_PER_HOUR = 15;
export const OTP_UNKNOWN_IP_MAX_SENDS_PER_HOUR = 5;
export const OTP_SEND_WINDOW_MS = 60 * 60 * 1000;
export const OTP_RESERVATION_TTL_MS = 30 * 1000;
export const OTP_TWILIO_VERIFY_TIMEOUT_MS = 8 * 1000;
export const OTP_PROVIDER_SEND_TIMEOUT_MS = 10 * 1000;
export const OTP_RATE_LIMIT_SECRET_MIN_LEN = 32;
const OTP_CODE_REGEX = /^\d{6}$/;
const SHA256_HEX_REGEX = /^[a-f0-9]{64}$/i;

let ephemeralOtpRateLimitKey = null;
let hasWarnedEphemeralOtpKey = false;

export function resetOtpSecurityStateForTests() {
  ephemeralOtpRateLimitKey = null;
  hasWarnedEphemeralOtpKey = false;
}

/**
 * Validates the dedicated OTP_RATE_LIMIT_SECRET (never falls back to JWT_SECRET).
 * Fails closed in production if missing or shorter than 32 characters.
 */
export function validateOtpSecurityConfig({ allowThrow = false } = {}) {
  const rawSecret =
    typeof process.env.OTP_RATE_LIMIT_SECRET === "string"
      ? process.env.OTP_RATE_LIMIT_SECRET.trim()
      : "";
  const isProd =
    String(process.env.NODE_ENV || "").trim().toLowerCase() === "production";

  if (isProd) {
    if (rawSecret.length < OTP_RATE_LIMIT_SECRET_MIN_LEN) {
      const msg = `OTP_RATE_LIMIT_SECRET must be set to at least ${OTP_RATE_LIMIT_SECRET_MIN_LEN} characters in production (never falls back to JWT_SECRET).`;
      if (allowThrow) {
        const err = new Error(msg);
        err.code = "OTP_SECRET_MISSING";
        err.statusCode = 503;
        throw err;
      }
      return { ok: false, error: msg, code: "OTP_SECRET_MISSING" };
    }
    return { ok: true, mode: "env", key: Buffer.from(rawSecret, "utf8") };
  }

  if (rawSecret.length > 0) {
    return { ok: true, mode: "env", key: Buffer.from(rawSecret, "utf8") };
  }

  if (!ephemeralOtpRateLimitKey) {
    ephemeralOtpRateLimitKey = crypto.randomBytes(32);
  }
  if (!hasWarnedEphemeralOtpKey) {
    hasWarnedEphemeralOtpKey = true;
    console.warn(
      "[OTP Security] OTP_RATE_LIMIT_SECRET is not configured; using ephemeral process-local CSPRNG HMAC key in non-production."
    );
  }
  return { ok: true, mode: "ephemeral", key: ephemeralOtpRateLimitKey };
}

export function buildOtpRateLimitKey(scope, canonicalValue) {
  const { key } = validateOtpSecurityConfig({ allowThrow: true });
  const digest = crypto
    .createHmac("sha256", key)
    .update(`${scope}:${canonicalValue}`)
    .digest("hex");
  return `${scope}:${digest}`;
}

function parseIpv6Hextets(ip) {
  const doubleColonParts = ip.split("::");
  if (doubleColonParts.length > 2) return null;

  const parseSegmentList = (segStr) => {
    if (!segStr) return [];
    const tokens = segStr.split(":");
    const nums = [];
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (!tok) return null;
      if (tok.includes(".")) {
        if (i !== tokens.length - 1) return null;
        const octets = tok.split(".");
        if (octets.length !== 4) return null;
        const bytes = octets.map((o) => Number(o));
        if (bytes.some((b) => !Number.isInteger(b) || b < 0 || b > 255)) {
          return null;
        }
        nums.push((bytes[0] << 8) | bytes[1], (bytes[2] << 8) | bytes[3]);
      } else {
        if (!/^[0-9a-fA-F]{1,4}$/.test(tok)) return null;
        nums.push(parseInt(tok, 16));
      }
    }
    return nums;
  };

  if (doubleColonParts.length === 2) {
    const left = parseSegmentList(doubleColonParts[0]);
    const right = parseSegmentList(doubleColonParts[1]);
    if (!left || !right) return null;
    const missing = 8 - left.length - right.length;
    if (missing < 1) return null;
    return [...left, ...Array(missing).fill(0), ...right];
  }

  const all = parseSegmentList(ip);
  if (!all || all.length !== 8) return null;
  return all;
}

/**
 * Canonicalizes IPv4, IPv4-mapped IPv6 (to dotted-quad IPv4), and native IPv6 (to /64 prefix).
 */
export function canonicalizeClientIp(rawIp) {
  if (typeof rawIp !== "string") {
    return { ip: "unknown", isUnknown: true };
  }
  const zoneIdx = rawIp.indexOf("%");
  const candidate = (zoneIdx >= 0 ? rawIp.slice(0, zoneIdx) : rawIp)
    .trim()
    .toLowerCase();
  const ipType = net.isIP(candidate);

  if (ipType === 4) {
    return { ip: candidate, isUnknown: false };
  }

  if (ipType === 6) {
    const h = parseIpv6Hextets(candidate);
    if (!h || h.length !== 8) {
      return { ip: "unknown", isUnknown: true };
    }
    const isIpv4Mapped =
      h[0] === 0 &&
      h[1] === 0 &&
      h[2] === 0 &&
      h[3] === 0 &&
      h[4] === 0 &&
      h[5] === 0xffff;
    if (isIpv4Mapped) {
      const o1 = (h[6] >> 8) & 0xff;
      const o2 = h[6] & 0xff;
      const o3 = (h[7] >> 8) & 0xff;
      const o4 = h[7] & 0xff;
      return { ip: `${o1}.${o2}.${o3}.${o4}`, isUnknown: false };
    }
    const prefix = h
      .slice(0, 4)
      .map((n) => n.toString(16).padStart(4, "0"))
      .join(":");
    return { ip: `${prefix}::/64`, isUnknown: false };
  }

  return { ip: "unknown", isUnknown: true };
}

/**
 * Extracts client IP using Express-resolved req.ip only (never trusting raw forwarded headers).
 */
export function getClientIpInfo(req) {
  const rawIp = req?.ip || req?.socket?.remoteAddress || "";
  const parsed = canonicalizeClientIp(rawIp);
  if (parsed.isUnknown) {
    console.warn("[OTP RateLimit] Unable to resolve valid client IP; applying strict unknown bucket.");
  }
  return parsed;
}

/**
 * Strictly validates Indian mobile input without silent last-10-digit truncation.
 * Returns canonical 10-digit national string or null if invalid.
 */
export function parseCanonicalIndianMobile(rawPhone) {
  if (typeof rawPhone !== "string") return null;
  const trimmed = rawPhone.trim();
  if (!trimmed || trimmed.length > 24) return null;
  if (!/^[\d\s+\-()]+$/.test(trimmed)) return null;

  const compact = trimmed.replace(/[\s\-()]/g, "");
  if ((compact.match(/\+/g) || []).length > 1) return null;
  if (compact.includes("+") && !compact.startsWith("+")) return null;

  if (/^\d{10}$/.test(compact)) {
    return compact;
  }
  if (/^0\d{10}$/.test(compact)) {
    return compact.slice(1);
  }
  if (/^(?:\+?91|0091|091)\d{10}$/.test(compact)) {
    return compact.slice(-10);
  }
  return null;
}

/**
 * Enumerates observed & standard Indian phone representations for O(log N) indexed $in lookup.
 */
export function buildExactIndianPhoneCandidates(n10) {
  if (!/^\d{10}$/.test(String(n10 || ""))) return [];
  const f5 = n10.slice(0, 5);
  const l5 = n10.slice(5);
  const g4 = n10.slice(0, 4);
  const g3b = n10.slice(4, 7);
  const g3c = n10.slice(7);
  const c3a = n10.slice(0, 3);
  const c3b = n10.slice(3, 6);
  const c4c = n10.slice(6);

  return Array.from(
    new Set([
      n10,
      `91${n10}`,
      `+91${n10}`,
      `0${n10}`,
      `0091${n10}`,
      `091${n10}`,
      `+91 ${f5} ${l5}`,
      `+91-${f5}-${l5}`,
      `+91 ${f5}-${l5}`,
      `91 ${f5} ${l5}`,
      `0${f5} ${l5}`,
      `0${f5}-${l5}`,
      `${f5} ${l5}`,
      `${f5}-${l5}`,
      `+91 ${n10}`,
      `+91-${n10}`,
      `91 ${n10}`,
      `91-${n10}`,
      `+91 ${g4} ${g3b} ${g3c}`,
      `+91 ${c3a} ${c3b} ${c4c}`,
      `${c3a}-${c3b}-${c4c}`,
      `${c3a} ${c3b} ${c4c}`,
      `(+91) ${f5} ${l5}`,
      `(+91) ${n10}`,
    ])
  );
}

/**
 * Mandatory hinted, read-only indexed User lookup (zero unhinted fallback, zero $regex, never mutates records).
 */
export async function findUsersByCanonicalIndianMobile(n10, verifiedIndexName) {
  if (!verifiedIndexName || typeof verifiedIndexName !== "string") {
    const err = new Error(
      "User phone index not verified. Phone verification service unavailable."
    );
    err.code = "USER_PHONE_INDEX_NOT_READY";
    err.statusCode = 503;
    throw err;
  }

  const candidates = buildExactIndianPhoneCandidates(n10);
  if (candidates.length === 0) {
    return { status: "not_found", user: null, users: [] };
  }

  let matches;
  try {
    matches = await User.find({ phone: { $in: candidates } })
      .hint(verifiedIndexName)
      .limit(2);
  } catch (err) {
    if (isBadHintError(err)) {
      resetUserPhoneIndexVerificationState();
      console.error(
        `[OTP Indexes CRITICAL] Required users.phone index '${verifiedIndexName}' became unusable at runtime; failing closed (503).`
      );
      const indexErr = new Error(
        "Required unique sparse index on users.phone is unavailable."
      );
      indexErr.code = "USER_PHONE_INDEX_NOT_READY";
      indexErr.statusCode = 503;
      throw indexErr;
    }
    throw err;
  }

  if (!Array.isArray(matches) || matches.length === 0) {
    return { status: "not_found", user: null, users: [] };
  }

  if (matches.length > 1) {
    console.warn(
      `[Auth OTP] Duplicate canonical phone accounts detected for ${maskPhoneNumber(
        n10
      )} (userIds=${matches.map((u) => String(u._id)).join(",")})`
    );
    return { status: "duplicate", user: null, users: matches };
  }

  return { status: "ok", user: matches[0], users: matches };
}

function generateSecureOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashOtp(otp) {
  return crypto.createHash("sha256").update(otp).digest("hex");
}

function verifyHashedOtp(storedHash, inputOtp) {
  if (
    typeof storedHash !== "string" ||
    !SHA256_HEX_REGEX.test(storedHash) ||
    typeof inputOtp !== "string" ||
    !OTP_CODE_REGEX.test(inputOtp)
  ) {
    return false;
  }
  const storedBuf = Buffer.from(storedHash.toLowerCase(), "hex");
  const inputBuf = Buffer.from(hashOtp(inputOtp), "hex");
  if (storedBuf.length !== inputBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(storedBuf, inputBuf);
}

function hasTwilioVerifyConfigured() {
  const sid = (
    process.env.TWILIO_ACCOUNT_SID ||
    process.env.Twilio_Account_SID ||
    process.env.twilio_account_sid ||
    ""
  ).trim();
  const tok = (
    process.env.TWILIO_AUTH_TOKEN ||
    process.env.Twilio_Auth_Token ||
    process.env.twilio_auth_token ||
    ""
  ).trim();
  const vsid = (
    process.env.TWILIO_VERIFY_SERVICE_SID ||
    process.env.Twilio_Verify_Service_SID ||
    ""
  ).trim();
  return Boolean(sid && tok && vsid);
}

function getPositiveTimeoutMs(envKey, defaultMs) {
  const parsed = Number(process.env[envKey]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : defaultMs;
}

async function withDeadline(promise, ms, label) {
  let timerId = null;
  let timedOut = false;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      timedOut = true;
      const err = new Error(`${label} timed out after ${ms}ms`);
      err.code = "PROVIDER_TIMEOUT";
      reject(err);
    }, ms);
  });

  // Prevent late rejection from causing unhandledRejection if deadline already fired
  Promise.resolve(promise).catch(() => {});

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timerId !== null) clearTimeout(timerId);
    if (timedOut) {
      Promise.resolve(promise).catch(() => {});
    }
  }
}

async function runRateLimitOp(fn) {
  try {
    return await fn();
  } catch (err) {
    if (err && !err.statusCode) {
      err.statusCode = 503;
    }
    throw err;
  }
}

/**
 * Level-triggered, time-bounded challenge-CAS completion for expired or crash-interrupted lockouts.
 * Never clears challenges whose lock already expired or whose expiry exceeds the active lock horizon.
 */
async function completeTargetInvalidationIfSafe({
  key,
  targetState,
  userLookupFn,
  redisOtpKey,
}) {
  if (
    !targetState?.locked ||
    !targetState?.invalidationPending ||
    !targetState?.lockedUntil
  ) {
    return;
  }

  try {
    const user = await userLookupFn();
    if (!user || !user.phoneOtp) {
      await clearInvalidationPendingFlag({
        key,
        expectedLockedUntil: targetState.lockedUntil,
      });
      return;
    }

    const capturedHash = user.phoneOtp;
    const capturedExpires = user.phoneOtpExpires
      ? new Date(user.phoneOtpExpires)
      : null;

    // Re-confirm the exact lock is still active via MongoDB $$NOW right before touching User
    const stillLocked = await OtpRateLimit.findOne({
      key,
      invalidationPending: true,
      lockedUntil: new Date(targetState.lockedUntil),
      $expr: { $gt: ["$lockedUntil", "$$NOW"] },
    }).lean();

    if (!stillLocked) {
      return;
    }

    const lockMaxStaleExpires = new Date(
      new Date(targetState.lockedUntil).getTime() + OTP_TTL_MS
    );

    if (
      !capturedExpires ||
      Number.isNaN(capturedExpires.getTime()) ||
      capturedExpires.getTime() <= lockMaxStaleExpires.getTime()
    ) {
      const upd = await User.updateOne(
        {
          _id: user._id,
          phoneOtp: capturedHash,
          $or: [
            { phoneOtpExpires: { $lte: lockMaxStaleExpires } },
            { phoneOtpExpires: null },
          ],
        },
        { $set: { phoneOtp: null, phoneOtpExpires: null } }
      );
      if (upd?.modifiedCount === 1 && redisOtpKey) {
        await redisDel(redisOtpKey).catch(() => {});
      }
    }

    await clearInvalidationPendingFlag({
      key,
      expectedLockedUntil: targetState.lockedUntil,
    });
  } catch (err) {
    console.warn("[OTP Invalidation] Deferred due to error:", err.message);
  }
}

async function chargeVerificationFailure({
  ipVerifyKey,
  ipLimit,
  targetVerifyKey,
  user = null,
  activeChallengeHash = null,
  redisOtpKey = null,
  includeTarget = true,
  defaultStatus = 400,
  defaultError,
}) {
  const ipCommit = await runRateLimitOp(() =>
    chargeOtpCounter({
      key: ipVerifyKey,
      limit: ipLimit,
      windowMs: OTP_VERIFY_WINDOW_MS,
    })
  );

  let targetCommit = null;
  if (includeTarget && targetVerifyKey) {
    targetCommit = await runRateLimitOp(() =>
      chargeOtpCounter({
        key: targetVerifyKey,
        limit: OTP_MAX_VERIFY_ATTEMPTS,
        windowMs: OTP_VERIFY_WINDOW_MS,
      })
    );

    if (targetCommit.locked && user && activeChallengeHash) {
      try {
        const inv = await User.updateOne(
          { _id: user._id, phoneOtp: activeChallengeHash },
          { $set: { phoneOtp: null, phoneOtpExpires: null } }
        );
        if (inv?.modifiedCount === 1 && redisOtpKey) {
          await redisDel(redisOtpKey).catch(() => {});
        }
        if (targetCommit.lockedUntil) {
          await clearInvalidationPendingFlag({
            key: targetVerifyKey,
            expectedLockedUntil: targetCommit.lockedUntil,
          });
        }
      } catch (invErr) {
        console.warn("[OTP Invalidation Warning]:", invErr.message);
      }
      return {
        status: 429,
        error:
          "Too many invalid OTP attempts. For security, this OTP has been invalidated. Please wait 15 minutes before trying again.",
      };
    }

    if (targetCommit.locked || targetCommit.exhausted) {
      return {
        status: 429,
        error:
          "Too many failed OTP attempts. For security, please wait 15 minutes before trying again.",
      };
    }
  }

  if (!ipCommit.allowed) {
    return {
      status: 429,
      error:
        "Too many OTP verification attempts from your network. Please wait 15 minutes before trying again.",
    };
  }

  return {
    status: defaultStatus,
    error: defaultError,
  };
}

async function tryConsumeCapturedOtpChallenge({
  user,
  activeChallengeHash,
  activeChallengeExpires,
  redisOtpKey,
  ipVerifyKey,
  ipLimit,
  targetVerifyKey,
}) {
  const targetState = await runRateLimitOp(() =>
    inspectAndPersistCounter({
      key: targetVerifyKey,
      limit: OTP_MAX_VERIFY_ATTEMPTS,
      windowMs: OTP_VERIFY_WINDOW_MS,
    })
  );
  if (targetState.locked || targetState.exhausted) {
    return {
      ok: false,
      status: 429,
      error:
        "Too many failed OTP attempts. For security, please wait 15 minutes before trying again.",
      validHolderRejectedByCap: true,
    };
  }

  const ipState = await runRateLimitOp(() =>
    inspectAndPersistCounter({
      key: ipVerifyKey,
      limit: ipLimit,
      windowMs: OTP_VERIFY_WINDOW_MS,
    })
  );
  if (ipState.exhausted) {
    return {
      ok: false,
      status: 429,
      error:
        "Too many OTP verification attempts from your network. Please wait 15 minutes before trying again.",
      validHolderRejectedByCap: true,
    };
  }

  const now = new Date();
  const consumedUser = await User.findOneAndUpdate(
    {
      _id: user._id,
      phoneOtp: activeChallengeHash,
      $and: [
        { phoneOtpExpires: activeChallengeExpires },
        { phoneOtpExpires: { $gt: now } },
      ],
    },
    {
      $set: {
        isPhoneVerified: true,
        phoneOtp: null,
        phoneOtpExpires: null,
      },
    },
    { new: true }
  );

  if (!consumedUser) {
    return {
      ok: false,
      status: 400,
      error: "This OTP has already been used or expired. Please request a new OTP.",
      concurrentReplay: true,
    };
  }

  if (redisOtpKey) {
    await redisDel(redisOtpKey).catch(() => {});
  }

  try {
    await resetTargetCounterOnSuccess({
      key: targetVerifyKey,
      windowMs: OTP_VERIFY_WINDOW_MS,
    });
  } catch (resetErr) {
    console.warn(
      "[OTP RateLimit] Failed conditional target reset after valid consumption:",
      resetErr.message
    );
  }

  return { ok: true, user: consumedUser };
}

/**
 * Check-first OTP verification with dual IP/target reservation for unknown-validity Twilio Verify
 * and zero-side-effect admission for concurrent valid local OTP holders.
 */
async function verifyAndConsumeActiveOtpChallenge({
  user,
  cleanOtp,
  redisOtpKey,
  ipVerifyKey,
  ipLimit,
  targetVerifyKey,
  invalidOtpMessage,
}) {
  const activeChallengeHash = user.phoneOtp;
  const activeChallengeExpires = user.phoneOtpExpires;
  const expiresMs = activeChallengeExpires
    ? new Date(activeChallengeExpires).getTime()
    : NaN;

  if (
    !activeChallengeHash ||
    !activeChallengeExpires ||
    Number.isNaN(expiresMs)
  ) {
    const charged = await chargeVerificationFailure({
      ipVerifyKey,
      ipLimit,
      targetVerifyKey,
      defaultStatus: 400,
      defaultError: "No active OTP found. Please request a new OTP.",
    });
    return { ok: false, status: charged.status, error: charged.error };
  }

  if (!SHA256_HEX_REGEX.test(String(activeChallengeHash))) {
    const charged = await chargeVerificationFailure({
      ipVerifyKey,
      ipLimit,
      targetVerifyKey,
      defaultStatus: 400,
      defaultError: "Invalid OTP challenge state. Please request a new OTP.",
    });
    return { ok: false, status: charged.status, error: charged.error };
  }

  if (Date.now() > expiresMs) {
    const expUpd = await User.updateOne(
      { _id: user._id, phoneOtp: activeChallengeHash },
      { $set: { phoneOtp: null, phoneOtpExpires: null } }
    );
    if (expUpd?.modifiedCount === 1 && redisOtpKey) {
      await redisDel(redisOtpKey).catch(() => {});
    }
    const charged = await chargeVerificationFailure({
      ipVerifyKey,
      ipLimit,
      targetVerifyKey,
      defaultStatus: 400,
      defaultError: "This OTP has expired. Please request a new one.",
    });
    return { ok: false, status: charged.status, error: charged.error };
  }

  // Branch A: Pure constant-time local SHA-256 verification (side-effect-free compare first)
  if (verifyHashedOtp(activeChallengeHash, cleanOtp)) {
    return await tryConsumeCapturedOtpChallenge({
      user,
      activeChallengeHash,
      activeChallengeExpires,
      redisOtpKey,
      ipVerifyKey,
      ipLimit,
      targetVerifyKey,
    });
  }

  // Branch B1: Local mismatch and Twilio Verify NOT configured
  if (!hasTwilioVerifyConfigured() || !user.phone) {
    const charged = await chargeVerificationFailure({
      ipVerifyKey,
      ipLimit,
      targetVerifyKey,
      user,
      activeChallengeHash,
      redisOtpKey,
      defaultStatus: 400,
      defaultError: invalidOtpMessage,
    });
    return { ok: false, status: charged.status, error: charged.error };
  }

  // Branch B2: Unknown-validity Twilio Verify path -> dual reservation (IP first, then target)
  const ipRes = await runRateLimitOp(() =>
    reserveOtpQuotaSlot({
      key: ipVerifyKey,
      limit: ipLimit,
      windowMs: OTP_VERIFY_WINDOW_MS,
      ttlMs: OTP_RESERVATION_TTL_MS,
    })
  );
  if (!ipRes.allowed) {
    return {
      ok: false,
      status: 429,
      error:
        "Too many OTP verification attempts from your network. Please wait 15 minutes before trying again.",
    };
  }

  let tgtRes;
  try {
    tgtRes = await runRateLimitOp(() =>
      reserveOtpQuotaSlot({
        key: targetVerifyKey,
        limit: OTP_MAX_VERIFY_ATTEMPTS,
        windowMs: OTP_VERIFY_WINDOW_MS,
        ttlMs: OTP_RESERVATION_TTL_MS,
      })
    );
  } catch (err) {
    await cancelOtpQuotaReservation({
      key: ipVerifyKey,
      grantToken: ipRes.grantToken,
      expectedWin: ipRes.windowExpiresAt,
      windowMs: OTP_VERIFY_WINDOW_MS,
    }).catch(() => {});
    throw err;
  }

  if (!tgtRes.allowed) {
    await cancelOtpQuotaReservation({
      key: ipVerifyKey,
      grantToken: ipRes.grantToken,
      expectedWin: ipRes.windowExpiresAt,
      windowMs: OTP_VERIFY_WINDOW_MS,
    }).catch(() => {});
    return {
      ok: false,
      status: 429,
      error:
        "Too many failed OTP attempts. For security, please wait 15 minutes before trying again.",
    };
  }

  // Once-only finalizer state machine: RESERVED -> FINALIZING -> DONE
  let finalizeState = "RESERVED";
  const finalizeAsCancel = async () => {
    if (finalizeState !== "RESERVED") return;
    finalizeState = "FINALIZING";
    try {
      await Promise.all([
        cancelOtpQuotaReservation({
          key: ipVerifyKey,
          grantToken: ipRes.grantToken,
          expectedWin: ipRes.windowExpiresAt,
          windowMs: OTP_VERIFY_WINDOW_MS,
        }).catch(() => {}),
        cancelOtpQuotaReservation({
          key: targetVerifyKey,
          grantToken: tgtRes.grantToken,
          expectedWin: tgtRes.windowExpiresAt,
          windowMs: OTP_VERIFY_WINDOW_MS,
        }).catch(() => {}),
      ]);
    } finally {
      finalizeState = "DONE";
    }
  };

  const finalizeAsCommit = async () => {
    if (finalizeState !== "RESERVED") return { ipCommit: null, tgtCommit: null };
    finalizeState = "FINALIZING";
    try {
      const ipCommit = await runRateLimitOp(() =>
        commitOtpQuotaReservation({
          key: ipVerifyKey,
          grantToken: ipRes.grantToken,
          expectedWin: ipRes.windowExpiresAt,
          windowMs: OTP_VERIFY_WINDOW_MS,
        })
      );
      const tgtCommit = await runRateLimitOp(() =>
        commitOtpQuotaReservation({
          key: targetVerifyKey,
          grantToken: tgtRes.grantToken,
          expectedWin: tgtRes.windowExpiresAt,
          windowMs: OTP_VERIFY_WINDOW_MS,
        })
      );
      return { ipCommit, tgtCommit };
    } finally {
      finalizeState = "DONE";
    }
  };

  try {
    let twilioApproved = false;
    try {
      const { verifyTwilioCode } = await import("../lib/twilio.js");
      const timeoutMs = getPositiveTimeoutMs(
        "OTP_TWILIO_TIMEOUT_MS",
        OTP_TWILIO_VERIFY_TIMEOUT_MS
      );
      const twilioCheck = await withDeadline(
        verifyTwilioCode(user.phone, cleanOtp),
        timeoutMs,
        "Twilio Verify"
      );
      twilioApproved = Boolean(twilioCheck?.approved === true);
    } catch (e) {
      console.warn("[Twilio Verify Check Warning]:", e.message);
      twilioApproved = false;
    }

    if (twilioApproved) {
      const consumeOutcome = await tryConsumeCapturedOtpChallenge({
        user,
        activeChallengeHash,
        activeChallengeExpires,
        redisOtpKey,
        ipVerifyKey,
        ipLimit,
        targetVerifyKey,
      });
      await finalizeAsCancel();
      return consumeOutcome;
    }

    const { ipCommit, tgtCommit } = await finalizeAsCommit();
    if (tgtCommit?.locked) {
      try {
        const inv = await User.updateOne(
          { _id: user._id, phoneOtp: activeChallengeHash },
          { $set: { phoneOtp: null, phoneOtpExpires: null } }
        );
        if (inv?.modifiedCount === 1 && redisOtpKey) {
          await redisDel(redisOtpKey).catch(() => {});
        }
        if (tgtCommit.lockedUntil) {
          await clearInvalidationPendingFlag({
            key: targetVerifyKey,
            expectedLockedUntil: tgtCommit.lockedUntil,
          });
        }
      } catch (invErr) {
        console.warn("[OTP Invalidation Warning]:", invErr.message);
      }
      return {
        ok: false,
        status: 429,
        error:
          "Too many invalid OTP attempts. For security, this OTP has been invalidated. Please wait 15 minutes before trying again.",
      };
    }

    if (
      (ipCommit && ipCommit.count >= ipLimit && !ipCommit.acted && !ipCommit.windowMatches) ||
      (ipCommit && !ipCommit.acted && ipCommit.missingDoc)
    ) {
      return {
        ok: false,
        status: 429,
        error:
          "Too many OTP verification attempts from your network. Please wait 15 minutes before trying again.",
      };
    }

    return {
      ok: false,
      status: 400,
      error: invalidOtpMessage,
    };
  } finally {
    if (finalizeState === "RESERVED") {
      // Unexpected exception before explicit outcome -> fail-safe presumed failure commit
      finalizeState = "FINALIZING";
      try {
        await Promise.all([
          commitOtpQuotaReservation({
            key: ipVerifyKey,
            grantToken: ipRes.grantToken,
            expectedWin: ipRes.windowExpiresAt,
            windowMs: OTP_VERIFY_WINDOW_MS,
          }).catch(() => {}),
          commitOtpQuotaReservation({
            key: targetVerifyKey,
            grantToken: tgtRes.grantToken,
            expectedWin: tgtRes.windowExpiresAt,
            windowMs: OTP_VERIFY_WINDOW_MS,
          }).catch(() => {}),
        ]);
      } finally {
        finalizeState = "DONE";
      }
    }
  }
}

/**
 * Concurrency-safe send quota reservation: IP pre-reserve -> target consume -> IP commit
 * with window-pinned cancel rollback on target exhaustion so target rejection never burns IP quota.
 */
async function consumeSendHourlyQuotasWithRollback({
  ipHourKey,
  ipLimit,
  targetHourKey,
}) {
  const ipRes = await runRateLimitOp(() =>
    reserveOtpQuotaSlot({
      key: ipHourKey,
      limit: ipLimit,
      windowMs: OTP_SEND_WINDOW_MS,
      ttlMs: OTP_RESERVATION_TTL_MS,
    })
  );
  if (!ipRes.allowed) {
    return {
      allowed: false,
      status: 429,
      error:
        "Too many OTP requests from your network. Please wait an hour and try again.",
    };
  }

  let ipFinalized = false;
  try {
    const tgtCharge = await runRateLimitOp(() =>
      chargeOtpCounter({
        key: targetHourKey,
        limit: OTP_MAX_SENDS_PER_HOUR,
        windowMs: OTP_SEND_WINDOW_MS,
      })
    );

    if (!tgtCharge.allowed) {
      await cancelOtpQuotaReservation({
        key: ipHourKey,
        grantToken: ipRes.grantToken,
        expectedWin: ipRes.windowExpiresAt,
        windowMs: OTP_SEND_WINDOW_MS,
      }).catch(() => {});
      ipFinalized = true;
      return {
        allowed: false,
        status: 429,
        error:
          "Too many OTP requests for this account. Please wait an hour and try again.",
      };
    }

    const ipCommit = await runRateLimitOp(() =>
      commitOtpQuotaReservation({
        key: ipHourKey,
        grantToken: ipRes.grantToken,
        expectedWin: ipRes.windowExpiresAt,
        windowMs: OTP_SEND_WINDOW_MS,
      })
    );
    ipFinalized = true;

    // If window rolled across a >60m stall before commit, abort safely without dispatching
    if (ipCommit.missingDoc || !ipCommit.windowMatches) {
      return {
        allowed: false,
        status: 503,
        error:
          "Verification service temporarily unavailable. Please try again shortly.",
      };
    }

    return { allowed: true };
  } finally {
    if (!ipFinalized) {
      await cancelOtpQuotaReservation({
        key: ipHourKey,
        grantToken: ipRes.grantToken,
        expectedWin: ipRes.windowExpiresAt,
        windowMs: OTP_SEND_WINDOW_MS,
      }).catch(() => {});
    }
  }
}

function extractProviderRef(sendResult) {
  const ref = sendResult?.sid || sendResult?.messageId || sendResult?.requestId || null;
  return ref ? String(ref).slice(0, 64) : null;
}

async function rollbackUserOtpChallenge({
  userId,
  expectedHash,
  prevLastSent,
  redisOtpKey,
  redisCooldownKey,
}) {
  try {
    const rb = await User.updateOne(
      { _id: userId, phoneOtp: expectedHash },
      {
        $set: {
          phoneOtp: null,
          phoneOtpExpires: null,
          phoneOtpLastSent: prevLastSent,
        },
      }
    );
    if (rb?.modifiedCount === 1) {
      await redisDel(redisOtpKey, redisCooldownKey).catch(() => {});
    }
    return rb?.modifiedCount || 0;
  } catch (err) {
    console.warn("[OTP Rollback Warning]:", err.message);
    return 0;
  }
}

async function dispatchOtpWithFencing({
  user,
  leaseKey,
  ownerToken,
  targetVerifyKey,
  redisOtpKey,
  redisCooldownKey,
  emailMeta,
  deliveryFailureMessage,
}) {
  const otp = generateSecureOtp();
  const myHash = hashOtp(otp);
  const now = new Date();
  const myExpires = new Date(now.getTime() + OTP_TTL_MS);
  const prevHash = user.phoneOtp || null;
  const prevLastSent = user.phoneOtpLastSent || null;

  // Challenge-specific CAS write: aborts if another send or verification modified User concurrently
  const updatedUser = await User.findOneAndUpdate(
    {
      _id: user._id,
      phoneOtp: prevHash,
      phoneOtpLastSent: prevLastSent,
    },
    {
      $set: {
        phoneOtp: myHash,
        phoneOtpExpires: myExpires,
        phoneOtpLastSent: now,
      },
    },
    { new: true }
  );

  if (!updatedUser) {
    return {
      ok: false,
      status: 409,
      error: "Account OTP state changed concurrently. Please retry.",
    };
  }

  // Pre-Dispatch Lock Recheck #3: if a concurrent verification triggered lockout after Step 4,
  // immediately roll back OUR challenge via strict CAS and abort without dispatching.
  const lockCheck3 = await runRateLimitOp(() =>
    inspectAndPersistCounter({
      key: targetVerifyKey,
      limit: OTP_MAX_VERIFY_ATTEMPTS,
      windowMs: OTP_VERIFY_WINDOW_MS,
    })
  );
  if (lockCheck3.locked) {
    await rollbackUserOtpChallenge({
      userId: user._id,
      expectedHash: myHash,
      prevLastSent,
      redisOtpKey,
      redisCooldownKey,
    });
    if (lockCheck3.invalidationPending && lockCheck3.lockedUntil) {
      await clearInvalidationPendingFlag({
        key: targetVerifyKey,
        expectedLockedUntil: lockCheck3.lockedUntil,
      }).catch(() => {});
    }
    return {
      ok: false,
      status: 429,
      error:
        "Too many failed OTP attempts. Please wait 15 minutes before requesting a new OTP.",
    };
  }

  // FENCE 3: transition committed -> dispatching & renew 45s lease immediately prior to dispatch
  const fence3Doc = await runRateLimitOp(() =>
    transitionOtpSendLease({
      key: leaseKey,
      ownerToken,
      allowedStates: ["committed"],
      nextState: "dispatching",
      ttlMs: OTP_LEASE_TTL_MS,
      setDispatchStartedAt: true,
    })
  );
  if (!fence3Doc) {
    await rollbackUserOtpChallenge({
      userId: user._id,
      expectedHash: myHash,
      prevLastSent,
      redisOtpKey,
      redisCooldownKey,
    });
    return {
      ok: false,
      status: 503,
      error: "OTP dispatch lease expired before sending. Please try again.",
    };
  }

  await redisSetJSON(
    redisOtpKey,
    {
      ...(emailMeta ? { email: emailMeta } : {}),
      phone: updatedUser.phone,
      hashedOtp: myHash,
      expiresAt: myExpires.getTime(),
    },
    600
  );
  await redisSet(redisCooldownKey, "1", 45);

  let sendResult = { success: false };
  try {
    const timeoutMs = getPositiveTimeoutMs(
      "OTP_PROVIDER_SEND_TIMEOUT_MS",
      OTP_PROVIDER_SEND_TIMEOUT_MS
    );
    sendResult = await withDeadline(
      sendWhatsAppOtp(updatedUser.phone, otp),
      timeoutMs,
      "OTP Provider Dispatch"
    );
  } catch (dispatchErr) {
    console.error("[OTP Dispatch Error]:", dispatchErr.message);
    sendResult = { success: false, error: "Provider dispatch failed" };
  }

  if (!sendResult?.success) {
    await rollbackUserOtpChallenge({
      userId: user._id,
      expectedHash: myHash,
      prevLastSent,
      redisOtpKey,
      redisCooldownKey,
    });
    return {
      ok: false,
      status: 503,
      error: deliveryFailureMessage,
    };
  }

  // Best-effort post-dispatch lease update (stale owners fail safely without corrupting newer leases)
  try {
    const dispatchedDoc = await transitionOtpSendLease({
      key: leaseKey,
      ownerToken,
      allowedStates: ["dispatching"],
      nextState: "dispatched",
      ttlMs: OTP_LEASE_TTL_MS,
      setDispatchedAt: true,
      providerRef: extractProviderRef(sendResult),
    });
    if (!dispatchedDoc) {
      console.warn(
        "[OTP Send] stale_dispatch: lease ownership changed while provider dispatch completed."
      );
    }
  } catch (postErr) {
    console.warn("[OTP Send] Lease dispatched update warning:", postErr.message);
  }

  return {
    ok: true,
    status: 200,
    maskedPhone: maskPhoneNumber(updatedUser.phone),
  };
}

export async function verifyOtp(req, res) {
  try {
    const { email, otp } = req.body || {};
    if (
      typeof email !== "string" ||
      !email.trim() ||
      typeof otp !== "string" ||
      !OTP_CODE_REGEX.test(otp.trim())
    ) {
      return res
        .status(400)
        .json({ ok: false, error: "Email and valid 6-digit OTP are required" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const cleanOtp = otp.trim();

    await dbConnect();
    validateOtpSecurityConfig({ allowThrow: true });
    await assertOtpRateLimitReady();

    const ipInfo = getClientIpInfo(req);
    const ipVerifyKey = buildOtpRateLimitKey("otp:verify:ip", ipInfo.ip);
    const ipLimit = ipInfo.isUnknown
      ? OTP_UNKNOWN_IP_MAX_VERIFY_ATTEMPTS
      : OTP_MAX_IP_VERIFY_ATTEMPTS;

    // Gate 1: IP window exhaustion check (read-only unless stale pending/window needs normalize)
    const ipState = await runRateLimitOp(() =>
      inspectAndPersistCounter({
        key: ipVerifyKey,
        limit: ipLimit,
        windowMs: OTP_VERIFY_WINDOW_MS,
      })
    );
    if (ipState.exhausted) {
      return res.status(429).json({
        ok: false,
        error:
          "Too many OTP verification attempts from your network. Please wait 15 minutes before trying again.",
      });
    }

    const targetVerifyKey = buildOtpRateLimitKey(
      "otp:verify:email",
      normalizedEmail
    );
    const redisOtpKey = `auth:signup:otp:${normalizedEmail}`;

    // Gate 1: Persisted target lock check (+ persist-on-observe if expired pending reached 5)
    const targetState = await runRateLimitOp(() =>
      inspectAndPersistCounter({
        key: targetVerifyKey,
        limit: OTP_MAX_VERIFY_ATTEMPTS,
        windowMs: OTP_VERIFY_WINDOW_MS,
      })
    );
    if (targetState.locked || targetState.exhausted) {
      await completeTargetInvalidationIfSafe({
        key: targetVerifyKey,
        targetState,
        userLookupFn: () => User.findOne({ email: normalizedEmail }),
        redisOtpKey,
      });
      return res.status(429).json({
        ok: false,
        error:
          "Too many failed OTP attempts. For security, please wait 15 minutes before trying again.",
      });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      const charged = await chargeVerificationFailure({
        ipVerifyKey,
        ipLimit,
        targetVerifyKey,
        defaultStatus: 404,
        defaultError: "No account found with this email",
      });
      return res
        .status(charged.status)
        .json({ ok: false, error: charged.error });
    }

    if (user.isPhoneVerified) {
      try {
        await resetTargetCounterOnSuccess({
          key: targetVerifyKey,
          windowMs: OTP_VERIFY_WINDOW_MS,
        });
      } catch {
        // Non-fatal cleanup
      }
      return res.json({
        ok: true,
        message:
          "Phone number is already verified. Please sign in with your password.",
        data: {
          email: user.email,
          maskedPhone: maskPhoneNumber(user.phone),
        },
      });
    }

    const outcome = await verifyAndConsumeActiveOtpChallenge({
      user,
      cleanOtp,
      redisOtpKey,
      ipVerifyKey,
      ipLimit,
      targetVerifyKey,
      invalidOtpMessage:
        "Invalid OTP. Please check the code sent to your phone and try again.",
    });

    if (!outcome.ok) {
      return res
        .status(outcome.status)
        .json({ ok: false, error: outcome.error });
    }

    await redisDel(`auth:signup:otp:cooldown:${normalizedEmail}`).catch(() => {});
    await invalidateUserAuthCache(normalizedEmail, outcome.user._id);

    // Ensure user is not auto-logged in: they must explicitly log in with their password
    clearAuthCookie(res);

    return res.json({
      ok: true,
      message:
        "Mobile number verified successfully! Please sign in with your password.",
      data: {
        email: outcome.user.email,
        maskedPhone: maskPhoneNumber(outcome.user.phone),
      },
    });
  } catch (error) {
    if (error?.statusCode === 503) {
      return res.status(503).json({
        ok: false,
        error:
          "Verification service temporarily unavailable. Please try again shortly.",
      });
    }
    console.error("[verifyOtp Error]:", error.message);
    return res
      .status(500)
      .json({ ok: false, error: "Failed to verify OTP" });
  }
}

export async function resendOtp(req, res) {
  let emailLeaseKey = null;
  let ownerToken = null;
  let keepLease = false;

  try {
    const { email } = req.body || {};
    if (typeof email !== "string" || !email.trim()) {
      return res
        .status(400)
        .json({ ok: false, error: "Email is required to resend OTP" });
    }

    const normalizedEmail = email.trim().toLowerCase();

    await dbConnect();
    validateOtpSecurityConfig({ allowThrow: true });
    await assertOtpRateLimitReady();

    const emailVerifyKey = buildOtpRateLimitKey(
      "otp:verify:email",
      normalizedEmail
    );
    const redisOtpKey = `auth:signup:otp:${normalizedEmail}`;

    const lockState = await runRateLimitOp(() =>
      inspectAndPersistCounter({
        key: emailVerifyKey,
        limit: OTP_MAX_VERIFY_ATTEMPTS,
        windowMs: OTP_VERIFY_WINDOW_MS,
      })
    );
    if (lockState.locked) {
      await completeTargetInvalidationIfSafe({
        key: emailVerifyKey,
        targetState: lockState,
        userLookupFn: () => User.findOne({ email: normalizedEmail }),
        redisOtpKey,
      });
      return res.status(429).json({
        ok: false,
        error:
          "Too many failed OTP attempts. Please wait 15 minutes before requesting a new OTP.",
      });
    }

    const ipInfo = getClientIpInfo(req);
    const ipHourKey = buildOtpRateLimitKey("otp:send:ip", ipInfo.ip);
    const ipLimit = ipInfo.isUnknown
      ? OTP_UNKNOWN_IP_MAX_SENDS_PER_HOUR
      : OTP_MAX_IP_SENDS_PER_HOUR;

    // Fast read-only IP exhaustion gate before touching target lease
    const ipPreCheck = await runRateLimitOp(() =>
      inspectAndPersistCounter({
        key: ipHourKey,
        limit: ipLimit,
        windowMs: OTP_SEND_WINDOW_MS,
      })
    );
    if (ipPreCheck.exhausted) {
      return res.status(429).json({
        ok: false,
        error:
          "Too many OTP requests from your network. Please wait an hour and try again.",
      });
    }

    emailLeaseKey = buildOtpRateLimitKey(
      "otp:send:lease:email",
      normalizedEmail
    );
    const lease = await runRateLimitOp(() =>
      acquireOtpSendLease({
        key: emailLeaseKey,
        ttlMs: OTP_RESEND_COOLDOWN_MS,
      })
    );
    if (lease.failedClosed) {
      return res.status(503).json({
        ok: false,
        error:
          "Verification service temporarily unavailable. Please try again shortly.",
      });
    }
    if (!lease.acquired) {
      return res.status(429).json({
        ok: false,
        error: `Please wait ${lease.waitSec} seconds before requesting a new OTP.`,
      });
    }
    ownerToken = lease.ownerToken;

    const targetHourKey = buildOtpRateLimitKey(
      "otp:send:hour:email",
      normalizedEmail
    );
    const quotaCheck = await consumeSendHourlyQuotasWithRollback({
      ipHourKey,
      ipLimit,
      targetHourKey,
    });
    if (!quotaCheck.allowed) {
      return res
        .status(quotaCheck.status)
        .json({ ok: false, error: quotaCheck.error });
    }

    // FENCE 1: reserved -> committed
    const committedLease = await runRateLimitOp(() =>
      transitionOtpSendLease({
        key: emailLeaseKey,
        ownerToken,
        allowedStates: ["reserved"],
        nextState: "committed",
        ttlMs: OTP_LEASE_TTL_MS,
      })
    );
    if (!committedLease) {
      return res.status(503).json({
        ok: false,
        error: "OTP send lease expired before processing. Please try again.",
      });
    }

    // Lock recheck #2 before touching User
    const lockState2 = await runRateLimitOp(() =>
      inspectAndPersistCounter({
        key: emailVerifyKey,
        limit: OTP_MAX_VERIFY_ATTEMPTS,
        windowMs: OTP_VERIFY_WINDOW_MS,
      })
    );
    if (lockState2.locked) {
      return res.status(429).json({
        ok: false,
        error:
          "Too many failed OTP attempts. Please wait 15 minutes before requesting a new OTP.",
      });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res
        .status(404)
        .json({ ok: false, error: "No account found with this email" });
    }

    if (user.isPhoneVerified) {
      return res.json({
        ok: true,
        alreadyVerified: true,
        message: "Mobile number is already verified.",
      });
    }

    const dispatchResult = await dispatchOtpWithFencing({
      user,
      leaseKey: emailLeaseKey,
      ownerToken,
      targetVerifyKey: emailVerifyKey,
      redisOtpKey,
      redisCooldownKey: `auth:signup:otp:cooldown:${normalizedEmail}`,
      emailMeta: normalizedEmail,
      deliveryFailureMessage:
        "Unable to deliver verification code at the moment. Please try again later.",
    });

    if (!dispatchResult.ok) {
      return res
        .status(dispatchResult.status)
        .json({ ok: false, error: dispatchResult.error });
    }

    keepLease = true;
    return res.json({
      ok: true,
      message:
        "A fresh verification OTP has been sent to your mobile number via SMS / WhatsApp.",
      data: {
        maskedPhone: dispatchResult.maskedPhone,
      },
    });
  } catch (error) {
    if (error?.statusCode === 503) {
      return res.status(503).json({
        ok: false,
        error:
          "Verification service temporarily unavailable. Please try again shortly.",
      });
    }
    console.error("[resendOtp Error]:", error.message);
    return res
      .status(500)
      .json({ ok: false, error: "Failed to resend verification code" });
  } finally {
    if (!keepLease && emailLeaseKey && ownerToken) {
      try {
        await releaseOtpSendLease({ key: emailLeaseKey, ownerToken });
      } catch (releaseErr) {
        console.warn(
          "[resendOtp] Failed to release send lease:",
          releaseErr.message
        );
      }
    }
  }
}

export async function logout(req, res) {
  try {
    const token = req.cookies?.token || req.headers?.authorization?.replace("Bearer ", "");
    if (token) {
      const { verifyToken } = await import("../middleware/auth.js");
      const decoded = verifyToken(token);
      if (decoded?.uid) {
        await redisDel(`auth:session:${decoded.uid}`);
      }
    }
  } catch (err) {
    // Gracefully ignore token extraction issues on logout
  }
  clearAuthCookie(res);
  res.json({ ok: true, data: { loggedOut: true } });
}

export async function me(req, res) {
  const user = await getCurrentUser(req);
  res.json({ ok: true, data: { user } });
}

export async function forgotPassword(req, res) {
  const { email } = req.body;
  if (!email || typeof email !== "string") {
    return res.status(400).json({ ok: false, error: "Email is required" });
  }

  const normalizedEmail = email.trim().toLowerCase();
  console.log(`[forgotPassword] Request received for: ${normalizedEmail}`);

  // Rate limit: max 3 reset requests per email per hour (wrapped safely — Redis offline shouldn't block)
  const rateLimitKey = `auth:forgot:attempts:${normalizedEmail}`;
  try {
    const attempts = await redisGet(rateLimitKey);
    if (attempts && Number(attempts) >= 3) {
      return res.status(429).json({
        ok: false,
        error: "Too many reset requests. Please wait a while before trying again.",
      });
    }
  } catch (redisErr) {
    console.warn("[forgotPassword] Redis rate-limit check failed (continuing):", redisErr.message);
  }

  await dbConnect();
  const user = await User.findOne({ email: normalizedEmail });

  // Prevent account enumeration: return consistent success message even if user not found
  if (!user) {
    console.log(`[forgotPassword] No user found for: ${normalizedEmail} — returning generic success`);
    return res.json({
      ok: true,
      message: "If an account exists with that email, a password reset link has been sent.",
    });
  }

  const now = Date.now();

  // Generate secure reset token (raw sent in URL, hashed stored in DB)
  const rawToken = crypto.randomBytes(32).toString("hex");
  const hashedToken = crypto.createHash("sha256").update(rawToken).digest("hex");

  user.resetPasswordToken = hashedToken;
  user.resetPasswordExpires = new Date(now + 24 * 3600000); // 24 hours
  user.resetPasswordLastSent = new Date(now);
  await user.save();

  const clientUrl = (
    process.env.CLIENT_URL ||
    process.env.FRONTEND_ORIGIN ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "http://localhost:5173"
  ).replace(/\/+$/, "");

  const resetUrl = `${clientUrl}/reset-password?token=${rawToken}`;
  console.log(`[forgotPassword] Reset link for ${normalizedEmail}: ${resetUrl}`);

  try {
    const sendResult = await sendPasswordResetMail({
      to: user.email,
      name: user.name,
      resetUrl,
    });

    if (sendResult?.skipped) {
      console.warn("[forgotPassword] SMTP not configured — token for dev:", rawToken);
      return res.status(500).json({
        ok: false,
        error: "Email service is not configured. Please contact support or try again later.",
      });
    }

    try {
      await redisIncrWithTTL(rateLimitKey, 3600);
    } catch (redisErr) {
      console.warn("[forgotPassword] Redis increment failed:", redisErr.message);
    }

    console.log(`[forgotPassword] ✅ Reset email sent to ${user.email}`);
    res.json({
      ok: true,
      message: "A password reset link has been sent to your email.",
    });
  } catch (error) {
    console.error("[forgotPassword] ❌ Failed to send email:", error.message);
    const authFailed = String(error.code || "").toUpperCase() === "EAUTH" || /invalid login|authentication/i.test(error.message || "");
    res.status(500).json({
      ok: false,
      error: authFailed
        ? "Email service login failed. Please try again later or contact support."
        : "Failed to send reset email. Please try again in a few moments.",
    });
  }
}

export async function resetPassword(req, res) {
  const token = req.body.token || req.params.token;
  const newPassword = req.body.newPassword || req.body.password;

  if (!token) {
    return res.status(400).json({ ok: false, error: "Reset token is required" });
  }

  if (!newPassword || typeof newPassword !== "string" || newPassword.length < 6) {
    return res.status(400).json({
      ok: false,
      error: "Password must be at least 6 characters long",
    });
  }

  await dbConnect();

  // Find user with matching unexpired hashed or raw token
  const rawTokenTrimmed = token.trim();
  const hashedToken = crypto.createHash("sha256").update(rawTokenTrimmed).digest("hex");

  const user = await User.findOne({
    $or: [
      { resetPasswordToken: hashedToken },
      { resetPasswordToken: rawTokenTrimmed },
    ],
    resetPasswordExpires: { $gt: new Date() },
  });

  if (!user) {
    return res.status(400).json({
      ok: false,
      error: "Invalid or expired password reset link. Please request a new one.",
    });
  }

  // Update password and invalidate reset token
  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.resetPasswordToken = null;
  user.resetPasswordExpires = null;
  await user.save();

  // Invalidate cached user metadata, session, and reset failed login attempt counters
  const userEmail = (user.email || "").toLowerCase().trim();
  await invalidateUserAuthCache(userEmail, user._id);
  await redisDel(`auth:login:attempts:${userEmail}`);

  res.json({
    ok: true,
    message: "Password has been successfully updated! You can now log in.",
  });
}


/**
 * Send OTP for mobile number login (SMS / WhatsApp)
 */
export async function sendLoginOtp(req, res) {
  let phoneLeaseKey = null;
  let ownerToken = null;
  let keepLease = false;

  try {
    const { phone } = req.body || {};
    if (!phone || typeof phone !== "string") {
      return res
        .status(400)
        .json({ ok: false, error: "Mobile number is required" });
    }

    const cleanPhone = parseCanonicalIndianMobile(phone);
    if (!cleanPhone) {
      return res.status(400).json({
        ok: false,
        error: "Please enter a valid 10-digit mobile number",
      });
    }

    await dbConnect();
    validateOtpSecurityConfig({ allowThrow: true });
    await assertOtpRateLimitReady();
    const userPhoneIndexName = await assertUserPhoneIndexReady(User);

    const phoneVerifyKey = buildOtpRateLimitKey("otp:verify:phone", cleanPhone);
    const redisOtpKey = `auth:login:otp:${cleanPhone}`;

    const lockState = await runRateLimitOp(() =>
      inspectAndPersistCounter({
        key: phoneVerifyKey,
        limit: OTP_MAX_VERIFY_ATTEMPTS,
        windowMs: OTP_VERIFY_WINDOW_MS,
      })
    );
    if (lockState.locked) {
      await completeTargetInvalidationIfSafe({
        key: phoneVerifyKey,
        targetState: lockState,
        userLookupFn: async () => {
          const lkp = await findUsersByCanonicalIndianMobile(
            cleanPhone,
            userPhoneIndexName
          );
          return lkp.status === "ok" ? lkp.user : null;
        },
        redisOtpKey,
      });
      return res.status(429).json({
        ok: false,
        error:
          "Too many failed OTP attempts. Please wait 15 minutes before requesting a new OTP.",
      });
    }

    const ipInfo = getClientIpInfo(req);
    const ipHourKey = buildOtpRateLimitKey("otp:send:ip", ipInfo.ip);
    const ipLimit = ipInfo.isUnknown
      ? OTP_UNKNOWN_IP_MAX_SENDS_PER_HOUR
      : OTP_MAX_IP_SENDS_PER_HOUR;

    const ipPreCheck = await runRateLimitOp(() =>
      inspectAndPersistCounter({
        key: ipHourKey,
        limit: ipLimit,
        windowMs: OTP_SEND_WINDOW_MS,
      })
    );
    if (ipPreCheck.exhausted) {
      return res.status(429).json({
        ok: false,
        error:
          "Too many OTP requests from your network. Please wait an hour and try again.",
      });
    }

    phoneLeaseKey = buildOtpRateLimitKey("otp:send:lease:phone", cleanPhone);
    const lease = await runRateLimitOp(() =>
      acquireOtpSendLease({
        key: phoneLeaseKey,
        ttlMs: OTP_RESEND_COOLDOWN_MS,
      })
    );
    if (lease.failedClosed) {
      return res.status(503).json({
        ok: false,
        error:
          "Verification service temporarily unavailable. Please try again shortly.",
      });
    }
    if (!lease.acquired) {
      return res.status(429).json({
        ok: false,
        error: `Please wait ${lease.waitSec} seconds before requesting a new OTP.`,
      });
    }
    ownerToken = lease.ownerToken;

    const targetHourKey = buildOtpRateLimitKey(
      "otp:send:hour:phone",
      cleanPhone
    );
    const quotaCheck = await consumeSendHourlyQuotasWithRollback({
      ipHourKey,
      ipLimit,
      targetHourKey,
    });
    if (!quotaCheck.allowed) {
      return res
        .status(quotaCheck.status)
        .json({ ok: false, error: quotaCheck.error });
    }

    // FENCE 1: reserved -> committed
    const committedLease = await runRateLimitOp(() =>
      transitionOtpSendLease({
        key: phoneLeaseKey,
        ownerToken,
        allowedStates: ["reserved"],
        nextState: "committed",
        ttlMs: OTP_LEASE_TTL_MS,
      })
    );
    if (!committedLease) {
      return res.status(503).json({
        ok: false,
        error: "OTP send lease expired before processing. Please try again.",
      });
    }

    // Lock recheck #2 before touching User
    const lockState2 = await runRateLimitOp(() =>
      inspectAndPersistCounter({
        key: phoneVerifyKey,
        limit: OTP_MAX_VERIFY_ATTEMPTS,
        windowMs: OTP_VERIFY_WINDOW_MS,
      })
    );
    if (lockState2.locked) {
      return res.status(429).json({
        ok: false,
        error:
          "Too many failed OTP attempts. Please wait 15 minutes before requesting a new OTP.",
      });
    }

    const lookup = await findUsersByCanonicalIndianMobile(
      cleanPhone,
      userPhoneIndexName
    );
    if (lookup.status === "duplicate") {
      return res.status(409).json({
        ok: false,
        error:
          "Multiple accounts are associated with this mobile number. Please sign in with your email and password or contact support.",
      });
    }

    let user = lookup.user;

    // BUG-004 Item.contactPhone auto-creation/linking behavior intentionally kept unchanged
    if (!user) {
      const phoneRegex = new RegExp(cleanPhone + "$");
      const existingItems = await Item.find({ contactPhone: phoneRegex });
      if (existingItems.length > 0) {
        // Auto-create vendor account for this phone
        const businessName = existingItems[0].title || "Wedding Vendor";
        const generatedEmail = `vendor.${cleanPhone}@flipsaura.local`;
        const tempHash = await User.hashPassword(
          crypto.randomBytes(18).toString("base64url")
        );

        user = await User.create({
          name: businessName,
          email: generatedEmail,
          phone: cleanPhone,
          passwordHash: tempHash,
          role: "vendor",
          isPhoneVerified: true,
          vendorProfile: {
            businessName,
            ownerName: businessName,
            vendorType: "Business",
            city: existingItems[0].city || "Daudnagar",
            approved: true,
            verificationStatus: "approved",
          },
        });
      } else {
        // Auto-create user account for phone login
        const generatedEmail = `user.${cleanPhone}@flipsaura.local`;
        const tempHash = await User.hashPassword(
          crypto.randomBytes(18).toString("base64url")
        );

        user = await User.create({
          name: `User ${cleanPhone.slice(-4)}`,
          email: generatedEmail,
          phone: cleanPhone,
          passwordHash: tempHash,
          role: "user",
          isPhoneVerified: true,
        });
      }
    }

    const dispatchResult = await dispatchOtpWithFencing({
      user,
      leaseKey: phoneLeaseKey,
      ownerToken,
      targetVerifyKey: phoneVerifyKey,
      redisOtpKey,
      redisCooldownKey: `auth:login:otp:cooldown:${cleanPhone}`,
      deliveryFailureMessage:
        "Unable to deliver verification code at the moment. Please try again later or sign in with your password.",
    });

    if (!dispatchResult.ok) {
      return res
        .status(dispatchResult.status)
        .json({ ok: false, error: dispatchResult.error });
    }

    keepLease = true;
    return res.json({
      ok: true,
      message:
        "A 6-digit verification code has been sent to your mobile number via SMS / WhatsApp.",
      data: {
        maskedPhone: dispatchResult.maskedPhone,
      },
    });
  } catch (error) {
    if (error?.statusCode === 503) {
      return res.status(503).json({
        ok: false,
        error:
          "Verification service temporarily unavailable. Please try again shortly.",
      });
    }
    console.error("[sendLoginOtp Error]:", error.message);
    return res
      .status(500)
      .json({ ok: false, error: "Failed to dispatch verification code" });
  } finally {
    if (!keepLease && phoneLeaseKey && ownerToken) {
      try {
        await releaseOtpSendLease({ key: phoneLeaseKey, ownerToken });
      } catch (releaseErr) {
        console.warn(
          "[sendLoginOtp] Failed to release send lease:",
          releaseErr.message
        );
      }
    }
  }
}

/**
 * Verify OTP for mobile number login and issue session token
 */
export async function verifyLoginOtp(req, res) {
  try {
    const { phone, otp } = req.body || {};
    if (!phone || typeof phone !== "string" || typeof otp !== "string") {
      return res.status(400).json({
        ok: false,
        error: "Mobile number and 6-digit OTP are required",
      });
    }

    const cleanPhone = parseCanonicalIndianMobile(phone);
    if (!cleanPhone) {
      return res.status(400).json({
        ok: false,
        error: "Please enter a valid 10-digit mobile number",
      });
    }

    const cleanOtp = otp.trim();
    if (!OTP_CODE_REGEX.test(cleanOtp)) {
      return res.status(400).json({
        ok: false,
        error: "Please enter a valid 6-digit OTP code",
      });
    }

    await dbConnect();
    validateOtpSecurityConfig({ allowThrow: true });
    await assertOtpRateLimitReady();
    const userPhoneIndexName = await assertUserPhoneIndexReady(User);

    const ipInfo = getClientIpInfo(req);
    const ipVerifyKey = buildOtpRateLimitKey("otp:verify:ip", ipInfo.ip);
    const ipLimit = ipInfo.isUnknown
      ? OTP_UNKNOWN_IP_MAX_VERIFY_ATTEMPTS
      : OTP_MAX_IP_VERIFY_ATTEMPTS;

    // Gate 1: IP window exhaustion check
    const ipState = await runRateLimitOp(() =>
      inspectAndPersistCounter({
        key: ipVerifyKey,
        limit: ipLimit,
        windowMs: OTP_VERIFY_WINDOW_MS,
      })
    );
    if (ipState.exhausted) {
      return res.status(429).json({
        ok: false,
        error:
          "Too many OTP verification attempts from your network. Please wait 15 minutes before trying again.",
      });
    }

    const targetVerifyKey = buildOtpRateLimitKey("otp:verify:phone", cleanPhone);
    const redisOtpKey = `auth:login:otp:${cleanPhone}`;

    // Gate 1: Persisted target lock check
    const targetState = await runRateLimitOp(() =>
      inspectAndPersistCounter({
        key: targetVerifyKey,
        limit: OTP_MAX_VERIFY_ATTEMPTS,
        windowMs: OTP_VERIFY_WINDOW_MS,
      })
    );
    if (targetState.locked || targetState.exhausted) {
      await completeTargetInvalidationIfSafe({
        key: targetVerifyKey,
        targetState,
        userLookupFn: async () => {
          const lkp = await findUsersByCanonicalIndianMobile(
            cleanPhone,
            userPhoneIndexName
          );
          return lkp.status === "ok" ? lkp.user : null;
        },
        redisOtpKey,
      });
      return res.status(429).json({
        ok: false,
        error:
          "Too many failed OTP attempts. For security, please wait 15 minutes before trying again.",
      });
    }

    const lookup = await findUsersByCanonicalIndianMobile(
      cleanPhone,
      userPhoneIndexName
    );
    if (lookup.status === "duplicate") {
      const charged = await chargeVerificationFailure({
        ipVerifyKey,
        ipLimit,
        targetVerifyKey,
        includeTarget: false,
        defaultStatus: 409,
        defaultError:
          "Multiple accounts are associated with this mobile number. Please sign in with your email and password or contact support.",
      });
      return res
        .status(charged.status)
        .json({ ok: false, error: charged.error });
    }

    const user = lookup.user;
    if (!user) {
      const charged = await chargeVerificationFailure({
        ipVerifyKey,
        ipLimit,
        targetVerifyKey,
        defaultStatus: 404,
        defaultError: "No account found with this mobile number",
      });
      return res
        .status(charged.status)
        .json({ ok: false, error: charged.error });
    }

    const outcome = await verifyAndConsumeActiveOtpChallenge({
      user,
      cleanOtp,
      redisOtpKey,
      ipVerifyKey,
      ipLimit,
      targetVerifyKey,
      invalidOtpMessage:
        "Invalid OTP code. Please enter the valid 6-digit verification code.",
    });

    if (!outcome.ok) {
      return res
        .status(outcome.status)
        .json({ ok: false, error: outcome.error });
    }

    const verifiedUser = outcome.user;

    // Auto-link all admin created services for this phone number (BUG-004 unchanged)
    await autoLinkAdminServicesToVendor(verifiedUser);

    // Create session & JWT token
    const token = signToken({
      uid: String(verifiedUser._id),
      role: verifiedUser.role,
    });
    setAuthCookie(res, token);

    // Cache active session in Redis
    await redisSetJSON(
      `auth:session:${verifiedUser._id}`,
      {
        id: String(verifiedUser._id),
        role: verifiedUser.role,
        isPhoneVerified: true,
        loginAt: Date.now(),
      },
      604800
    );

    return res.json({
      ok: true,
      message: "Logged in successfully!",
      data: {
        user: publicUser(verifiedUser),
        token,
      },
    });
  } catch (error) {
    if (error?.statusCode === 503) {
      return res.status(503).json({
        ok: false,
        error:
          "Verification service temporarily unavailable. Please try again shortly.",
      });
    }
    console.error("[verifyLoginOtp Error]:", error.message);
    return res.status(500).json({ ok: false, error: "Login failed" });
  }
}
