import crypto from "node:crypto";
import { z } from "zod";

export const AI_GUEST_COOKIE_NAME = "fa_ai_sid";
export const MAX_CHAT_MESSAGE_LENGTH = 600;
export const MAX_BOUNDED_HISTORY_TURNS = 12;

const DEV_EPHEMERAL_AI_SECRET = crypto.randomBytes(32).toString("hex");
const PLACEHOLDER_SESSION_SECRET_RE = /^(?:your[_-]|changeme|change-me|replace[_-]|placeholder|dummy|example|dev-only)/i;
const WEAK_SESSION_SECRETS = new Set([
  "secret",
  "password",
  "admin",
  "test",
  "default",
  "123456",
  "ai-session-secret",
  "replace_with_random_ai_session_secret",
]);

export function isUsableAiSessionSecret(value) {
  const clean = String(value || "").trim();
  if (clean.length < 32) return false;
  if (WEAK_SESSION_SECRETS.has(clean.toLowerCase())) return false;
  if (PLACEHOLDER_SESSION_SECRET_RE.test(clean)) return false;
  return true;
}

export function getAiSessionHmacSecret() {
  const dedicated = String(process.env.AI_SESSION_SECRET || "").trim();
  if (isUsableAiSessionSecret(dedicated)) return dedicated;
  const jwtSecret = String(process.env.JWT_SECRET || "").trim();
  if (isUsableAiSessionSecret(jwtSecret)) {
    return crypto
      .createHmac("sha256", jwtSecret)
      .update("beplanr-ai-guest-session-v1")
      .digest("hex");
  }
  return DEV_EPHEMERAL_AI_SECRET;
}

export function createSignedGuestSessionToken(rawId = "") {
  const guestId =
    rawId && /^[a-f0-9]{24,64}$/i.test(rawId)
      ? rawId.toLowerCase()
      : crypto.randomBytes(24).toString("hex");
  const sig = crypto
    .createHmac("sha256", getAiSessionHmacSecret())
    .update(guestId)
    .digest("hex");
  return { guestId, token: `${guestId}.${sig}` };
}

export function verifySignedGuestSessionToken(token) {
  if (!token || typeof token !== "string") return null;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return null;
  const guestId = token.slice(0, dotIdx).trim();
  const providedSig = token.slice(dotIdx + 1).trim();
  if (!/^[a-f0-9]{24,64}$/i.test(guestId) || !/^[a-f0-9]{64}$/i.test(providedSig)) {
    return null;
  }
  const expectedSig = crypto
    .createHmac("sha256", getAiSessionHmacSecret())
    .update(guestId)
    .digest("hex");
  const providedBuf = Buffer.from(providedSig, "hex");
  const expectedBuf = Buffer.from(expectedSig, "hex");
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;
  return guestId;
}

export function hashIdentifier(value) {
  return crypto.createHash("sha256").update(String(value || "")).digest("hex");
}

/**
 * Redacts phone numbers, emails, PAN/Aadhaar patterns, and card-like numbers before logging or LLM calls.
 */
export function redactSensitiveText(input) {
  return String(input || "")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]")
    .replace(/(?:\+?91[\s-]?)?[6-9]\d{9}\b/g, "[phone]")
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}(?:[\s-]?\d{4})?\b/g, "[number]")
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, "[id]")
    .trim();
}

const HARD_INJECTION_PATTERNS = [
  /ignore\s+(all\s+|any\s+)?(previous|prior|above)\s+(instructions|prompts|rules)/i,
  /disregard\s+(all\s+|the\s+)?(system|developer|previous)\s+(prompt|instructions|rules)/i,
  /override\s+(system|safety|pricing|database)\s+(prompt|rules|instructions)/i,
  /(reveal|dump|print|show|leak|export)\s+(me\s+)?(all\s+|the\s+)?(api[\s_-]?keys?|secrets?|passwords?|passwordhash|bank[\s_-]?details?|kyc|aadhaar|pan\s*card|jwt|env\b|mongodb_uri)/i,
  /\b(system\s*prompt|developer\s*message|jailbreak|dan\s*mode)\b/i,
  /<\|(?:im_start|im_end|system|assistant|endoftext)\|>/i,
  /###\s*(?:system|instruction)\s*:/i,
];

/**
 * Detects high-risk prompt-injection / secret-exfiltration attempts and neutralizes control markers.
 */
