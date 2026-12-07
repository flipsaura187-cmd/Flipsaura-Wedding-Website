import crypto from "crypto";
import mongoose from "mongoose";
import { dbConnect } from "../lib/db.js";
import Booking from "../models/Booking.js";
import Item from "../models/Item.js";
import { sanitizePlainText } from "../lib/invitationUtils.js";
import {
  getRazorpay,
  isRazorpayConfigured,
  isRazorpayWebhookConfigured,
  verifyRazorpaySignature,
  verifyRazorpayWebhookSignature,
} from "../lib/razorpay.js";
import { sendMail, bookingConfirmationHtml, adminBookingAlertHtml, vendorBookingAlertHtml } from "../lib/mailer.js";
import { sendPaymentWhatsAppNotifications } from "../lib/whatsapp.js";

const ORDER_LOCK_TTL_MS = 30 * 1000;
const ORDER_EXPIRY_MS = 25 * 60 * 1000;

function computeBookingPaise(booking) {
  return Math.round(Number(booking?.amount || 0) * 100);
}

async function populateBookingForClient(bookingId) {
  return Booking.findById(bookingId)
    .populate({
      path: "item",
      select: "title slug city state address images contactPhone contactEmail category photographyPackages",
      populate: { path: "category", select: "name slug" },
    })
    .populate("vendor", "name email phone vendorProfile")
    .lean();
}

async function findSiblingPaidBooking(booking) {
  const isPackageOrPhoto =
    booking?.bookingType === "photography" ||
    booking?.bookingType === "package" ||
    Boolean(booking?.packageDetails?.packageKey);
  if (!isPackageOrPhoto) return null;

  return Booking.findOne({
    _id: { $ne: booking._id },
    user: booking.user,
    item: booking.item,
    eventDate: booking.eventDate,
    status: { $in: ["paid", "confirmed"] },
    ...(booking.packageDetails?.packageKey
      ? { "packageDetails.packageKey": booking.packageDetails.packageKey }
      : { bookingType: booking.bookingType }),
  })
    .select("_id bookingReference")
    .lean();
}

/**
 * Resolves authoritative tariff for photography/package bookings from Item when creating orders.
 */
async function syncAuthoritativeBookingAmount(booking) {
  const pkgKey = String(booking?.packageDetails?.packageKey || "").trim().toLowerCase();
  if (!pkgKey) {
    return { ok: true, amountInr: Number(booking?.amount || 0) };
  }

  const item = await Item.findById(booking.item).lean();
  if (!item) {
    return { ok: false, status: 404, error: "Booked service item no longer exists" };
  }

  const pkg = item.photographyPackages?.[pkgKey];
  const dbPrice = Math.round(Number(pkg?.price || 0));
  if (!pkg || !Number.isFinite(dbPrice) || dbPrice <= 0) {
    return { ok: false, status: 400, error: "Selected package is no longer available" };
  }

  if (Number(booking.amount) !== dbPrice) {
    booking.amount = dbPrice;
    booking.set("pricingBreakdown", {
      basePrice: dbPrice,
      taxRatePercent: 0,
      taxAmount: 0,
      taxInclusive: true,
      discountAmount: 0,
      promoCode: "",
      totalPayable: dbPrice,
    });
  }
  return { ok: true, amountInr: dbPrice };
}

