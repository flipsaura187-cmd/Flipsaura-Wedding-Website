import jwt from "jsonwebtoken";
import { dbConnect } from "../lib/db.js";
import User from "../models/User.js";

export const COOKIE_NAME = "fa_token";
const DEV_FALLBACK_JWT_SECRET = "dev-only-secret";
const MIN_PROD_JWT_SECRET_LENGTH = 32;
const KNOWN_WEAK_JWT_SECRETS = new Set([
  "dev-only-secret",
  "your_jwt_secret_key_here",
  "secret",
  "changeme",
  "change-me",
  "default",
  "jwt-secret",
  "jwt_secret",
  "password",
  "test",
  "123456",
  "admin",
]);

function isProductionEnv() {
  return String(process.env.NODE_ENV || "").trim().toLowerCase() === "production";
}

export function validateJwtSecurityConfig({ allowThrow = false } = {}) {
  const secret = String(process.env.JWT_SECRET || "").trim();

  if (isProductionEnv()) {
    let error = null;
    if (!secret) {
      error = "JWT_SECRET is required in production (dev fallback is disabled).";
    } else if (
      KNOWN_WEAK_JWT_SECRETS.has(secret.toLowerCase()) ||
      secret.length < MIN_PROD_JWT_SECRET_LENGTH
    ) {
      error =
        "JWT_SECRET is too weak or uses a placeholder in production (minimum 32 characters required).";
    }

    if (error) {
      if (allowThrow) throw new Error(error);
      return { ok: false, error };
    }
  }

  return { ok: true };
}

export function getJwtSecret() {
  validateJwtSecurityConfig({ allowThrow: true });
  const secret = String(process.env.JWT_SECRET || "").trim();
  if (secret) return secret;
  return DEV_FALLBACK_JWT_SECRET;
}

export function signToken(payload) {
  const expiresIn = process.env.JWT_EXPIRES_IN || "7d";
  return jwt.sign(payload, getJwtSecret(), { expiresIn });
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, getJwtSecret());
  } catch {
    return null;
  }
}

export async function getCurrentUser(req) {
  if (req.user && (req.user.id || req.user._id)) {
    return {
      ...req.user,
      id: String(req.user.id || req.user._id),
    };
  }
  let token = req.cookies?.[COOKIE_NAME];
  if (!token && req.headers?.authorization?.startsWith("Bearer ")) {
    token = req.headers.authorization.substring(7).trim();
  }
  if (!token) return null;

  const decoded = verifyToken(token);
  if (!decoded?.uid) return null;

  const user = await User.findById(decoded.uid)
    .select("-passwordHash -vendorProfile.profilePhoto -vendorProfile.coverPhoto -vendorProfile.about")
    .lean();
  if (!user) return null;

  const adminEmail = String(process.env.ADMIN_EMAIL || "flipsaura187@gmail.com").trim().toLowerCase();
  const effectiveRole = (user.email || "").toLowerCase() === adminEmail ? "admin" : user.role;
  const isVendor = String(effectiveRole || "").toLowerCase() === "vendor";
  const isApproved = Boolean(
    isVendor &&
      user.vendorProfile?.approved &&
      user.vendorProfile?.verificationStatus === "approved"
  );

  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: effectiveRole,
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

export function requireAuth(req, res, next) {
  const jwtCheck = validateJwtSecurityConfig();
  if (!jwtCheck.ok) {
    return res.status(500).json({ ok: false, error: "Authentication configuration error" });
  }
  getCurrentUser(req)
    .then((user) => {
      if (!user) return res.status(401).json({ ok: false, error: "Unauthorized" });
      req.user = user;
      next();
    })
    .catch(next);
}

export function requireRole(...roles) {
  const normalizedAllowed = roles.map((r) => String(r).toLowerCase());
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ ok: false, error: "Unauthorized" });
    const userRole = String(req.user.role || "").toLowerCase();
    if (!normalizedAllowed.includes(userRole)) {
      return res.status(403).json({ ok: false, error: "Forbidden - Insufficient permissions" });
    }
    next();
  };
}

/**
 * Ensures only Admin or Admin-approved Vendor accounts can create/modify/delete listings.
 */
export async function requireApprovedVendor(req, res, next) {
  if (!req.user) return res.status(401).json({ ok: false, error: "Unauthorized" });
  const userRole = String(req.user.role || "").toLowerCase();
  if (userRole === "admin") return next();
  if (userRole !== "vendor") {
    return res.status(403).json({
      ok: false,
      error: "Vendor account is not approved yet. Complete KYC verification and wait for admin approval.",
    });
  }

  try {
    await dbConnect();
    const dbUser = await User.findById(req.user.id)
      .select("phone vendorProfile.approved vendorProfile.verificationStatus")
      .lean();
    if (!dbUser) {
      return res.status(404).json({ ok: false, error: "User not found" });
    }

    const isExplicitlyApproved = Boolean(
      dbUser.vendorProfile?.approved &&
        dbUser.vendorProfile?.verificationStatus === "approved"
    );
    if (isExplicitlyApproved) return next();

    // Preserve legacy compatibility only for admin-imported listings matched by phone
    const { default: Item } = await import("../models/Item.js");
    const cleanPhone = String(dbUser.phone || "").replace(/\D/g, "").slice(-10);
    const hasAdminLinkedItems =
      cleanPhone.length >= 10
        ? await Item.exists({
            contactPhone: new RegExp(cleanPhone + "$"),
            source: { $ne: "vendor" },
          })
        : false;

    if (hasAdminLinkedItems) return next();

    return res.status(403).json({
      ok: false,
      error:
        "Vendor account is not approved yet. Listing services remains locked until KYC submission and admin verification.",
    });
  } catch (err) {
    return next(err);
  }
}

export function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7 * 1000,
  });
}

export function clearAuthCookie(res) {
  res.cookie(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
