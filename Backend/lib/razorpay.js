import Razorpay from "razorpay";
import crypto from "crypto";

let rzp = null;
let cachedKeyId = "";
let cachedKeySecret = "";

export function isRazorpayConfigured() {
  const keyId = String(process.env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || "").trim();
  return Boolean(keyId && keySecret);
}

export function isRazorpayWebhookConfigured() {
  return Boolean(String(process.env.RAZORPAY_WEBHOOK_SECRET || "").trim());
}

export function getRazorpay() {
  const keyId = String(process.env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || "").trim();

  if (!keyId || !keySecret) {
    throw new Error("Razorpay payment gateway is not configured");
  }

  if (rzp && cachedKeyId === keyId && cachedKeySecret === keySecret) {
    return rzp;
  }

  rzp = new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
  cachedKeyId = keyId;
  cachedKeySecret = keySecret;
  return rzp;
}

function timingSafeHexEqual(expectedHex, providedHex) {
  if (typeof expectedHex !== "string" || typeof providedHex !== "string") {
    return false;
  }
  const normalizedProvided = providedHex.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(expectedHex) || !/^[0-9a-f]{64}$/.test(normalizedProvided)) {
    return false;
  }
  const expectedBuf = Buffer.from(expectedHex, "hex");
  const providedBuf = Buffer.from(normalizedProvided, "hex");
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export function verifyRazorpaySignature({ orderId, paymentId, signature }) {
  const secret = String(process.env.RAZORPAY_KEY_SECRET || "").trim();
  if (!secret || !orderId || !paymentId || !signature) {
    return false;
  }

  const body = `${String(orderId).trim()}|${String(paymentId).trim()}`;
  const expected = crypto.createHmac("sha256", secret).update(body).digest("hex");
  return timingSafeHexEqual(expected, signature);
}

export function verifyRazorpayWebhookSignature({ rawBody, signature }) {
  const webhookSecret = String(process.env.RAZORPAY_WEBHOOK_SECRET || "").trim();
  if (!webhookSecret || !signature) {
    return false;
  }
  if (!Buffer.isBuffer(rawBody) && typeof rawBody !== "string") {
    return false;
  }

  const expected = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  return timingSafeHexEqual(expected, signature);
}