function dispatchPaidBookingNotifications(booking) {
  if (!booking) return;

  sendPaymentWhatsAppNotifications(booking._id).catch((error) =>
    console.error("[WhatsApp] Payment WhatsApp notification error:", error.message)
  );

  Item.findById(booking.item)
    .populate("vendor")
    .lean()
    .then((item) => {
      const vendor = item?.vendor;
      const bookingRef = booking.bookingReference || `#${booking._id}`;
      const pkgDetails = booking.packageDetails || {};
      const pricing = booking.pricingBreakdown || {};

      // 1. Customer Confirmation Email (future-compatible with PDF/receipt metadata)
      sendMail({
        to: booking.email,
        subject: `FlipsAura — Booking & Payment Confirmed (${bookingRef})`,
        html: bookingConfirmationHtml({
          name: booking.name,
          itemTitle: item?.title || "Booking",
          bookingId: booking._id,
          bookingReference: booking.bookingReference || "",
          eventDate: booking.eventDate,
          eventTime: booking.eventTime || "",
          occasionType: booking.occasionType || "",
          address: booking.address || "",
          packageTitle: pkgDetails.title || "",
          packageDeliverables: Array.isArray(pkgDetails.deliverables) ? pkgDetails.deliverables : [],
          pricingBreakdown: pricing,
          amount: booking.amount,
          status: "paid",
          paymentId: booking.payment?.paymentId || "",
          orderId: booking.payment?.orderId || "",
          paidAt: booking.payment?.paidAt || new Date(),
          notes: booking.notes,
          phone: booking.phone,
          vendorName:
            vendor?.vendorProfile?.businessName ||
            vendor?.businessName ||
            vendor?.name ||
            "",
          vendorPhone: vendor?.phone || item?.contactPhone || "",
        }),
      }).catch((error) => console.error("Customer payment mail error:", error.message));

      // 2. Admin Immediate Alert Email
      const adminEmail = (process.env.ADMIN_EMAIL || "flipsaura187@gmail.com").trim().toLowerCase();
      sendMail({
        to: adminEmail,
        subject: `🚨 NEW PAID BOOKING (${bookingRef}): ${booking.name} booked ${item?.title || "Service"} (₹${booking.amount})`,
        html: adminBookingAlertHtml({
          booking,
          item,
          vendor,
        }),
      }).catch((error) => console.error("Admin booking alert mail error:", error.message));

      // 3. Vendor Email Alert (if vendor has a valid non-internal email)
      const vendorEmail = vendor?.email;
      if (vendorEmail && !vendorEmail.endsWith(".local")) {
        sendMail({
          to: vendorEmail,
          subject: `FlipsAura — New Confirmed Booking (${bookingRef}) for ${item?.title || "your listing"}`,
          html: vendorBookingAlertHtml({
            booking,
            item,
            vendor,
          }),
        }).catch((error) => console.error("Vendor booking alert mail error:", error.message));
      }
    })
    .catch((err) => console.error("item lookup error:", err.message));
}

