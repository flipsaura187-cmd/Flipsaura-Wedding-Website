import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from process.cwd() and fallback to Backend/.env
dotenv.config();
dotenv.config({ path: path.resolve(__dirname, ".env") });

import net from "net";
import express from "express";
import compression from "compression";
import cors from "cors";
import cookieParser from "cookie-parser";
import { dbConnect } from "./lib/db.js";
import { validateJwtSecurityConfig } from "./middleware/auth.js";

import authRoutes from "./routes/authRoutes.js";
import itemRoutes from "./routes/itemRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import blogRoutes from "./routes/blogRoutes.js";
import bookingRoutes from "./routes/bookingRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import vendorRoutes from "./routes/vendorRoutes.js";
import contactRoutes from "./routes/contactRoutes.js";
import enquiryRoutes from "./routes/enquiryRoutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import eventRoutes from "./routes/eventRoutes.js";
import roomRoutes from "./routes/roomRoutes.js";
import whatsappRoutes from "./routes/whatsappRoutes.js";
import homeSetupV2Routes from "./routes/homeSetupV2Routes.js";
import vehicleRoutes from "./routes/vehicleRoutes.js";
import invitationRoutes, { createInvitationRateLimiter } from "./routes/invitationRoutes.js";
import { handleInvitationRazorpayWebhook } from "./controllers/invitationPaymentController.js";
import { handleCheckoutRazorpayWebhook } from "./controllers/checkoutPaymentController.js";
import cartRoutes from "./routes/cartRoutes.js";
import customerRoutes from "./routes/customerRoutes.js";
import aiAssistantRoutes from "./routes/aiAssistantRoutes.js";
import sitemapRoutes from "./routes/sitemapRoutes.js";

const TRUSTED_NAMED_SUBNETS = new Set(["loopback", "linklocal", "uniquelocal"]);

function isValidCidrEntry(entry) {
  const slashIdx = entry.indexOf("/");
  if (slashIdx === -1) return false;
  const ipPart = entry.slice(0, slashIdx).trim();
  const prefixRaw = entry.slice(slashIdx + 1).trim();
  if (!/^\d+$/.test(prefixRaw)) return false;
  const prefix = Number(prefixRaw);
  const ipVersion = net.isIP(ipPart);
  if (ipVersion === 4) return prefix >= 0 && prefix <= 32;
  if (ipVersion === 6) return prefix >= 0 && prefix <= 128;
  return false;
}

/**
 * Parses TRUST_PROXY safely without allowing spoofable `true` or wildcard topologies.
 */
export function parseTrustProxyConfig(rawValue) {
  if (rawValue === undefined || rawValue === null) return false;
  const trimmed = String(rawValue).trim();
  if (!trimmed) return false;

  const lower = trimmed.toLowerCase();
  if (lower === "false" || lower === "0") return false;

  if (lower === "true" || lower === "*") {
    console.error(
      "[Security CRITICAL] TRUST_PROXY=true or '*' is prohibited because it trusts spoofable X-Forwarded-For headers. Falling back to trust proxy = false."
    );
    return false;
  }

  if (/^-?\d+$/.test(trimmed)) {
    const hops = Number(trimmed);
    if (hops >= 1 && hops <= 5) {
      return hops;
    }
    console.error(
      `[Security CRITICAL] TRUST_PROXY hop count '${trimmed}' must be between 1 and 5. Falling back to trust proxy = false.`
    );
    return false;
  }

  const entries = trimmed
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (entries.length === 0) return false;

  const normalized = [];
  for (const entry of entries) {
    const entryLower = entry.toLowerCase();
    if (TRUSTED_NAMED_SUBNETS.has(entryLower)) {
      normalized.push(entryLower);
      continue;
    }
    if (net.isIP(entry) !== 0 || isValidCidrEntry(entry)) {
      normalized.push(entry);
      continue;
    }
    console.error(
      `[Security CRITICAL] Invalid TRUST_PROXY entry '${entry}'. Must be hop count 1-5, loopback/linklocal/uniquelocal, or valid IP/CIDR. Falling back to trust proxy = false.`
    );
    return false;
  }

  return normalized;
}

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", parseTrustProxyConfig(process.env.TRUST_PROXY));

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  next();
});

const PORT = Number(process.env.PORT || 5000);

export function normalizeCorsOrigin(rawOrigin) {
  if (!rawOrigin || typeof rawOrigin !== "string") return "";
  const trimmed = rawOrigin.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol !== "http:" &&
      parsed.protocol !== "https:" &&
      parsed.protocol !== "capacitor:"
    ) {
      return "";
    }
    return parsed.origin;
  } catch {
    return "";
  }
}

const DEFAULT_PROD_ORIGINS = [
  "https://beplanr.com",
  "https://www.beplanr.com",
  "https://flipsaura.com",
  "https://www.flipsaura.com",
  "https://flipsaura-wedding-website.vercel.app",
  "https://localhost",
  "http://localhost",
  "capacitor://localhost",
];