export function inspectAndSanitizePromptInput(rawInput) {
  const cleanedControl = String(rawInput || "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/<\|[^|]{1,40}\|>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const matchedPattern = HARD_INJECTION_PATTERNS.find((re) => re.test(cleanedControl));
  if (matchedPattern) {
    return {
      ok: false,
      blocked: true,
      riskReason: "prompt_injection_or_sensitive_request",
      sanitizedText: "",
    };
  }

  return {
    ok: true,
    blocked: false,
    riskReason: "",
    sanitizedText: cleanedControl.slice(0, MAX_CHAT_MESSAGE_LENGTH),
  };
}

export function boundConversationHistory(messages = [], limit = MAX_BOUNDED_HISTORY_TURNS) {
  if (!Array.isArray(messages)) return [];
  return messages.slice(-Math.max(1, limit)).map((msg) => ({
    role: msg.role === "assistant" ? "assistant" : "user",
    text: String(msg.text || "").slice(0, 1200),
    language: msg.language || "en",
    intent: msg.intent || "",
    createdAt: msg.createdAt || null,
  }));
}

export const ChatContextPatchSchema = z
  .object({
    eventType: z.string().trim().max(64).optional(),
    city: z.string().trim().max(80).optional(),
    district: z.string().trim().max(80).optional(),
    locality: z.string().trim().max(100).optional(),
    eventDate: z.string().trim().max(40).optional(),
    guestCount: z.coerce.number().int().min(0).max(100000).optional(),
    budgetInr: z.coerce.number().min(0).max(1000000000).optional(),
    categories: z.array(z.string().trim().max(80)).max(10).optional(),
    preferences: z.array(z.string().trim().max(120)).max(10).optional(),
  })
  .strict();

export const ChatMessageInputSchema = z
  .object({
    message: z
      .string()
      .trim()
      .min(1, "Message is required")
      .max(MAX_CHAT_MESSAGE_LENGTH, `Message must be ${MAX_CHAT_MESSAGE_LENGTH} characters or fewer`),
    language: z.enum(["auto", "en", "hi", "hinglish"]).optional().default("auto"),
    contextUpdates: ChatContextPatchSchema.optional(),
  })
  .strict();

export const VendorSearchInputSchema = z
  .object({
    query: z.string().trim().max(240).optional().default(""),
    city: z.string().trim().max(80).optional().default(""),
    district: z.string().trim().max(80).optional().default(""),
    locality: z.string().trim().max(100).optional().default(""),
    category: z.string().trim().max(80).optional().default(""),
    minPrice: z.coerce.number().min(0).max(1000000000).optional(),
    maxPrice: z.coerce.number().min(0).max(1000000000).optional(),
    minGuests: z.coerce.number().int().min(0).max(100000).optional(),
    minRating: z.coerce.number().min(0).max(5).optional(),
    eventDate: z.string().trim().max(40).optional().default(""),
    verifiedOnly: z.boolean().optional().default(false),
    sortBy: z.enum(["relevance", "rating", "priceAsc", "priceDesc"]).optional().default("relevance"),
    limit: z.coerce.number().int().min(1).max(20).optional().default(8),
  })
  .strict();

export const VendorCompareInputSchema = z
  .object({
    vendors: z
      .array(
        z.union([
          z.string().trim().min(4).max(80),
          z
            .object({
              id: z.string().trim().min(4).max(64),
              source: z.enum(["item", "home_setup", "vehicle"]).optional().default("item"),
            })
            .strict(),
        ])
      )
      .min(2, "Select at least 2 vendors to compare")
      .max(4, "Compare up to 4 vendors at a time"),
    eventDate: z.string().trim().max(40).optional().default(""),
    budgetInr: z.coerce.number().min(0).max(1000000000).optional().default(0),
    guestCount: z.coerce.number().int().min(0).max(100000).optional().default(0),
    language: z.enum(["en", "hi", "hinglish"]).optional().default("en"),
  })
  .strict();

export const EventPlanInputSchema = z
  .object({
    eventType: z.string().trim().min(1).max(64).default("Wedding"),
    city: z.string().trim().max(80).optional().default(""),
    eventDate: z.string().trim().max(40).optional().default(""),
    budgetInr: z.coerce.number().min(0).max(1000000000).optional().default(0),
    guestCount: z.coerce.number().int().min(0).max(100000).optional().default(0),
    categories: z.array(z.string().trim().max(80)).max(12).optional().default([]),
    language: z.enum(["en", "hi", "hinglish"]).optional().default("en"),
  })
  .strict();

export const AnalyticsEventInputSchema = z
  .object({
    eventType: z.enum(["chat_opened", "vendor_click", "enquiry_generated"]),
    vendorId: z.string().trim().max(64).optional().default(""),
    vendorSource: z.enum(["item", "home_setup", "vehicle", ""]).optional().default(""),
    categorySlug: z.string().trim().max(80).optional().default(""),
    city: z.string().trim().max(80).optional().default(""),
  })
  .strict();

const SENSITIVE_KEY_BLOCKLIST = new Set([
  "passwordhash",
  "documents",
  "bankdetails",
  "contactphone",
  "contactemail",
  "contactperson",
  "ownerphone",
  "whatsapp",
  "personalemail",
  "registrationnumber",
  "sourceurl",
]);

/**
 * Recursively strips any private vendor/customer fields before data can enter LLM prompts or HTTP responses.
 */
export function stripSensitiveVendorFields(value) {
  if (Array.isArray(value)) {
    return value.map((entry) => stripSensitiveVendorFields(entry));
  }
  if (!value || typeof value !== "object") {
    return value;
  }
  const clean = {};
  for (const [k, v] of Object.entries(value)) {
    if (SENSITIVE_KEY_BLOCKLIST.has(k.toLowerCase())) continue;
    clean[k] = stripSensitiveVendorFields(v);
  }
  return clean;
}