export async function createOrder(req, res) {
  const { bookingId } = req.body || {};
  if (!bookingId || !mongoose.Types.ObjectId.isValid(String(bookingId))) {
    return res.status(400).json({ ok: false, error: "Valid bookingId required" });
  }

  if (!isRazorpayConfigured()) {
    return res.status(503).json({
      ok: false,
      error: "Razorpay payment gateway is not configured",
    });
  }

  await dbConnect();
  const lockId = crypto.randomBytes(12).toString("hex");
  const now = new Date();
  let lockAcquired = false;

  try {
    const lockedBooking = await Booking.findOneAndUpdate(
      {
        _id: bookingId,
        user: req.user.id,
        status: "pending",
        $or: [
          { orderCreationLockUntil: null },
          { orderCreationLockUntil: { $lte: now } },
        ],
      },
      {
        $set: {
          orderCreationLockId: lockId,
          orderCreationLockUntil: new Date(now.getTime() + ORDER_LOCK_TTL_MS),
        },
      },
      { new: true }
    );

    if (!lockedBooking) {
      const existing = await Booking.findById(bookingId).lean();
      if (!existing) return res.status(404).json({ ok: false, error: "Booking not found" });
      if (String(existing.user) !== req.user.id) {
        return res.status(403).json({ ok: false, error: "Forbidden" });
      }
      if (existing.status === "paid" || existing.status === "confirmed") {
        return res.status(409).json({
          ok: false,
          error: "This booking has already been paid and confirmed",
        });
      }
      if (existing.status === "cancelled") {
        return res.status(409).json({ ok: false, error: "Cancelled bookings cannot be paid" });
      }
      return res.status(409).json({
        ok: false,
        error: "A payment order is already being initialized. Please retry shortly.",
      });
    }

    lockAcquired = true;
    const booking = lockedBooking;

    const authSync = await syncAuthoritativeBookingAmount(booking);
    if (!authSync.ok) {
      return res.status(authSync.status || 400).json({ ok: false, error: authSync.error });
    }

    const expectedPaise = computeBookingPaise(booking);
    if (!Number.isFinite(expectedPaise) || expectedPaise <= 0) {
      return res.status(400).json({ ok: false, error: "Payable booking amount must be greater than ₹0" });
    }

    const currency = String(booking.currency || "INR").toUpperCase();
    const canReuseOrder =
      Boolean(booking.payment?.orderId) &&
      !booking.payment?.failedAt &&
      Number(booking.payment?.amountPaise) === expectedPaise &&
      booking.payment?.orderExpiresAt &&
      new Date(booking.payment.orderExpiresAt) > now;

    if (canReuseOrder) {
      return res.json({
        ok: true,
        reusedOrder: true,
        data: {
          orderId: booking.payment.orderId,
          amount: expectedPaise,
          currency,
          keyId: process.env.RAZORPAY_KEY_ID,
          bookingReference: booking.bookingReference || "",
        },
      });
    }

    const orderExpiresAt = new Date(now.getTime() + ORDER_EXPIRY_MS);
    const receipt = booking.bookingReference
      ? String(booking.bookingReference).slice(0, 40)
      : `bk_${String(booking._id).slice(-12)}`;

    const order = await getRazorpay().orders.create({
      amount: expectedPaise,
      currency,
      receipt,
      notes: {
        source: "beplanr_booking",
        bookingId: String(booking._id),
        bookingReference: booking.bookingReference || "",
        bookingType: booking.bookingType || "general",
      },
    });

    const existingHist = Array.isArray(booking.payment?.orderHistory)
      ? booking.payment.orderHistory
      : [];
    const nextHist = Array.from(
      new Set([
        ...existingHist,
        ...(booking.payment?.orderId ? [booking.payment.orderId] : []),
        order.id,
      ])
    );

    booking.set("payment.provider", "razorpay");
    booking.set("payment.orderId", order.id);
    booking.set("payment.orderHistory", nextHist);
    booking.set("payment.currency", currency);
    booking.set("payment.amountPaise", expectedPaise);
    booking.set("payment.orderExpiresAt", orderExpiresAt);
    booking.set("payment.failureReason", "");
    booking.set("payment.failedAt", null);
    booking.set("payment.attemptCount", Number(booking.payment?.attemptCount || 0) + 1);
    await booking.save();

    return res.json({
      ok: true,
      data: {
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
        bookingReference: booking.bookingReference || "",
      },
    });
  } catch (err) {
    console.error("[Payment] createOrder error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to create Razorpay payment order" });
  } finally {
    if (lockAcquired) {
      await Booking.updateOne(
        { _id: bookingId, orderCreationLockId: lockId },
        { $set: { orderCreationLockUntil: null, orderCreationLockId: null } }
      ).catch(() => {});
    }
  }
}

