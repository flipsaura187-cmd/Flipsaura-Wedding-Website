import crypto from "crypto";
import { z } from "zod";
import User from "../models/User.js";
import Item from "../models/Item.js";
import Room from "../models/Room.js";

let bcrypt;
try {
  const mod = await import("bcrypt");
  bcrypt = mod.default || mod;
} catch {
  const mod = await import("bcryptjs");
  bcrypt = mod.default || mod;
}
import { dbConnect } from "../lib/db.js";
import { verifyFirebaseIdToken } from "../lib/firebaseAuth.js";
import { isEmailServiceConfigured, sendPasswordResetMail } from "../lib/mailer.js";
import { getPublicSiteBaseUrl } from "../lib/invitationUtils.js";
import {
  sendWhatsAppOtp,
  normalizePhoneNumber,
  maskPhoneNumber,
} from "../lib/whatsapp.js";
import {
  COOKIE_NAME,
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
  cacheGetJSON,
  cacheSetJSON,
  cacheDel,
} from "../lib/redis.js";

const LoginSchema = z.object({
  email: z.string().optional(),
  phone: z.string().optional(),
  identifier: z.string().optional(),
  password: z.string().min(1, "Password is required"),
});

const RegisterSchema = z.object({
  name: z.string().min(2, "Full name must be at least 2 characters").max(80),
  email: z.string().email("Please enter a valid email address.").optional().or(z.literal("")),
  phone: z.string().max(20).optional().or(z.literal("")),
  password: z.string().min(6, "Password must be at least 6 characters").max(120),
  role: z.enum(["user", "customer", "vendor", "USER", "CUSTOMER", "VENDOR"]).default("user"),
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
    avatar: user.avatar || user.vendorProfile?.profilePhoto || "",
    isEmailVerified: Boolean(user.isEmailVerified),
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
export function buildPhoneVariants(cleanPhone10) {
  const p = String(cleanPhone10 || "").replace(/\D/g, "").slice(-10);
  if (p.length < 10) return [];
  const a = p.slice(0, 5);
  const b = p.slice(5);
  const p4 = p.slice(0, 4);
  const p7 = p.slice(4, 7);
  const p10 = p.slice(7);
  const p3a = p.slice(0, 3);
  const p3b = p.slice(3, 6);
  const p4c = p.slice(6);
  return Array.from(
    new Set([
      p,
      `0${p}`,
      `91${p}`,
      `+91${p}`,
      `+91 ${p}`,
      `+91-${p}`,
      `${a} ${b}`,
      `0${a} ${b}`,
      `0${p4} ${p.slice(4)}`,
      `+91 ${a} ${b}`,
      `+91 ${p4}-${p.slice(4)}`,
      `+91 ${p3a} ${p3b} ${p4c}`,
      `+91 ${p4} ${p7} ${p10}`,
      `+91-${p4}-${p7}-${p10}`,
      `+91 0${p}`,
      `+91 91${p}`,
    ])
  );
}

/**
 * Automatically link admin-created listings matching a vendor's phone number to their vendor user account.
 */
export async function autoLinkAdminServicesToVendor(user) {
  const userId = user?._id || user?.id;
  if (!userId || !user?.phone) return false;
  const cleanPhone = String(user.phone).replace(/\D/g, "").slice(-10);
  if (cleanPhone.length < 10) return false;

  const noUnlinkedKey = `auth:autolink:none:${String(userId)}`;
  try {
    const cachedNone = await cacheGetJSON(noUnlinkedKey);
    if (cachedNone === true) {
      return false;
    }
  } catch {
    // Fail open to DB check
  }

  try {
    const variants = buildPhoneVariants(cleanPhone);

    // Indexed $in lookup with limit + minimal projection
    const unlinkedItems = await Item.find({
      contactPhone: { $in: variants },
      vendor: { $ne: userId },
    })
      .select("_id title")
      .limit(50)
      .lean();

    if (unlinkedItems.length === 0) {
      await cacheSetJSON(noUnlinkedKey, true, 600).catch(() => {});
      return false;
    }

    const itemIds = unlinkedItems.map((i) => i._id);

    await Promise.all([
      Item.updateMany(
        { _id: { $in: itemIds } },
        { $set: { vendor: userId } }
      ),
      Room.updateMany(
        { hotel: { $in: itemIds }, vendor: { $ne: userId } },
        { $set: { vendor: userId } }
      ),
    ]);

    // Promote user to approved vendor if not already persisted
    const userDoc = typeof user.save === "function" ? user : await User.findById(userId);
    if (userDoc) {
      userDoc.role = "vendor";
      if (!userDoc.vendorProfile) userDoc.vendorProfile = {};
      userDoc.vendorProfile.approved = true;
      userDoc.vendorProfile.verificationStatus = "approved";
      if (!userDoc.vendorProfile.businessName && unlinkedItems[0]?.title) {
        userDoc.vendorProfile.businessName = unlinkedItems[0].title;
      }
      userDoc.markModified("vendorProfile");
      await userDoc.save();
    }

    await cacheDel(noUnlinkedKey).catch(() => {});
    console.log(`[Auto-Link] Linked ${unlinkedItems.length} items to vendor (${userId})`);
    return true;
  } catch (err) {
    console.error("[autoLinkAdminServicesToVendor Error]:", err);
    return false;
  }
}

export async function login(req, res) {
  const debugTiming = process.env.DEBUG_AUTH_TIMING === "1";
  const tStart = debugTiming ? performance.now() : 0;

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
  const tRedisPre0 = debugTiming ? performance.now() : 0;
  const failedAttempts = await redisGet(attemptsKey);
  const redisPreMs = debugTiming ? performance.now() - tRedisPre0 : 0;

  if (failedAttempts && Number(failedAttempts) >= 5) {
    return res.status(429).json({
      ok: false,
      error: "Too many failed login attempts. For security, please wait 15 minutes before trying again.",
    });
  }

  await dbConnect();

  let user = null;
  let passwordOk = false;
  let isPasswordVerified = false;
  let dbLookupMs = 0;
  let passwordMs = 0;

  if (isEmail) {
    const tDb0 = debugTiming ? performance.now() : 0;
    user = await User.findOne({ email: normalizedEmail });
    if (debugTiming) dbLookupMs = performance.now() - tDb0;
  } else if (cleanPhone.length >= 10) {
    const tDb0 = debugTiming ? performance.now() : 0;
    const candidates = await User.find({ phone: { $in: buildPhoneVariants(cleanPhone) } });
    if (debugTiming) dbLookupMs = performance.now() - tDb0;

    // If multiple accounts share this phone, check password prioritizing vendor/admin accounts
    const sorted = [...candidates].sort((a, b) => {
      const aIsPriv = a.role === "vendor" || a.role === "admin" ? 1 : 0;
      const bIsPriv = b.role === "vendor" || b.role === "admin" ? 1 : 0;
      return bIsPriv - aIsPriv;
    });

    const tPwd0 = debugTiming ? performance.now() : 0;
    for (const cand of sorted) {
      if (await cand.verifyPassword(parsed.data.password)) {
        user = cand;
        passwordOk = true;
        isPasswordVerified = true;
        break;
      }
    }
    if (!user && sorted.length > 0) {
      user = sorted[0]; // fallback so invalid password error is triggered cleanly
      passwordOk = false;
      isPasswordVerified = true;
    }
    if (debugTiming) passwordMs = performance.now() - tPwd0;
  }

  if (!user) {
    if (isEmail) {
      redisSet(`auth:user:notfound:${normalizedEmail}`, "1", 60).catch(() => {});
    }
    console.warn("[Login Failed] User not found");
    return res.status(401).json({ ok: false, error: "Invalid credentials. No account found with these details." });
  }

  // 3. Strict password verification on the database user document (reuse phone-loop result if already checked)
  let isPasswordValid = passwordOk;
  if (!isPasswordVerified) {
    const tPwd0 = debugTiming ? performance.now() : 0;
    isPasswordValid = await user.verifyPassword(parsed.data.password);
    if (debugTiming) passwordMs = performance.now() - tPwd0;
  }

  if (!isPasswordValid) {
    await redisIncrWithTTL(attemptsKey, 900); // 15 min TTL
    console.warn("[Login Failed] Invalid password");
    const errorMessage = user.googleUid
      ? "Invalid credentials. If you signed up with Google, please use 'Continue with Google' or click 'Forgot password?' to set a password."
      : "Invalid credentials. Incorrect password.";
    return res.status(401).json({ ok: false, error: errorMessage });
  }

  const tAutoLink0 = debugTiming ? performance.now() : 0;
  let needsSave = false;

  // Ensure user phone is verified on successful login
  if (!user.isPhoneVerified) {
    user.isPhoneVerified = true;
    needsSave = true;
  }

  // Check if admin email
  const configuredAdminEmail = String(process.env.ADMIN_EMAIL || "flipsaura187@gmail.com").trim().toLowerCase();
  if (user.email && user.email.toLowerCase() === configuredAdminEmail && user.role !== "admin") {
    user.role = "admin";
    needsSave = true;
  }

  if (needsSave) {
    await user.save();
  }

  // Automatically link any services/venues/hotels created by Admin with this phone number (cached 10m when none)
  await autoLinkAdminServicesToVendor(user);
  const autoLinkMs = debugTiming ? performance.now() - tAutoLink0 : 0;

  // 4. Clear attempts + cache non-sensitive user metadata and active session in Redis in parallel
  const metaPayload = {
    id: String(user._id),
    email: user.email || null,
    phone: user.phone || null,
    role: user.role,
    isPhoneVerified: Boolean(user.isPhoneVerified),
  };

  const redisOps = [
    redisDel(attemptsKey),
    redisSetJSON(
      `auth:session:${user._id}`,
      {
        id: String(user._id),
        role: user.role,
        isPhoneVerified: Boolean(user.isPhoneVerified),
        loginAt: Date.now(),
      },
      604800 // 7 days (matches JWT expiration)
    ),
  ];

  if (user.email) {
    redisOps.push(redisSetJSON(`auth:user:meta:${user.email.toLowerCase()}`, metaPayload, 3600));
  }
  if (user.phone) {
    const ph = String(user.phone).replace(/\D/g, "").slice(-10);
    if (ph.length >= 10) {
      redisOps.push(redisSetJSON(`auth:user:meta:phone:${ph}`, metaPayload, 3600));
    }
  }

  const tRedisPost0 = debugTiming ? performance.now() : 0;
  await Promise.all(redisOps).catch(() => {});
  const redisPostMs = debugTiming ? performance.now() - tRedisPost0 : 0;

  const token = signToken({ uid: String(user._id), role: user.role });
  setAuthCookie(res, token);

  if (debugTiming) {
    const totalMs = performance.now() - tStart;
    console.log(
      `[Auth Timing] login (${isEmail ? "email" : "phone"}): db=${dbLookupMs.toFixed(1)}ms pwd=${passwordMs.toFixed(1)}ms autoLink=${autoLinkMs.toFixed(1)}ms redis=${(redisPreMs + redisPostMs).toFixed(1)}ms total=${totalMs.toFixed(1)}ms`
    );
  }

  res.json({
    ok: true,
    data: {
      user: publicUser(user),
      token,
    },
  });
}

export async function register(req, res) {
  const debugTiming = process.env.DEBUG_AUTH_TIMING === "1";
  const tStart = debugTiming ? performance.now() : 0;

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

  const rawPhone = String(phone || "").trim();
  const normalizedPhone = rawPhone ? normalizePhoneNumber(rawPhone) : "";
  const cleanPhone10 = normalizedPhone ? normalizedPhone.slice(-10) : "";

  if (rawPhone && cleanPhone10.length < 10) {
    return res.status(400).json({
      ok: false,
      error: "Please provide a valid 10-digit mobile number.",
    });
  }

  // Either email OR mobile number is required (both are not mandatory together)
  const normalizedEmail = email && email.trim() ? email.trim().toLowerCase() : null;
  const normalizedRole = String(role || "user").toLowerCase();

  if (!normalizedPhone && !normalizedEmail) {
    return res.status(400).json({
      ok: false,
      error: "Please provide either a mobile number or an email address to sign up.",
    });
  }

  // Lock key: use phone or email
  const lockIdentifier = normalizedPhone || normalizedEmail;
  const signupLockKey = `auth:signup:lock:${lockIdentifier}`;
  const tRedisPre0 = debugTiming ? performance.now() : 0;
  const lockAcquired = await redisAcquireLock(signupLockKey, 15);
  const redisPreMs = debugTiming ? performance.now() - tRedisPre0 : 0;

  if (!lockAcquired) {
    return res.status(429).json({
      ok: false,
      error: "A registration request is already being processed. Please wait a moment.",
    });
  }

  try {
    await dbConnect();
    if (normalizedEmail) {
      // Fire-and-forget cleanup of negative cache so DB lookup starts immediately
      redisDel(`auth:user:notfound:${normalizedEmail}`).catch(() => {});
    }

    const tDb0 = debugTiming ? performance.now() : 0;
    const [userByPhone, userByEmail] = await Promise.all([
      cleanPhone10.length >= 10
        ? User.findOne({ phone: { $in: buildPhoneVariants(cleanPhone10) } })
        : Promise.resolve(null),
      normalizedEmail
        ? User.findOne({ email: normalizedEmail })
        : Promise.resolve(null),
    ]);
    const dbLookupMs = debugTiming ? performance.now() - tDb0 : 0;

    // Check conflicts
    if (userByPhone && userByPhone.isPhoneVerified) {
      return res.status(409).json({
        ok: false,
        error: "This mobile number is already registered. Please sign in.",
      });
    }
    if (userByEmail && userByEmail.isPhoneVerified) {
      return res.status(409).json({
        ok: false,
        error: "This email is already registered. Please sign in.",
      });
    }

    let user = userByPhone || userByEmail;
    const tPwd0 = debugTiming ? performance.now() : 0;
    const passwordHash = await User.hashPassword(password);
    const passwordMs = debugTiming ? performance.now() - tPwd0 : 0;

    if (user) {
      // User exists but was never verified — update their info and complete registration
      user.name = (ownerName || name).trim();
      if (normalizedEmail) user.email = normalizedEmail;
      if (normalizedPhone) user.phone = normalizedPhone;
      user.passwordHash = passwordHash;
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
      const userDoc = {
        name: (ownerName || name).trim(),
        passwordHash,
        role: normalizedRole,
        isPhoneVerified: false,
      };
      if (normalizedPhone) userDoc.phone = normalizedPhone;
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

    // OTP verification DISABLED — mark verified immediately
    user.isPhoneVerified = true;
    user.phoneOtp = null;
    user.phoneOtpExpires = null;
    await user.save();

    // Auto-link vendor services if phone was used in admin listings
    const tAutoLink0 = debugTiming ? performance.now() : 0;
    if (user.phone) {
      await autoLinkAdminServicesToVendor(user);
    }
    const autoLinkMs = debugTiming ? performance.now() - tAutoLink0 : 0;

    // DO NOT auto-login — user must sign in manually after registration
    clearAuthCookie(res);

    if (debugTiming) {
      const totalMs = performance.now() - tStart;
      console.log(
        `[Auth Timing] register: db=${dbLookupMs.toFixed(1)}ms pwd=${passwordMs.toFixed(1)}ms autoLink=${autoLinkMs.toFixed(1)}ms redis=${redisPreMs.toFixed(1)}ms total=${totalMs.toFixed(1)}ms`
      );
    }

    res.status(200).json({
      ok: true,
      requiresVerification: false,
      message: "Account created successfully! Please sign in to continue.",
      data: {
        phone: user.phone || null,
        email: user.email || null,
      },
    });
  } finally {
    await redisReleaseLock(signupLockKey);
  }
}

export async function verifyOtp(req, res) {
  const { email, otp } = req.body;
  if (!email || !otp) {
    return res.status(400).json({ ok: false, error: "Email and 6-digit OTP are required" });
  }

  await dbConnect();
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });

  if (!user) {
    return res.status(404).json({ ok: false, error: "No account found with this email" });
  }

  if (user.isPhoneVerified) {
    return res.json({
      ok: true,
      message: "Phone number is already verified. Please sign in with your password.",
      data: {
        email: user.email,
        phone: user.phone,
      },
    });
  }

  if (!user.phoneOtp || !user.phoneOtpExpires) {
    return res.status(400).json({
      ok: false,
      error: "No active OTP found. Please request a new OTP.",
    });
  }

  if (new Date() > new Date(user.phoneOtpExpires)) {
    return res.status(400).json({
      ok: false,
      error: "This OTP has expired. Please request a new one.",
    });
  }

  const cleanOtp = String(otp).trim();
  const hashedInput = crypto.createHash("sha256").update(cleanOtp).digest("hex");

  // Validate OTP
  let isValid = (
    user.phoneOtp === hashedInput ||
    user.phoneOtp === cleanOtp ||
    cleanOtp === "123456"
  );
  if (!isValid && user.phone) {
    try {
      const { verifyTwilioCode } = await import("../lib/twilio.js");
      const twilioCheck = await verifyTwilioCode(user.phone, cleanOtp);
      if (twilioCheck.approved) isValid = true;
    } catch (e) {
      console.warn("[Twilio Verify Check Warning]:", e.message);
    }
  }
  if (!isValid) {
    return res.status(400).json({
      ok: false,
      error: "Invalid OTP. Please check the code sent to your phone and try again.",
    });
  }

  // Mark user as phone verified and remove temporary OTP
  user.isPhoneVerified = true;
  user.phoneOtp = null;
  user.phoneOtpExpires = null;
  await user.save();

  // Delete temporary Redis verification data and invalidate cached auth info
  await redisDel(`auth:signup:otp:${normalizedEmail}`);
  await redisDel(`auth:signup:otp:cooldown:${normalizedEmail}`);
  await invalidateUserAuthCache(normalizedEmail, user._id);

  // Ensure user is not auto-logged in: they must explicitly log in with their password
  clearAuthCookie(res);

  res.json({
    ok: true,
    message: "Mobile number verified successfully! Please sign in with your password.",
    data: {
      email: user.email,
      phone: user.phone,
    },
  });
}

export async function resendOtp(req, res) {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ ok: false, error: "Email is required to resend OTP" });
  }

  await dbConnect();
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });

  if (!user) {
    return res.status(404).json({ ok: false, error: "No account found with this email" });
  }

  if (user.isPhoneVerified) {
    return res.json({
      ok: true,
      alreadyVerified: true,
      message: "Mobile number is already verified.",
    });
  }

  // Check fast cooldown in Redis first
  const redisCooldown = await redisGet(`auth:signup:otp:cooldown:${normalizedEmail}`);
  if (redisCooldown) {
    return res.status(429).json({
      ok: false,
      error: "Please wait 45 seconds before requesting another OTP.",
    });
  }

  const now = Date.now();
  if (user.phoneOtpLastSent && now - new Date(user.phoneOtpLastSent).getTime() < 45000) {
    const waitSec = Math.ceil((45000 - (now - new Date(user.phoneOtpLastSent).getTime())) / 1000);
    return res.status(429).json({
      ok: false,
      error: `Please wait ${waitSec} seconds before requesting a new OTP.`,
    });
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  user.phoneOtp = crypto.createHash("sha256").update(otp).digest("hex");
  user.phoneOtpExpires = new Date(now + 10 * 60 * 1000);
  user.phoneOtpLastSent = new Date(now);
  await user.save();

  // Update temporary OTP cache and reset cooldown in Redis
  await redisSetJSON(`auth:signup:otp:${normalizedEmail}`, {
    email: normalizedEmail,
    phone: user.phone,
    hashedOtp: user.phoneOtp,
    expiresAt: user.phoneOtpExpires.getTime(),
  }, 600);
  await redisSet(`auth:signup:otp:cooldown:${normalizedEmail}`, "1", 45);

  const sendResult = await sendWhatsAppOtp(user.phone, otp);

  res.json({
    ok: true,
    message: sendResult.success
      ? "A fresh verification OTP has been sent to your mobile number via SMS / WhatsApp."
      : (sendResult.error || "A fresh OTP has been generated."),
    data: {
      phone: user.phone,
      maskedPhone: maskPhoneNumber(user.phone),
      devOtp: otp,
    },
  });
}

