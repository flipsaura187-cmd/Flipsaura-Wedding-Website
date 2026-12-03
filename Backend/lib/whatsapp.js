/**
 * WhatsApp Gateway Integration for FlipsAura
 * Supports Meta WhatsApp Cloud API (official), FireClashPro, Twilio, and Test/Mock mode.
 */

import { dbConnect } from "./db.js";
import Booking from "../models/Booking.js";
import User from "../models/User.js";
import Item from "../models/Item.js";
import Category from "../models/Category.js";

/**
 * Normalizes phone numbers into E.164-compatible digits format.
 * Defaults 10-digit Indian numbers with country code "91".
 */
export function normalizePhoneNumber(rawPhone) {
  if (!rawPhone || typeof rawPhone !== "string") return "";
  let digits = rawPhone.replace(/\D/g, "");

  // Remove leading 0 if present (common in Indian mobile numbers like 09876543210)
  if (digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  // If 10 digits (standard Indian mobile number without country code), prepend 91
  if (digits.length === 10) {
    digits = "91" + digits;
  }

  return digits;
}

/**
 * Safely masks a phone number for logging without exposing full customer/admin PII.
 * Example: "919876543210" -> "+91 ******3210"
 */
export function maskPhoneNumber(phone) {
  if (!phone) return "";
  const cleaned = String(phone).replace(/\D/g, "");
  if (cleaned.length < 4) return phone;
  const last4 = cleaned.slice(-4);
  const prefix = cleaned.length > 4 ? `+${cleaned.slice(0, 2)} ` : "";
  return `${prefix}******${last4}`;
}

/**
 * Detects the active WhatsApp provider based on environment configuration.
 */
export function getWhatsAppProvider() {
  const provider = (process.env.WHATSAPP_PROVIDER || process.env.OTP_PROVIDER || "").trim().toLowerCase();
  if (provider) return provider;

  if (process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) {
    return "meta";
  }

  if (
    (process.env.TWILIO_ACCOUNT_SID || process.env.Twilio_Account_SID) &&
    (process.env.TWILIO_AUTH_TOKEN || process.env.Twilio_Auth_Token)
  ) {
    return "twilio";
  }

  if (process.env.WHATSAPP_API_KEY || process.env.WHATSAPP_APIKEY || process.env.WHATSAPP_SESSION_ID) {
    return "fireclashpro";
  }

  return "unconfigured";
}

/**
 * Validates WhatsApp environment configuration at server startup without exposing secrets.
 */
export function validateWhatsAppEnv() {
  const provider = getWhatsAppProvider();
  const missing = [];

  if (provider === "unconfigured") {
    console.warn("[WhatsApp Startup] No WhatsApp provider configured; outbound WhatsApp notifications will be skipped until configured.");
    return { ok: true, provider, missing };
  }

  if (provider === "mock") {
    console.log("[WhatsApp Startup] Operating in mock mode (no live WhatsApp messages will be sent).");
    return { ok: true, provider, missing };
  }

  if (provider === "fireclashpro") {
    if (!(process.env.WHATSAPP_API_KEY || process.env.WHATSAPP_APIKEY || "").trim()) {
      missing.push("WHATSAPP_API_KEY");
    }
    if (!(process.env.WHATSAPP_SESSION_ID || process.env.WHATSAPP_SESSIONID || "").trim()) {
      missing.push("WHATSAPP_SESSION_ID");
    }
  } else if (provider === "meta") {
    if (!(process.env.WHATSAPP_ACCESS_TOKEN || "").trim()) {
      missing.push("WHATSAPP_ACCESS_TOKEN");
    }
    if (!(process.env.WHATSAPP_PHONE_NUMBER_ID || "").trim()) {
      missing.push("WHATSAPP_PHONE_NUMBER_ID");
    }
  } else if (provider === "twilio") {
    if (!(process.env.TWILIO_ACCOUNT_SID || process.env.Twilio_Account_SID || "").trim()) {
      missing.push("TWILIO_ACCOUNT_SID");
    }
    if (!(process.env.TWILIO_AUTH_TOKEN || process.env.Twilio_Auth_Token || "").trim()) {
      missing.push("TWILIO_AUTH_TOKEN");
    }
    if (!(process.env.TWILIO_WHATSAPP_NUMBER || "").trim()) {
      missing.push("TWILIO_WHATSAPP_NUMBER");
    }
  }

  if (missing.length > 0) {
    console.warn(
      `[WhatsApp Startup] Provider '${provider}' is selected but missing required environment variable(s): ${missing.join(", ")}.`
    );
    return { ok: false, provider, missing };
  }

  return { ok: true, provider, missing };
}

/**
 * Formats WhatsApp notification text for Admin when a new booking is created.
 */
export function formatAdminBookingWhatsAppMessage(booking, item, vendor) {
  const bookingId = String(booking?._id || "N/A");
  const customerName = booking?.name || "Valued Customer";
  const customerPhone = booking?.phone || "N/A";
  const serviceName = item?.title || "Booked Service";
  const categoryName = item?.category?.name || "";
  const vendorName =
    vendor?.vendorProfile?.businessName ||
    vendor?.vendorProfile?.ownerName ||
    vendor?.name ||
    "";
  const bookingDate =
    booking?.eventDate ||
    (booking?.createdAt
      ? new Date(booking.createdAt).toLocaleDateString("en-IN", {
          year: "numeric",
          month: "short",
          day: "numeric",
        })
      : "N/A");
  const bookingStatus = booking?.status || "pending";
  const amountStr =
    booking?.amount !== undefined
      ? `₹${Number(booking.amount).toLocaleString("en-IN")}`
      : "";

  let msg = `*New Booking Received — FlipsAura!*\n\n`;
  msg += `*Booking ID:* ${bookingId}\n`;
  msg += `*Customer:* ${customerName}\n`;
  msg += `*Phone:* ${customerPhone}\n`;
  msg += `*Service:* ${serviceName}${categoryName ? ` (${categoryName})` : ""}\n`;
  if (vendorName) {
    msg += `*Vendor:* ${vendorName}\n`;
  }
  msg += `*Date:* ${bookingDate}\n`;
  if (amountStr) {
    msg += `*Amount:* ${amountStr}\n`;
  }
  msg += `*Status:* ${bookingStatus}\n`;
  if (booking?.notes) {
    msg += `*Notes:* ${booking.notes}\n`;
  }
  if (booking?.address) {
    msg += `*Address:* ${booking.address}\n`;
  }
  msg += `\nPlease check the admin dashboard for more details.`;
  return msg;
}

/**
 * Formats WhatsApp confirmation text for Customer when their booking is created.
 */
export function formatCustomerBookingWhatsAppMessage(booking, item, vendor) {
  const customerName = booking?.name || "Customer";
  const bookingId = String(booking?._id || "N/A");
  const serviceName = item?.title || "Booked Service";
  const bookingDate =
    booking?.eventDate ||
    (booking?.createdAt
      ? new Date(booking.createdAt).toLocaleDateString("en-IN", {
          year: "numeric",
          month: "short",
          day: "numeric",
        })
      : "N/A");
  const bookingStatus = booking?.status || "pending";
  const vendorName =
    vendor?.vendorProfile?.businessName ||
    vendor?.vendorProfile?.ownerName ||
    vendor?.name ||
    "";
  const amountStr =
    booking?.amount !== undefined
      ? `₹${Number(booking.amount).toLocaleString("en-IN")}`
      : "";

  let msg = `Hi ${customerName}!\n\n`;
  msg += `Thank you for choosing FlipsAura. Your booking has been received successfully.\n\n`;
  msg += `*Booking ID:* ${bookingId}\n`;
  msg += `*Service:* ${serviceName}\n`;
  if (vendorName) {
    msg += `*Vendor:* ${vendorName}\n`;
  }
  msg += `*Date:* ${bookingDate}\n`;
  if (amountStr) {
    msg += `*Amount:* ${amountStr}\n`;
  }
  msg += `*Status:* ${bookingStatus}\n\n`;
  msg += `We will keep you updated about your booking.\n\n`;
  msg += `Thank you for choosing FlipsAura!`;
  return msg;
}

/**
 * Sends a generic WhatsApp message via the configured provider.
 */
export async function sendWhatsAppMessage({
  to,
  text,
  templateName,
  templateLanguage = "en_US",
  templateComponents = [],
}) {
  const normalizedPhone = normalizePhoneNumber(to);
  if (!normalizedPhone || normalizedPhone.length < 10) {
    return {
      success: false,
      error: "Invalid phone number format for WhatsApp delivery",
    };
  }

  const provider = getWhatsAppProvider();
  const maskedRecipient = maskPhoneNumber(normalizedPhone);

  // 1. Mock / Test provider
  if (provider === "mock") {
    console.log(`[WhatsApp Mock Dispatch] Recipient: ${maskedRecipient}`);
    console.log(`[WhatsApp Mock Content] ${text.replace(/\n/g, " ")}`);
    return {
      success: true,
      provider: "mock",
      messageId: `mock_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      mocked: true,
    };
  }

  // 2. Unconfigured provider
  if (provider === "unconfigured") {
    console.warn(
      `[WhatsApp Gateway] No active WhatsApp credentials configured in environment. Skipping delivery to ${maskedRecipient}.`
    );
    return {
      success: false,
      unconfigured: true,
      error: "WhatsApp gateway credentials not configured in environment.",
    };
  }

  // 3. Meta WhatsApp Cloud API (Official WhatsApp Business Platform)
  if (provider === "meta") {
    const accessToken = (process.env.WHATSAPP_ACCESS_TOKEN || "").trim();
    const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || "").trim();

    if (!accessToken || !phoneNumberId) {
      console.warn(
        "[WhatsApp Cloud API] Missing WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID in environment"
      );
      return {
        success: false,
        error: "Missing Meta WhatsApp Cloud API credentials",
      };
    }

    const apiUrl = `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`;

    let payload;
    if (templateName) {
      payload = {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: normalizedPhone,
        type: "template",
        template: {
          name: templateName,
          language: { code: templateLanguage },
          components: templateComponents,
        },
      };
    } else {
      payload = {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: normalizedPhone,
        type: "text",
        text: { preview_url: false, body: text },
      };
    }

    try {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok && data?.messages?.[0]?.id) {
        console.log(
          `[WhatsApp Cloud API] Message dispatched successfully to ${maskedRecipient} (ID: ${data.messages[0].id})`
        );
        return {
          success: true,
          provider: "meta",
          messageId: data.messages[0].id,
          data,
        };
      }

      console.warn(
        `[WhatsApp Cloud API Error] Delivery failed to ${maskedRecipient}:`,
        data?.error?.message || response.statusText
      );
      return {
        success: false,
        provider: "meta",
        error: data?.error?.message || "Failed to deliver WhatsApp message via Meta Cloud API",
        data,
      };
    } catch (err) {
      console.error(
        `[WhatsApp Cloud API Exception] Delivery error to ${maskedRecipient}:`,
        err.message
      );
      return {
        success: false,
        provider: "meta",
        error: err.message,
      };
    }
  }

  // 4. Twilio WhatsApp API
  if (provider === "twilio") {
    const accountSid = (process.env.TWILIO_ACCOUNT_SID || process.env.Twilio_Account_SID || "").trim();
    const authToken = (process.env.TWILIO_AUTH_TOKEN || process.env.Twilio_Auth_Token || "").trim();
    const twilioFromNumber = (
      process.env.TWILIO_PHONE_NUMBER ||
      process.env.TWILIO_WHATSAPP_NUMBER ||
      process.env.WHATSAPP_ADMIN_PHONE ||
      ""
    ).trim();

    if (!accountSid || !authToken || !twilioFromNumber) {
      console.warn("[Twilio WhatsApp] Missing Twilio credentials in environment");
      return {
        success: false,
        error: "Missing Twilio WhatsApp credentials",
      };
    }

    const apiUrl = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
    const basicAuth = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
    const formData = new URLSearchParams();
    formData.append("From", twilioFromNumber.startsWith("whatsapp:") ? twilioFromNumber : `whatsapp:${twilioFromNumber}`);
    formData.append("To", `whatsapp:+${normalizedPhone}`);
    formData.append("Body", text);

    try {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          Authorization: `Basic ${basicAuth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok && data?.sid) {
        console.log(
          `[Twilio WhatsApp] Message dispatched successfully to ${maskedRecipient} (SID: ${data.sid})`
        );
        return {
          success: true,
          provider: "twilio",
          messageId: data.sid,
          data,
        };
      }

      console.warn(
        `[Twilio WhatsApp Error] Delivery failed to ${maskedRecipient}:`,
        data?.message || response.statusText
      );
      return {
        success: false,
        provider: "twilio",
        error: data?.message || "Failed to deliver WhatsApp message via Twilio",
        data,
      };
    } catch (err) {
      console.error(
        `[Twilio WhatsApp Exception] Delivery error to ${maskedRecipient}:`,
        err.message
      );
      return {
        success: false,
        provider: "twilio",
        error: err.message,
      };
    }
  }

  // 5. FireClashPro Gateway (existing integration)
  const apiUrl =
    (process.env.WHATSAPP_API_URL || "https://waapi.fireclashpro.com/api/v1/messages/send").trim();
  const apiKey = (
    process.env.WHATSAPP_API_KEY ||
    process.env.WHATSAPP_APIKEY ||
    ""
  ).trim();
  const sessionId = (
    process.env.WHATSAPP_SESSION_ID ||
    process.env.WHATSAPP_SESSIONID ||
    ""
  ).trim();

  if (!apiKey || !sessionId) {
    console.warn(
      "[WhatsApp Gateway] WHATSAPP_API_KEY or WHATSAPP_SESSION_ID is not configured in .env"
    );
    return {
      success: false,
      error: "WhatsApp gateway credentials not configured.",
    };
  }

  try {
    const payload = {
      session_id: sessionId,
      recipient: normalizedPhone,
      message: text,
    };

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "X-API-Key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });

    const data = await response.json().catch(() => ({}));

    if (
      response.ok &&
      (data.status === "SENT" || data.status === "queued" || data.success === true)
    ) {
      console.log(`[WhatsApp Gateway] Successfully queued/sent message to ${maskedRecipient}`);
      return {
        success: true,
        provider: "fireclashpro",
        messageId: data.id || data.message_id || "sent",
        data,
      };
    }

    if (data.error?.code === "PLAN_REQUIRED") {
      console.warn(
        `[WhatsApp Gateway Warning] FireClashPro subscription plan is required or expired. Choose a plan on fireclashpro.com to enable automatic WhatsApp dispatch.`
      );
      return {
        success: false,
        provider: "fireclashpro",
        planRequired: true,
        error: "FireClashPro active plan required to send WhatsApp messages. Please renew plan on fireclashpro.com.",
      };
    }

    if (data.error?.code === "NOT_FOUND") {
      console.warn(
        `[WhatsApp Gateway Warning] Session ${sessionId} not found on FireClashPro. Session may need re-creation or plan activation.`
      );
      return {
        success: false,
        provider: "fireclashpro",
        notFound: true,
        error: "FireClashPro session not found. Please activate plan and re-link WhatsApp.",
      };
    }

    if (data.error?.code === "SESSION_NOT_CONNECTED") {
      console.warn(
        `[WhatsApp Gateway Warning] Session ${sessionId} is not connected on FireClashPro. Please scan QR code in fireclashpro.com dashboard.`
      );
      return {
        success: false,
        provider: "fireclashpro",
        sessionNotConnected: true,
        error:
          "WhatsApp session is not connected. Please scan QR code on FireClashPro dashboard.",
      };
    }

    console.warn("[WhatsApp Gateway Error]", data?.error?.message || data);
    return {
      success: false,
      provider: "fireclashpro",
      error: data?.error?.message || "Failed to send WhatsApp message via FireClashPro",
      data,
    };
  } catch (error) {
    console.error("[WhatsApp Gateway Exception]", error.message);
    return {
      success: false,
      provider: "fireclashpro",
      error: error.message,
    };
  }
}

/**
 * Sends a verification OTP to a user for account or phone verification via Twilio (SMS/WhatsApp)
 * with automatic fallback to WhatsApp gateway.
 * Preserves the exact signature and behavior expected across the application.
 */
export async function sendWhatsAppOtp(phone, otp) {
  const normalizedPhone = normalizePhoneNumber(phone);
  if (!normalizedPhone || normalizedPhone.length < 10) {
    return {
      success: false,
      error: "Invalid mobile number format for verification delivery",
    };
  }

  // 1. Send Normal SMS via SMS Gateway / Twilio
  try {
    const { sendNormalSmsOtp } = await import("./sms.js");
    const smsRes = await sendNormalSmsOtp(phone, otp);
    if (smsRes.success) {
      return smsRes;
    }
    console.warn(`[Normal SMS Dispatch Warning]: ${smsRes.error}. Falling back to WhatsApp...`);
  } catch (err) {
    console.warn(`[Normal SMS Exception]: ${err.message}. Falling back to WhatsApp...`);
  }

  const messageText = `*FlipsAura Account Verification*\n\nYour 6-digit verification code is: *${otp}*\n\nThis OTP is valid for 10 minutes. Please enter this code to complete your signup.\n\n_Note: Please do not share this OTP with anyone._\n\nThank you,\nTeam FlipsAura`;

  console.log(`\n======================================================`);
  console.log(`[WhatsApp OTP Dispatch]`);
  console.log(`To Phone     : ${maskPhoneNumber(phone)} (Normalized: ${maskPhoneNumber(normalizedPhone)})`);
  console.log(`======================================================\n`);

  const result = await sendWhatsAppMessage({
    to: normalizedPhone,
    text: messageText,
    templateName: process.env.WHATSAPP_TEMPLATE_OTP || undefined,
  });

  return result;
}

export const sendVerificationOtp = sendWhatsAppOtp;

/**
 * Sends a WhatsApp notification to the Admin for a newly created booking.
 */
export async function sendBookingAdminWhatsApp(booking, item, vendor) {
  const adminPhone =
    process.env.WHATSAPP_ADMIN_PHONE ||
    process.env.ADMIN_PHONE ||
    "";

  let targetPhone = adminPhone;

  // Fallback to searching an Admin user record in database if env phone not provided
  if (!targetPhone) {
    try {
      await dbConnect();
      const adminUser = await User.findOne({
        role: "admin",
        phone: { $exists: true, $ne: "" },
      })
        .select("phone")
        .lean();
      if (adminUser?.phone) {
        targetPhone = adminUser.phone;
      }
    } catch (e) {
      // Non-fatal lookup error
    }
  }

  if (!targetPhone) {
    console.warn(
      "[WhatsApp Notification] WHATSAPP_ADMIN_PHONE is not configured. Admin WhatsApp alert skipped."
    );
    return {
      success: false,
      error: "Admin phone number not configured in WHATSAPP_ADMIN_PHONE.",
    };
  }

  const messageText = formatAdminBookingWhatsAppMessage(booking, item, vendor);
  return sendWhatsAppMessage({
    to: targetPhone,
    text: messageText,
    templateName: process.env.WHATSAPP_TEMPLATE_ADMIN_BOOKING || undefined,
  });
}

/**
 * Sends a WhatsApp confirmation to the Customer for a newly created booking.
 */
export async function sendBookingCustomerWhatsApp(booking, item, vendor) {
  const customerPhone = booking?.phone;
  if (!customerPhone) {
    console.warn(
      `[WhatsApp Notification] No phone number recorded for booking ${booking?._id}. Customer WhatsApp confirmation skipped.`
    );
    return {
      success: false,
      error: "No customer phone number available on booking.",
    };
  }

  const messageText = formatCustomerBookingWhatsAppMessage(booking, item, vendor);
  return sendWhatsAppMessage({
    to: customerPhone,
    text: messageText,
    templateName: process.env.WHATSAPP_TEMPLATE_CUSTOMER_BOOKING || undefined,
  });
}

/**
 * Orchestrates WhatsApp notifications for a new booking:
 * - Persists and respects delivery status flags to prevent duplicates.
 * - Handles admin and customer notifications in complete isolation.
 * - Never throws or disrupts booking lifecycle.
 */
export async function sendBookingWhatsAppNotifications(bookingId) {
  if (!bookingId) return { success: false, error: "bookingId is required" };

  try {
    await dbConnect();
    const booking = await Booking.findById(bookingId)
      .populate({
        path: "item",
        populate: { path: "category" },
      })
      .populate("vendor");

    if (!booking) {
      console.warn(`[WhatsApp Notification] Booking ${bookingId} not found`);
      return { success: false, error: "Booking not found" };
    }

    // Initialize notifications subdocument if missing
    if (!booking.notifications) {
      booking.notifications = {};
    }
    if (!booking.notifications.adminWhatsApp) {
      booking.notifications.adminWhatsApp = { sent: false };
    }
    if (!booking.notifications.customerWhatsApp) {
      booking.notifications.customerWhatsApp = { sent: false };
    }

    // Avoid duplicate dispatch if already completed
    if (
      booking.notifications.adminWhatsApp.sent &&
      booking.notifications.customerWhatsApp.sent
    ) {
      console.log(
        `[WhatsApp Notification] Notifications already sent for booking ${bookingId}. Skipping duplicate dispatch.`
      );
      return {
        success: true,
        skipped: true,
        admin: booking.notifications.adminWhatsApp,
        customer: booking.notifications.customerWhatsApp,
      };
    }

    const item = booking.item;
    const vendor = booking.vendor;

    // 1. Dispatch Admin Notification (isolated)
    let adminResult = null;
    if (!booking.notifications.adminWhatsApp.sent) {
      try {
        adminResult = await sendBookingAdminWhatsApp(booking, item, vendor);
        if (adminResult.success) {
          booking.notifications.adminWhatsApp = {
            sent: true,
            sentAt: new Date(),
            messageId: String(adminResult.messageId || "sent"),
            error: "",
          };
        } else {
          booking.notifications.adminWhatsApp = {
            sent: false,
            sentAt: null,
            messageId: "",
            error: String(adminResult.error || "Failed to send"),
          };
        }
      } catch (err) {
        console.error("[WhatsApp Admin Notification Exception]", err.message);
        booking.notifications.adminWhatsApp = {
          sent: false,
          sentAt: null,
          messageId: "",
          error: err.message,
        };
      }
    }

    // 2. Dispatch Customer Notification (isolated)
    let customerResult = null;
    if (!booking.notifications.customerWhatsApp.sent) {
      try {
        customerResult = await sendBookingCustomerWhatsApp(booking, item, vendor);
        if (customerResult.success) {
          booking.notifications.customerWhatsApp = {
            sent: true,
            sentAt: new Date(),
            messageId: String(customerResult.messageId || "sent"),
            error: "",
          };
        } else {
          booking.notifications.customerWhatsApp = {
            sent: false,
            sentAt: null,
            messageId: "",
            error: String(customerResult.error || "Failed to send"),
          };
        }
      } catch (err) {
        console.error("[WhatsApp Customer Notification Exception]", err.message);
        booking.notifications.customerWhatsApp = {
          sent: false,
          sentAt: null,
          messageId: "",
          error: err.message,
        };
      }
    }

    // 3. Persist notification status back to database
    try {
      await booking.save();
    } catch (saveErr) {
      console.error("[WhatsApp] Failed to update booking notification flags:", saveErr.message);
    }

    return {
      success: true,
      admin: booking.notifications.adminWhatsApp,
      customer: booking.notifications.customerWhatsApp,
    };
  } catch (outerErr) {
    console.error("[WhatsApp Notification System Error]", outerErr.message);
    return {
      success: false,
      error: outerErr.message,
    };
  }
}

/**
 * Formats WhatsApp confirmation text for Customer when their payment is received.
 */
export function formatCustomerPaymentWhatsAppMessage(booking, item, vendor) {
  const customerName = booking?.name || "Customer";
  const bookingId = String(booking?._id || "N/A");
  const serviceName = item?.title || "Booked Service";
  const bookingDate =
    booking?.eventDate ||
    (booking?.createdAt
      ? new Date(booking.createdAt).toLocaleDateString("en-IN", {
          year: "numeric",
          month: "short",
          day: "numeric",
        })
      : "N/A");
  const vendorName =
    vendor?.vendorProfile?.businessName ||
    vendor?.vendorProfile?.ownerName ||
    vendor?.name ||
    "";
  const amountStr =
    booking?.amount !== undefined
      ? `₹${Number(booking.amount).toLocaleString("en-IN")}`
      : "";
  const paymentId = booking?.payment?.paymentId || "Received";

  let msg = `*Payment Confirmed — FlipsAura!* 🎉\n\n`;
  msg += `Hi ${customerName}!\n\n`;
  msg += `We have successfully received your payment of *${amountStr}*.\n`;
  msg += `Your booking has been confirmed!\n\n`;
  msg += `*Booking ID:* ${bookingId}\n`;
  msg += `*Service:* ${serviceName}\n`;
  if (vendorName) {
    msg += `*Vendor:* ${vendorName}\n`;
  }
  msg += `*Event Date:* ${bookingDate}\n`;
  msg += `*Payment ID:* ${paymentId}\n`;
  msg += `*Status:* Confirmed / Paid\n\n`;
  msg += `Thank you for choosing FlipsAura!`;
  return msg;
}

/**
 * Formats WhatsApp notification text for Admin when payment is received for a booking.
 */
export function formatAdminPaymentWhatsAppMessage(booking, item, vendor) {
  const bookingId = String(booking?._id || "N/A");
  const customerName = booking?.name || "Customer";
  const customerPhone = booking?.phone || "N/A";
  const serviceName = item?.title || "Booked Service";
  const amountStr =
    booking?.amount !== undefined
      ? `₹${Number(booking.amount).toLocaleString("en-IN")}`
      : "";
  const paymentId = booking?.payment?.paymentId || "N/A";

  let msg = `*Payment Received — FlipsAura!* 💰\n\n`;
  msg += `*Booking ID:* ${bookingId}\n`;
  msg += `*Customer:* ${customerName}\n`;
  msg += `*Phone:* ${customerPhone}\n`;
  msg += `*Service:* ${serviceName}\n`;
  msg += `*Amount Paid:* ${amountStr}\n`;
  msg += `*Payment ID:* ${paymentId}\n`;
  msg += `*Status:* Paid\n\n`;
  msg += `Please check the admin dashboard for full booking details.`;
  return msg;
}

/**
 * Formats WhatsApp notification text for Vendor when a customer confirms payment for a booking.
 */
export function formatVendorPaymentWhatsAppMessage(booking, item, vendor) {
  const bookingId = String(booking?._id || "N/A");
  const customerName = booking?.name || "Customer";
  const customerPhone = booking?.phone || "N/A";
  const serviceName = item?.title || "Booked Service";
  const vendorName =
    vendor?.vendorProfile?.businessName ||
    vendor?.vendorProfile?.ownerName ||
    vendor?.name ||
    "Partner";
  const bookingDate =
    booking?.eventDate ||
    (booking?.createdAt
      ? new Date(booking.createdAt).toLocaleDateString("en-IN", {
          year: "numeric",
          month: "short",
          day: "numeric",
        })
      : "N/A");
  const amountStr =
    booking?.amount !== undefined
      ? `₹${Number(booking.amount).toLocaleString("en-IN")}`
      : "";
  const paymentId = booking?.payment?.paymentId || "Confirmed";

  let msg = `*New Booking Confirmed — FlipsAura!* 🎉\n\n`;
  msg += `Hi ${vendorName}!\n\n`;
  msg += `You have received a new confirmed & paid booking on FlipsAura.\n\n`;
  msg += `*Booking ID:* #${bookingId}\n`;
  msg += `*Service / Room:* ${serviceName}\n`;
  msg += `*Guest / Customer:* ${customerName}\n`;
  msg += `*Contact Phone:* ${customerPhone}\n`;
  msg += `*Event / Check-in Date:* 📅 ${bookingDate}\n`;
  msg += `*Amount Paid:* ${amountStr}\n`;
  msg += `*Payment ID:* ${paymentId}\n`;
  if (booking?.notes) {
    msg += `*Special Requests / Notes:* ${booking.notes}\n`;
  }
  msg += `\nPlease keep the reservation ready for the customer.`;
  return msg;
}

/**
 * Orchestrates WhatsApp notifications when payment is verified:
 * - Persists and respects delivery status flags to prevent duplicates.
 * - Handles admin, customer, and vendor notifications in complete isolation.
 * - Never throws or disrupts payment lifecycle.
 */
export async function sendPaymentWhatsAppNotifications(bookingId) {
  if (!bookingId) return { success: false, error: "bookingId is required" };

  try {
    await dbConnect();
    const booking = await Booking.findById(bookingId)
      .populate({
        path: "item",
        populate: { path: "category" },
      })
      .populate("vendor");

    if (!booking) {
      console.warn(`[WhatsApp Payment Notification] Booking ${bookingId} not found`);
      return { success: false, error: "Booking not found" };
    }

    if (!booking.notifications) {
      booking.notifications = {};
    }
    if (!booking.notifications.paymentAdminWhatsApp) {
      booking.notifications.paymentAdminWhatsApp = { sent: false };
    }
    if (!booking.notifications.paymentCustomerWhatsApp) {
      booking.notifications.paymentCustomerWhatsApp = { sent: false };
    }
    if (!booking.notifications.paymentVendorWhatsApp) {
      booking.notifications.paymentVendorWhatsApp = { sent: false };
    }

    if (
      booking.notifications.paymentAdminWhatsApp.sent &&
      booking.notifications.paymentCustomerWhatsApp.sent &&
      booking.notifications.paymentVendorWhatsApp.sent
    ) {
      return {
        success: true,
        skipped: true,
        admin: booking.notifications.paymentAdminWhatsApp,
        customer: booking.notifications.paymentCustomerWhatsApp,
        vendor: booking.notifications.paymentVendorWhatsApp,
      };
    }

    const item = booking.item;
    const vendor = booking.vendor;

    // 1. Dispatch Admin Payment Notification
    if (!booking.notifications.paymentAdminWhatsApp.sent) {
      try {
        const adminPhone =
          process.env.WHATSAPP_ADMIN_PHONE ||
          process.env.ADMIN_PHONE ||
          "";
        let targetPhone = adminPhone;
        if (!targetPhone) {
          const adminUser = await User.findOne({
            role: "admin",
            phone: { $exists: true, $ne: "" },
          })
            .select("phone")
            .lean();
          if (adminUser?.phone) targetPhone = adminUser.phone;
        }

        if (targetPhone) {
          const text = formatAdminPaymentWhatsAppMessage(booking, item, vendor);
          const res = await sendWhatsAppMessage({ to: targetPhone, text });
          booking.notifications.paymentAdminWhatsApp = {
            sent: !!res.success,
            sentAt: res.success ? new Date() : null,
            messageId: String(res.messageId || (res.success ? "sent" : "")),
            error: res.success ? "" : String(res.error || "Failed"),
          };
        } else {
          booking.notifications.paymentAdminWhatsApp = {
            sent: false,
            sentAt: null,
            messageId: "",
            error: "Admin phone not configured",
          };
        }
      } catch (err) {
        booking.notifications.paymentAdminWhatsApp = {
          sent: false,
          sentAt: null,
          messageId: "",
          error: err.message,
        };
      }
    }

    // 2. Dispatch Customer Payment Notification
    if (!booking.notifications.paymentCustomerWhatsApp.sent) {
      try {
        const customerPhone = booking?.phone;
        if (customerPhone) {
          const text = formatCustomerPaymentWhatsAppMessage(booking, item, vendor);
          const res = await sendWhatsAppMessage({ to: customerPhone, text });
          booking.notifications.paymentCustomerWhatsApp = {
            sent: !!res.success,
            sentAt: res.success ? new Date() : null,
            messageId: String(res.messageId || (res.success ? "sent" : "")),
            error: res.success ? "" : String(res.error || "Failed"),
          };
        } else {
          booking.notifications.paymentCustomerWhatsApp = {
            sent: false,
            sentAt: null,
            messageId: "",
            error: "Customer phone not recorded",
          };
        }
      } catch (err) {
        booking.notifications.paymentCustomerWhatsApp = {
          sent: false,
          sentAt: null,
          messageId: "",
          error: err.message,
        };
      }
    }

    // 3. Dispatch Vendor Payment Notification
    if (!booking.notifications.paymentVendorWhatsApp.sent) {
      try {
        const vendorPhone =
          vendor?.phone ||
          vendor?.vendorProfile?.ownerPhone ||
          vendor?.vendorProfile?.phone ||
          vendor?.vendorProfile?.whatsapp ||
          item?.contactPhone;

        if (vendorPhone) {
          const text = formatVendorPaymentWhatsAppMessage(booking, item, vendor);
          const res = await sendWhatsAppMessage({ to: vendorPhone, text });
          booking.notifications.paymentVendorWhatsApp = {
            sent: !!res.success,
            sentAt: res.success ? new Date() : null,
            messageId: String(res.messageId || (res.success ? "sent" : "")),
            error: res.success ? "" : String(res.error || "Failed"),
          };
        } else {
          booking.notifications.paymentVendorWhatsApp = {
            sent: false,
            sentAt: null,
            messageId: "",
            error: "Vendor phone not recorded",
          };
        }
      } catch (err) {
        booking.notifications.paymentVendorWhatsApp = {
          sent: false,
          sentAt: null,
          messageId: "",
          error: err.message,
        };
      }
    }

    try {
      await booking.save();
    } catch (saveErr) {
      console.error("[WhatsApp] Failed to update payment notification flags:", saveErr.message);
    }

    return {
      success: true,
      admin: booking.notifications.paymentAdminWhatsApp,
      customer: booking.notifications.paymentCustomerWhatsApp,
      vendor: booking.notifications.paymentVendorWhatsApp,
    };
  } catch (outerErr) {
    console.error("[WhatsApp Payment Notification Error]", outerErr.message);
    return { success: false, error: outerErr.message };
  }
}