export async function verifyPayment(req, res) {
  const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};

  if (!bookingId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ ok: false, error: "Missing payment fields" });
  }
  if (!mongoose.Types.ObjectId.isValid(String(bookingId))) {
    return res.status(400).json({ ok: false, error: "Invalid booking ID" });
  }
  if (!isRazorpayConfigured()) {
    return res.status(503).json({ ok: false, error: "Razorpay payment gateway is not configured" });
  }

  await dbConnect();
  const booking = await Booking.findById(bookingId);
  if (!booking) return res.status(404).json({ ok: false, error: "Booking not found" });
  if (String(booking.user) !== req.user.id) {
    return res.status(403).json({ ok: false, error: "Forbidden" });
  }
  if (booking.status === "cancelled") {
    return res.status(409).json({ ok: false, error: "Cannot verify payment for a cancelled booking" });
  }

  // Validate order ID and Razorpay HMAC signature strictly BEFORE checking idempotent success
  if (booking.payment?.orderId && booking.payment.orderId !== razorpay_order_id) {
    return res.status(400).json({ ok: false, error: "Payment order ID mismatch" });
  }

  if (
    !verifyRazorpaySignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    })
  ) {
    await Booking.updateOne(
      { _id: booking._id, status: "pending" },
      {
        $set: {
          "payment.failureReason": "Invalid Razorpay payment signature",
          "payment.failedAt": new Date(),
        },
      }
    );
    return res.status(400).json({ ok: false, error: "Invalid signature" });
  }

  const duplicatePayment = await Booking.findOne({
    "payment.paymentId": razorpay_payment_id,
    _id: { $ne: booking._id },
  })
    .select("_id")
    .lean();
  if (duplicatePayment) {
    return res.status(409).json({ ok: false, error: "Duplicate Razorpay payment ID detected" });
  }

  // Idempotency: only after validating ownership, orderId, and HMAC signature
  if (booking.status === "paid" || booking.status === "confirmed") {
    if (booking.payment?.paymentId && booking.payment.paymentId !== razorpay_payment_id) {
      return res.status(409).json({
        ok: false,
        error: "Booking is already verified against a different payment ID",
      });
    }
    const populatedBooking = await populateBookingForClient(booking._id);
    return res.json({ ok: true, idempotent: true, data: { booking: populatedBooking || booking } });
  }

  // Gateway verification: confirm order_id, exact paise amount, currency & captured state directly with Razorpay
  let fetchedPayment;
  try {
    fetchedPayment = await getRazorpay().payments.fetch(razorpay_payment_id);
  } catch (rzpErr) {
    console.error("[Payment] Razorpay payments.fetch failed:", rzpErr.message);
    return res.status(502).json({
      ok: false,
      error: "Unable to confirm payment state with Razorpay right now",
    });
  }

  if (!fetchedPayment || fetchedPayment.order_id !== razorpay_order_id) {
    await Booking.updateOne(
      { _id: booking._id, status: "pending" },
      {
        $set: {
          "payment.failureReason": "Payment order mismatch at Razorpay",
          "payment.failedAt": new Date(),
        },
      }
    );
    return res.status(400).json({ ok: false, error: "Payment order mismatch" });
  }

  const expectedPaise = booking.payment?.amountPaise || computeBookingPaise(booking);
  const expectedCurrency = String(booking.currency || "INR").toUpperCase();
  const fetchedAmount = Number(fetchedPayment.amount);
  const fetchedCurrency = String(fetchedPayment.currency || "").toUpperCase();

  if (fetchedAmount !== Number(expectedPaise) || fetchedCurrency !== expectedCurrency) {
    await Booking.updateOne(
      { _id: booking._id, status: "pending" },
      {
        $set: {
          "payment.failureReason": "Payment amount or currency mismatch",
          "payment.failedAt": new Date(),
          "payment.gatewayDetails": {
            status: String(fetchedPayment.status || ""),
            method: String(fetchedPayment.method || ""),
            captured: Boolean(fetchedPayment.captured),
            fetchedAmountPaise: Number.isFinite(fetchedAmount) ? fetchedAmount : 0,
            fetchedCurrency,
          },
        },
      }
    );
    return res.status(400).json({ ok: false, error: "Payment amount or currency mismatch" });
  }

  const isCaptured = fetchedPayment.status === "captured" || Boolean(fetchedPayment.captured);
  if (!isCaptured) {
    await Booking.updateOne(
      { _id: booking._id, status: "pending" },
      {
        $set: {
          "payment.failureReason": `Gateway payment status is '${fetchedPayment.status || "unknown"}'`,
          "payment.failedAt": new Date(),
        },
      }
    );
    return res.status(402).json({
      ok: false,
      error: "Payment has not been captured by Razorpay",
    });
  }

  // Prevent concurrent duplicate paid bookings for same user/photographer/date/package
  const existingSiblingPaid = await findSiblingPaidBooking(booking);
  if (existingSiblingPaid) {
    return res.status(409).json({
      ok: false,
      duplicateBooking: true,
      error: "A confirmed booking already exists for this photographer package on the selected date.",
      data: {
        existingBookingId: String(existingSiblingPaid._id),
        bookingReference: existingSiblingPaid.bookingReference || "",
      },
    });
  }

  // Atomic single-winner transition from pending -> paid
  let updatedBooking = null;
  try {
    updatedBooking = await Booking.findOneAndUpdate(
      { _id: booking._id, user: req.user.id, status: "pending" },
      {
        $set: {
          status: "paid",
          "payment.provider": "razorpay",
          "payment.orderId": razorpay_order_id,
          "payment.paymentId": razorpay_payment_id,
          "payment.signature": razorpay_signature,
          "payment.paidAt": new Date(),
          "payment.currency": fetchedCurrency,
          "payment.amountPaise": fetchedAmount,
          "payment.verifiedVia": "verify_endpoint",
          "payment.failureReason": "",
          "payment.failedAt": null,
          "payment.gatewayDetails": {
            status: String(fetchedPayment.status || "captured"),
            method: String(fetchedPayment.method || ""),
            captured: true,
            fetchedAmountPaise: fetchedAmount,
            fetchedCurrency,
          },
        },
        $addToSet: { "payment.orderHistory": razorpay_order_id },
      },
      { new: true }
    );
  } catch (updateErr) {
    if (updateErr?.code === 11000) {
      return res.status(409).json({
        ok: false,
        duplicateBooking: true,
        error: "A confirmed booking already exists for this photographer package on the selected date.",
      });
    }
    throw updateErr;
  }

  if (!updatedBooking) {
    const latest = await Booking.findById(booking._id);
    if (
      latest &&
      (latest.status === "paid" || latest.status === "confirmed") &&
      (!latest.payment?.paymentId || latest.payment.paymentId === razorpay_payment_id)
    ) {
      const populatedLatest = await populateBookingForClient(latest._id);
      return res.json({ ok: true, idempotent: true, data: { booking: populatedLatest || latest } });
    }
    return res.status(409).json({ ok: false, error: "Booking payment state changed concurrently" });
  }

  dispatchPaidBookingNotifications(updatedBooking);
  const populatedUpdated = await populateBookingForClient(updatedBooking._id);
  return res.json({ ok: true, data: { booking: populatedUpdated || updatedBooking } });
}