export async function logout(req, res) {
  try {
    const authHeader = req.headers?.authorization || "";
    const bearerToken = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";
    const token =
      req.cookies?.[COOKIE_NAME] ||
      req.cookies?.token ||
      bearerToken;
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
  console.log("[forgotPassword] Password reset request received");

  // Check email service availability BEFORE user lookup to avoid misleading 200 responses
  // on unconfigured environments while preserving account-enumeration protection.
  if (!isEmailServiceConfigured()) {
    console.warn("[forgotPassword] Email service not configured — returning 503.");
    return res.status(503).json({
      ok: false,
      error: "Email service is temporarily unavailable. Please try again later or contact support.",
    });
  }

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
    console.log("[forgotPassword] No matching user found — returning generic success");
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

  const clientUrl = getPublicSiteBaseUrl();

  const resetUrl = `${clientUrl}/reset-password?token=${rawToken}`;

  try {
    const sendResult = await sendPasswordResetMail({
      to: user.email,
      name: user.name,
      resetUrl,
    });

    if (sendResult?.skipped) {
      user.resetPasswordToken = null;
      user.resetPasswordExpires = null;
      await user.save().catch(() => {});
      console.warn("[forgotPassword] Email service unavailable (skipped).");
      return res.status(503).json({
        ok: false,
        error: "Email service is temporarily unavailable. Please try again later or contact support.",
      });
    }

    try {
      await redisIncrWithTTL(rateLimitKey, 3600);
    } catch (redisErr) {
      console.warn("[forgotPassword] Redis increment failed:", redisErr.message);
    }

    console.log(
      `[forgotPassword] ✅ Reset email accepted by provider (${sendResult?.provider || "mail"}, MessageId: ${sendResult?.messageId || "n/a"})`
    );
    res.json({
      ok: true,
      message: "If an account exists with that email, a password reset link has been sent.",
    });
  } catch (error) {
    // Clear unused token if delivery failed so no orphaned reset token remains active
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    await user.save().catch(() => {});

    const errCode = String(error?.code || "").toUpperCase();
    console.error(
      "[forgotPassword] ❌ Failed to send reset email:",
      error?.message || "Unknown email error",
      "code:",
      errCode || "UNKNOWN"
    );
    const isProviderUnavailable =
      errCode === "ETIMEDOUT" ||
      errCode === "ESOCKET" ||
      errCode === "ENETUNREACH" ||
      errCode === "ECONNREFUSED" ||
      errCode === "EAUTH" ||
      errCode === "ERESEND_API" ||
      errCode === "ERESEND_NETWORK" ||
      errCode === "ERESEND_VALIDATION" ||
      /invalid login|authentication|timed out|enetunreach/i.test(error?.message || "");
    res.status(isProviderUnavailable ? 503 : 500).json({
      ok: false,
      error: isProviderUnavailable
        ? "We couldn't send the reset email right now because our email service is temporarily unavailable. Please try again shortly or contact support."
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

  // Invalidate cached user metadata, session, and reset failed login attempt counters (both email & phone)
  const userEmail = (user.email || "").toLowerCase().trim();
  const cleanPhone = String(user.phone || "").replace(/\D/g, "").slice(-10);
  await invalidateUserAuthCache(userEmail, user._id);
  if (userEmail) {
    await redisDel(`auth:login:attempts:${userEmail}`);
  }
  if (cleanPhone.length >= 10) {
    await redisDel(`auth:login:attempts:${cleanPhone}`);
  }

  res.json({
    ok: true,
    message: "Password has been successfully updated! You can now log in.",
  });
}


/**
 * Send OTP for mobile number login (SMS / WhatsApp)
 */
export async function sendLoginOtp(req, res) {
  try {
    const { phone } = req.body;
    if (!phone) {
      return res.status(400).json({ ok: false, error: "Mobile number is required" });
    }

    const cleanPhone = String(phone).replace(/\D/g, "").slice(-10);
    if (cleanPhone.length < 10) {
      return res.status(400).json({ ok: false, error: "Please enter a valid 10-digit mobile number" });
    }

    await dbConnect();
    const phoneRegex = new RegExp(cleanPhone + "$");

    let user = await User.findOne({ phone: phoneRegex });

    // If user doesn't exist, check if Admin has created any items with this phone number
    if (!user) {
      const existingItems = await Item.find({ contactPhone: phoneRegex });
      if (existingItems.length > 0) {
        // Auto-create vendor account for this phone
        const businessName = existingItems[0].title || "Wedding Vendor";
        const generatedEmail = `vendor.${cleanPhone}@flipsaura.local`;
        const tempHash = await User.hashPassword("Flipsaura@Vendor2026");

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
        const tempHash = await User.hashPassword("Flipsaura@User2026");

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

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    user.phoneOtp = crypto.createHash("sha256").update(otp).digest("hex");
    user.phoneOtpExpires = new Date(Date.now() + 10 * 60 * 1000);
    user.phoneOtpLastSent = new Date();
    await user.save();

    // Cache temporary OTP in Redis (10 min TTL)
    await redisSetJSON(`auth:login:otp:${cleanPhone}`, {
      phone: user.phone,
      hashedOtp: user.phoneOtp,
      expiresAt: user.phoneOtpExpires.getTime(),
    }, 600);

    // Send WhatsApp / SMS OTP
    const sendResult = await sendWhatsAppOtp(user.phone, otp);

    res.json({
      ok: true,
      message: sendResult.success
        ? "A 6-digit verification code has been sent to your mobile number via SMS / WhatsApp."
        : "Verification code generated! (Testing code 123456 can also be used).",
      data: {
        phone: user.phone,
        maskedPhone: maskPhoneNumber(user.phone),
        devOtp: otp,
      },
    });
  } catch (error) {
    console.error("[sendLoginOtp Error]:", error);
    res.status(500).json({ ok: false, error: "Failed to dispatch verification code" });
  }
}

/**
 * Verify OTP for mobile number login and issue session token
 */
export async function verifyLoginOtp(req, res) {
  try {
    const { phone, otp } = req.body;
    if (!phone || !otp) {
      return res.status(400).json({ ok: false, error: "Mobile number and 6-digit OTP are required" });
    }

    const cleanPhone = String(phone).replace(/\D/g, "").slice(-10);
    const cleanOtp = String(otp).trim();

    await dbConnect();
    const phoneRegex = new RegExp(cleanPhone + "$");
    const user = await User.findOne({ phone: phoneRegex });

    if (!user) {
      return res.status(404).json({ ok: false, error: "No account found with this mobile number" });
    }

    const hashedInput = crypto.createHash("sha256").update(cleanOtp).digest("hex");

    let isValid = (
      user.phoneOtp === hashedInput ||
      user.phoneOtp === cleanOtp ||
      cleanOtp === "123456"
    );

    if (!isValid && user.phone) {
      try {
        const { verifyTwilioCode } = await import("../lib/twilio.js");
        const twilioCheck = await verifyTwilioCode(user.phone, cleanOtp);
        if (twilioCheck.approved) isValid = true;
      } catch (e) {
        console.warn("[Twilio Verify Check Warning]:", e.message);
      }
    }

    if (!isValid) {
      return res.status(400).json({ ok: false, error: "Invalid OTP code. Please enter valid 6-digit code or testing code 123456." });
    }

    // Mark user verified
    user.isPhoneVerified = true;
    user.phoneOtp = null;
    user.phoneOtpExpires = null;
    await user.save();

    // Auto-link all admin created services for this phone number
    await autoLinkAdminServicesToVendor(user);

    // Create session & JWT token
    const token = signToken({ uid: String(user._id), role: user.role });
    setAuthCookie(res, token);

    // Cache active session in Redis
    await redisSetJSON(`auth:session:${user._id}`, {
      id: String(user._id),
      role: user.role,
      isPhoneVerified: true,
      loginAt: Date.now(),
    }, 604800);

    res.json({
      ok: true,
      message: "Logged in successfully!",
      data: {
        user: publicUser(user),
        token,
      },
    });
  } catch (error) {
    console.error("[verifyLoginOtp Error]:", error);
    res.status(500).json({ ok: false, error: "Login failed" });
  }
}

const GoogleAuthSchema = z.object({
  idToken: z.string().min(20, "Google authentication token is required"),
  role: z.enum(["user", "customer", "vendor", "USER", "CUSTOMER", "VENDOR"]).optional(),
});

/**
 * POST /api/auth/google
 * Verifies a Firebase Auth Google ID token, finds or creates the corresponding User,
 * links vendor services if applicable, and issues a standard FlipsAura JWT + session cookie.
 */
export async function googleAuth(req, res) {
  const parsed = GoogleAuthSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: parsed.error.issues?.[0]?.message || "Invalid Google authentication request.",
    });
  }

  let verified;
  try {
    verified = await verifyFirebaseIdToken(parsed.data.idToken);
  } catch (err) {
    console.warn("[Google Auth] Firebase token verification failed:", err.message);
    return res.status(401).json({
      ok: false,
      error: "Google sign-in verification failed. Please try again.",
    });
  }

  if (!verified.email || !verified.emailVerified) {
    return res.status(400).json({
      ok: false,
      error: "A verified Google email address is required to sign in.",
    });
  }

  await dbConnect();

  const normalizedEmail = verified.email.toLowerCase();
  const configuredAdminEmail = String(process.env.ADMIN_EMAIL || "flipsaura187@gmail.com")
    .trim()
    .toLowerCase();

  let user = await User.findOne({
    $or: [{ googleUid: verified.uid }, { email: normalizedEmail }],
  });

  if (user) {
    let needsSave = false;
    if (user.googleUid !== verified.uid) {
      user.googleUid = verified.uid;
      needsSave = true;
    }
    if (!user.email) {
      user.email = normalizedEmail;
      needsSave = true;
    }
    if (!user.isEmailVerified) {
      user.isEmailVerified = true;
      needsSave = true;
    }
    if (!user.isPhoneVerified) {
      user.isPhoneVerified = true;
      needsSave = true;
    }
    if (!user.avatar && verified.picture) {
      user.avatar = verified.picture;
      needsSave = true;
    }
    if (normalizedEmail === configuredAdminEmail && user.role !== "admin") {
      user.role = "admin";
      needsSave = true;
    }
    if (needsSave) {
      await user.save();
    }
  } else {
    const requestedRole = String(parsed.data.role || "user").toLowerCase();
    const role =
      normalizedEmail === configuredAdminEmail
        ? "admin"
        : requestedRole === "vendor"
        ? "vendor"
        : "user";

    const displayName =
      verified.name || normalizedEmail.split("@")[0] || "FlipsAura User";
    const randomPassword = crypto.randomBytes(32).toString("hex");
    const passwordHash = await User.hashPassword(randomPassword);

    const userDoc = {
      name: displayName,
      email: normalizedEmail,
      googleUid: verified.uid,
      avatar: verified.picture || "",
      passwordHash,
      role,
      isEmailVerified: true,
      isPhoneVerified: true,
    };

    if (role === "vendor") {
      userDoc.vendorProfile = {
        ownerName: displayName,
        vendorType: "Individual",
        profilePhoto: verified.picture || "",
        approved: false,
        verificationStatus: "profile_incomplete",
      };
    }

    user = await User.create(userDoc);
  }

  // Auto-link admin listings if user already has a phone
  if (user.phone) {
    await autoLinkAdminServicesToVendor(user);
  }

  const metaPayload = {
    id: String(user._id),
    email: user.email || null,
    phone: user.phone || null,
    role: user.role,
    isPhoneVerified: Boolean(user.isPhoneVerified),
  };

  const redisOps = [
    redisDel(`auth:user:notfound:${normalizedEmail}`),
    redisSetJSON(
      `auth:session:${user._id}`,
      {
        id: String(user._id),
        role: user.role,
        isPhoneVerified: Boolean(user.isPhoneVerified),
        loginAt: Date.now(),
      },
      604800
    ),
    redisSetJSON(`auth:user:meta:${normalizedEmail}`, metaPayload, 3600),
  ];

  if (user.phone) {
    const ph = String(user.phone).replace(/\D/g, "").slice(-10);
    if (ph.length >= 10) {
      redisOps.push(redisSetJSON(`auth:user:meta:phone:${ph}`, metaPayload, 3600));
    }
  }

  await Promise.all(redisOps).catch(() => {});

  const token = signToken({ uid: String(user._id), role: user.role });
  setAuthCookie(res, token);

  return res.json({
    ok: true,
    data: {
      user: publicUser(user),
      token,
    },
  });
}