export function buildAllowedCorsOrigins(env = process.env) {
  const allowed = new Set(DEFAULT_PROD_ORIGINS);
  const singleKeys = [env.FRONTEND_ORIGIN, env.CLIENT_URL, env.NEXT_PUBLIC_SITE_URL];
  for (const val of singleKeys) {
    const normalized = normalizeCorsOrigin(val);
    if (normalized) allowed.add(normalized);
  }

  const listRaw = String(env.CORS_ALLOWED_ORIGINS || "").trim();
  if (listRaw) {
    for (const item of listRaw.split(",")) {
      const normalized = normalizeCorsOrigin(item);
      if (normalized) allowed.add(normalized);
    }
  }

  return allowed;
}

export function isCorsOriginAllowed(origin, env = process.env) {
  // Requests without an Origin header (CLI, health checks, webhooks, direct navigation) are not cross-origin CORS requests.
  if (!origin) return true;

  const normalized = normalizeCorsOrigin(origin);
  if (!normalized) return false;

  const allowedOrigins = buildAllowedCorsOrigins(env);
  if (allowedOrigins.has(normalized)) {
    return true;
  }

  try {
    const parsed = new URL(normalized);
    if (
      parsed.protocol === "https:" &&
      (parsed.hostname === "beplanr.com" ||
        parsed.hostname.endsWith(".beplanr.com") ||
        parsed.hostname.endsWith(".vercel.app"))
    ) {
      return true;
    }

    const isProd = String(env.NODE_ENV || "").toLowerCase() === "production";
    if (
      !isProd &&
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    ) {
      return true;
    }
  } catch {
    return false;
  }

  return false;
}

app.use(
  cors({
    origin: (origin, callback) => {
      if (isCorsOriginAllowed(origin, process.env)) {
        return callback(null, true);
      }
      const err = new Error("Origin not allowed by CORS policy");
      err.status = 403;
      return callback(err);
    },
    credentials: true,
  })
);

function shouldCompress(req, res) {
  if (req.headers["x-no-compression"]) return false;
  if (res.getHeader("Content-Encoding")) return false;
  const contentType = String(res.getHeader("Content-Type") || "").toLowerCase();
  if (contentType.includes("text/event-stream")) return false;
  return compression.filter(req, res);
}

app.use(compression({ threshold: 1024, filter: shouldCompress }));
const invitationWebhookLimiter = createInvitationRateLimiter({
  scope: "webhook",
  windowMs: 60_000,
  max: 60,
  outagePolicy: "bounded_memory",
});

// Raw-body Razorpay webhook for invitations MUST be mounted before express.json()
app.post(
  "/api/invitations/webhook/razorpay",
  invitationWebhookLimiter,
  express.raw({ type: "application/json", limit: "1mb" }),
  handleInvitationRazorpayWebhook
);

// Raw-body Razorpay webhook for service & cart checkout MUST also be mounted before express.json()
app.post(
  "/api/payment/webhook/razorpay",
  invitationWebhookLimiter,
  express.raw({ type: "application/json", limit: "1mb" }),
  handleCheckoutRazorpayWebhook
);

app.use(express.json({ limit: "10mb" }));
app.use(cookieParser());

app.get("/health", (req, res) => {
  res.json({ ok: true, service: "FlipsAura backend" });
});

app.use("/api/auth", authRoutes);
app.use("/api/items", itemRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/blogs", blogRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/customer", customerRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/vendor", vendorRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/enquiries", enquiryRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/rooms", roomRoutes);
app.use("/api/vendor/rooms", roomRoutes);
app.use("/api/whatsapp", whatsappRoutes);
app.use("/api/home-setup-v2", homeSetupV2Routes);
app.use("/api/vendor/home-setup-v2", homeSetupV2Routes);
app.use("/api/vehicles", vehicleRoutes);
app.use("/api/invitations", invitationRoutes);
app.use("/api/ai-assistant", aiAssistantRoutes);
app.use("/api/sitemap.xml", sitemapRoutes);
app.get("/whatsapp-connect", (req, res) => res.redirect("/api/whatsapp/connect"));

app.use((req, res) => {
  res.status(404).json({ ok: false, error: "Route not found" });
});

app.use((error, req, res, next) => {
  const statusCode = Number(error?.status || error?.statusCode || 500);
  if (statusCode >= 500) {
    console.error(`[${req.method} ${req.originalUrl}]`, error);
  }
  res.status(statusCode).json({
    ok: false,
    error: error.message || "Internal server error",
  });
});

export { app };

export async function startServer() {
  try {
    validateJwtSecurityConfig({ allowThrow: true });
    await dbConnect();
    console.log("MongoDB connected");
    app.listen(PORT, () => {
      console.log(`FlipsAura backend running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
}

if (process.env.BEPLANR_SKIP_LISTEN !== "1") {
  startServer();
}