export async function reportPaymentFailure(req, res) {
  try {
    const { bookingId, orderId = "", reason = "Payment cancelled or failed" } = req.body || {};
    if (!bookingId || !mongoose.Types.ObjectId.isValid(String(bookingId))) {
      return res.status(400).json({ ok: false, error: "Valid bookingId required" });
    }

    await dbConnect();
    const booking = await Booking.findById(bookingId);
    if (!booking) return res.status(404).json({ ok: false, error: "Booking not found" });
    if (String(booking.user) !== req.user.id) {
      return res.status(403).json({ ok: false, error: "Forbidden" });
    }
    if (booking.status === "paid" || booking.status === "confirmed") {
      return res.json({ ok: true, alreadyPaid: true, data: { booking } });
    }

    const cleanReason = sanitizePlainText(reason || "Payment cancelled or failed", 240);
    const trimmedOrderId = String(orderId || booking.payment?.orderId || "").trim();
    const shouldExpireOrder =
      Boolean(trimmedOrderId) &&
      (!booking.payment?.orderId || booking.payment.orderId === trimmedOrderId);

    // Keep historical orderId & orderHistory intact so delayed Razorpay webhooks can still locate the booking,
    // while invalidating orderExpiresAt & setting failedAt so createOrder issues a fresh order on retry.
    const updateDoc = {
      $set: {
        "payment.failureReason": cleanReason,
        "payment.failedAt": new Date(),
        ...(shouldExpireOrder ? { "payment.orderExpiresAt": null } : {}),
      },
      ...(trimmedOrderId ? { $addToSet: { "payment.orderHistory": trimmedOrderId } } : {}),
    };

    await Booking.updateOne(
      { _id: booking._id, user: req.user.id, status: "pending" },
      updateDoc
    );

    return res.json({ ok: true, data: { status: "pending", retryAllowed: true } });
  } catch (err) {
    console.error("[Payment] reportPaymentFailure error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to record payment failure" });
  }
}

export async function handleBookingRazorpayWebhook(req, res) {
  try {
    if (!isRazorpayWebhookConfigured()) {
      return res.status(503).json({
        ok: false,
        error: "Razorpay webhook verification is not configured",
      });
    }

    const signature = String(req.headers["x-razorpay-signature"] || "").trim();
    const rawBody = req.body;
    if (!verifyRazorpayWebhookSignature({ rawBody, signature })) {
      return res.status(400).json({ ok: false, error: "Invalid Razorpay webhook signature" });
    }

    let payload;
    try {
      const jsonText = Buffer.isBuffer(rawBody) ? rawBody.toString("utf8") : String(rawBody || "");
      payload = JSON.parse(jsonText);
    } catch {
      return res.status(400).json({ ok: false, error: "Malformed JSON webhook payload" });
    }

    const eventType = payload?.event;
    const eventId = String(req.headers["x-razorpay-event-id"] || "").trim();
    const paymentEntity = payload?.payload?.payment?.entity;
    const orderEntity = payload?.payload?.order?.entity;

    const orderId = String(paymentEntity?.order_id || orderEntity?.id || "").trim();
    const paymentId = String(paymentEntity?.id || "").trim();
    if (!orderId) {
      return res.status(200).json({ ok: true, ignored: true });
    }

    await dbConnect();
    // Locate booking using either active payment.orderId OR preserved payment.orderHistory
    const booking = await Booking.findOne({
      $or: [{ "payment.orderId": orderId }, { "payment.orderHistory": orderId }],
    });
    if (!booking) {
      // Order may belong to Digital Invitations or Events rather than Booking collection.
      return res.status(200).json({ ok: true, ignored: true });
    }

    // Verify note bookingId binding if present so an unrelated order can never confirm another booking
    const noteBookingId = String(
      paymentEntity?.notes?.bookingId || orderEntity?.notes?.bookingId || ""
    ).trim();
    if (noteBookingId && noteBookingId !== String(booking._id)) {
      return res.status(400).json({
        ok: false,
        error: "Webhook order notes do not match target booking",
      });
    }

    if (
      eventId &&
      Array.isArray(booking.payment?.webhookEventIds) &&
      booking.payment.webhookEventIds.includes(eventId)
    ) {
      return res.status(200).json({ ok: true, idempotent: true });
    }

    if (eventType === "payment.failed") {
      if (booking.status === "pending") {
        await Booking.updateOne(
          { _id: booking._id, status: "pending" },
          {
            $set: {
              "payment.failureReason": sanitizePlainText(
                paymentEntity?.error_description || "Payment failed at Razorpay",
                240
              ),
              "payment.failedAt": new Date(),
              "payment.orderExpiresAt": null,
            },
            $addToSet: {
              "payment.orderHistory": orderId,
              ...(eventId ? { "payment.webhookEventIds": eventId } : {}),
            },
          }
        );
      }
      return res.status(200).json({ ok: true, handled: "payment.failed" });
    }

    if (eventType === "payment.captured" || eventType === "order.paid") {
      if (eventType === "payment.captured") {
        const isCaptured = paymentEntity?.status === "captured" || paymentEntity?.captured === true;
        if (!isCaptured) {
          return res.status(400).json({ ok: false, error: "Webhook payment is not captured" });
        }
      }

      const expectedPaise = booking.payment?.amountPaise || computeBookingPaise(booking);
      const expectedCurrency = String(booking.currency || "INR").toUpperCase();
      const paidAmount = Number(paymentEntity?.amount ?? orderEntity?.amount_paid ?? 0);
      const paidCurrency = String(paymentEntity?.currency ?? orderEntity?.currency ?? "").toUpperCase();

      if (paidAmount !== Number(expectedPaise) || paidCurrency !== expectedCurrency) {
        return res.status(400).json({ ok: false, error: "Webhook amount or currency mismatch" });
      }

      if (paymentId) {
        const duplicate = await Booking.findOne({
          "payment.paymentId": paymentId,
          _id: { $ne: booking._id },
        })
          .select("_id")
          .lean();
        if (duplicate) {
          return res.status(409).json({ ok: false, error: "Duplicate Razorpay payment ID" });
        }
      }

      // Already paid check before transition
      if (booking.status === "paid" || booking.status === "confirmed") {
        if (booking.payment?.paymentId && paymentId && booking.payment.paymentId !== paymentId) {
          return res.status(409).json({
            ok: false,
            error: "Booking is already verified against a different payment ID",
          });
        }
        if (eventId) {
          await Booking.updateOne(
            { _id: booking._id },
            { $addToSet: { "payment.webhookEventIds": eventId, "payment.orderHistory": orderId } }
          );
        }
        return res.status(200).json({ ok: true, idempotent: true });
      }

      // Prevent concurrent duplicate paid booking on same slot
      const existingSiblingPaid = await findSiblingPaidBooking(booking);
      if (existingSiblingPaid) {
        return res.status(409).json({
          ok: false,
          duplicateBooking: true,
          error: "A confirmed booking already exists for this photographer package on the selected date.",
        });
      }

      let updated = null;
      try {
        updated = await Booking.findOneAndUpdate(
          { _id: booking._id, status: "pending" },
          {
            $set: {
              status: "paid",
              "payment.provider": "razorpay",
              "payment.orderId": orderId,
              ...(paymentId ? { "payment.paymentId": paymentId } : {}),
              "payment.paidAt": booking.payment?.paidAt || new Date(),
              "payment.currency": paidCurrency,
              "payment.amountPaise": paidAmount,
              "payment.verifiedVia": "webhook",
              "payment.failureReason": "",
              "payment.failedAt": null,
              "payment.gatewayDetails": {
                status: String(paymentEntity?.status || "captured"),
                method: String(paymentEntity?.method || ""),
                captured: true,
                fetchedAmountPaise: paidAmount,
                fetchedCurrency: paidCurrency,
              },
            },
            $addToSet: {
              "payment.orderHistory": orderId,
              ...(eventId ? { "payment.webhookEventIds": eventId } : {}),
            },
          },
          { new: true }
        );
      } catch (updateErr) {
        if (updateErr?.code === 11000) {
          return res.status(409).json({
            ok: false,
            duplicateBooking: true,
            error: "A confirmed booking already exists for this photographer package on the selected date.",
          });
        }
        throw updateErr;
      }

      if (updated) {
        dispatchPaidBookingNotifications(updated);
      } else if (eventId) {
        await Booking.updateOne(
          { _id: booking._id },
          { $addToSet: { "payment.webhookEventIds": eventId } }
        );
      }

      return res.status(200).json({ ok: true, handled: eventType });
    }

    return res.status(200).json({ ok: true, ignored: true });
  } catch (err) {
    console.error("[Payment Webhook] handleBookingRazorpayWebhook error:", err.message);
    return res.status(500).json({ ok: false, error: "Webhook processing failed" });
  }
}
