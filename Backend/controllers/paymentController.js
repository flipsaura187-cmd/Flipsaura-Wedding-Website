import { dbConnect } from "../lib/db.js";
import Booking from "../models/Booking.js";
import Item from "../models/Item.js";
import { getRazorpay, verifyRazorpaySignature } from "../lib/razorpay.js";
import { sendMail, bookingConfirmationHtml, adminBookingAlertHtml, vendorBookingAlertHtml } from "../lib/mailer.js";
import {
  sendBookingWhatsAppNotifications,
  sendPaymentWhatsAppNotifications,
} from "../lib/whatsapp.js";
import { invalidateCustomerDashboardCache } from "../lib/redis.js";
import {
  assertItemDateAvailable,
  isMusicSingerItem,
  syncItemBookedDates,
  withItemDateLock,
} from "../lib/musicAvailability.js";
import {
  checkRoomRangeAvailability,
  withRoomBookingLock,
} from "../lib/roomAvailability.js";
import {
  buildInitialTransaction,
  calculateHotelPaymentBreakdown,
  recordRemainingBookingPayment,
} from "../lib/hotelPaymentPolicy.js";

export async function createOrder(req, res) {
  const { bookingId } = req.body;
  if (!bookingId) return res.status(400).json({ ok: false, error: "bookingId required" });

  await dbConnect();
  const booking = await Booking.findById(bookingId);
  if (!booking) return res.status(404).json({ ok: false, error: "Booking not found" });
  if (String(booking.user) !== req.user.id) {
    return res.status(403).json({ ok: false, error: "Forbidden" });
  }
  if (booking.paymentStatus === "paid" || booking.paymentStatus === "partially_paid") {
    return res.status(400).json({ ok: false, error: "Initial payment has already been completed for this booking." });
  }

  const bookingItem = await Item.findById(booking.item).populate("category", "name slug").lean();
  if (booking.room) {
    const roomCheck = await checkRoomRangeAvailability({
      roomId: booking.room,
      hotelId: booking.item,
      checkIn: booking.eventDate,
      checkOut: booking.endDate,
      excludeBookingId: booking._id,
      userId: req.user.id,
      requireCheckOut: true,
    });
    if (!roomCheck.ok || !roomCheck.available) {
      return res.status(roomCheck.status || 409).json({
        ok: false,
        error: roomCheck.error || "Selected hotel room is no longer available for these dates.",
      });
    }
    const existingTotal = Math.round(Number(booking.totalAmount || booking.amount || 0));
    if (existingTotal !== Math.round(Number(roomCheck.totalPrice || 0))) {
      const bd = calculateHotelPaymentBreakdown({
        item: bookingItem,
        category: bookingItem?.category,
        categorySlug: bookingItem?.category?.slug || booking.categorySlug,
        itemType: "room",
        totalAmount: roomCheck.totalPrice,
        paymentOption: booking.paymentModeApplied === "full" ? "full" : "advance",
      });
      booking.unitPrice = roomCheck.perNightPrice;
      booking.quantity = roomCheck.nights;
      booking.amount = bd.totalAmount;
      booking.totalAmount = bd.totalAmount;
      booking.advanceAmount = bd.advanceAmount;
      booking.remainingAmount = bd.remainingAmount;
      booking.paymentModeApplied = bd.paymentModeApplied;
      booking.hotelPaymentPolicySnapshot = bd.policy;
      booking.remainingPaymentStatus = bd.remainingAmount > 0 ? "not_due" : "none";
    }
  } else {
    const avail = await assertItemDateAvailable(bookingItem || booking.item, booking.eventDate, {
      excludeBookingId: booking._id,
      requireDate: isMusicSingerItem(bookingItem),
    });
    if (!avail.ok) {
      return res.status(avail.status || 409).json({ ok: false, error: avail.error });
    }
  }

  const chargeAmount =
    booking.paymentModeApplied === "advance" && Number(booking.advanceAmount || 0) > 0
      ? Math.round(Number(booking.advanceAmount))
      : Math.round(Number(booking.totalAmount || booking.amount || 0));

  const order = await getRazorpay().orders.create({
    amount: Math.round(chargeAmount * 100),
    currency: booking.currency || "INR",
    receipt: `bk_${booking._id}`,
    notes: {
      bookingId: String(booking._id),
      paymentMode: booking.paymentModeApplied || "full",
    },
  });

  booking.payment = {
    ...(booking.payment || {}),
    provider: "razorpay",
    orderId: order.id,
  };
  await booking.save();

  res.json({
    ok: true,
    data: {
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
    },
  });
}

export async function verifyPayment(req, res) {
  const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

  if (!bookingId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ ok: false, error: "Missing payment fields" });
  }

  if (!verifyRazorpaySignature({
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
  })) {
    return res.status(400).json({ ok: false, error: "Invalid signature" });
  }

  await dbConnect();
  const existingBooking = await Booking.findById(bookingId);
  if (!existingBooking) return res.status(404).json({ ok: false, error: "Booking not found" });
  if (String(existingBooking.user) !== req.user.id) {
    return res.status(403).json({ ok: false, error: "Forbidden" });
  }

  const itemForLock = await Item.findById(existingBooking.item).populate("category", "name slug").lean();
  const isMusicListing = isMusicSingerItem(itemForLock);

  const runLockedVerify = async () => {
    const booking = await Booking.findById(bookingId);
    if (!booking) return { status: 404, body: { ok: false, error: "Booking not found" } };

    // Idempotency: if booking is already paid, do not re-send duplicate emails or notifications
    if (booking.status === "paid" || booking.paymentStatus === "paid" || booking.paymentStatus === "partially_paid") {
      console.log(`[Payment] Booking ${booking._id} already verified as paid. Skipping duplicate processing.`);
      return { status: 200, body: { ok: true, data: { booking } }, alreadyPaid: true };
    }

    if (booking.room) {
      const roomCheck = await checkRoomRangeAvailability({
        roomId: booking.room,
        hotelId: booking.item,
        checkIn: booking.eventDate,
        checkOut: booking.endDate,
        excludeBookingId: booking._id,
        userId: booking.user,
        requireCheckOut: true,
      });
      if (!roomCheck.ok || !roomCheck.available) {
        booking.status = "failed";
        booking.paymentStatus = "failed";
        booking.payment = {
          ...(booking.payment || {}),
          orderId: razorpay_order_id,
          paymentId: razorpay_payment_id,
          failureReason: roomCheck.error,
        };
        await booking.save();
        return { status: roomCheck.status || 409, body: { ok: false, error: roomCheck.error } };
      }
      if (
        Math.round(Number(booking.totalAmount || booking.amount || 0)) !==
        Math.round(Number(roomCheck.totalPrice || 0))
      ) {
        booking.status = "failed";
        booking.paymentStatus = "failed";
        booking.payment = {
          ...(booking.payment || {}),
          orderId: razorpay_order_id,
          paymentId: razorpay_payment_id,
          failureReason: "Room price mismatch detected during payment verification.",
        };
        await booking.save();
        return {
          status: 409,
          body: { ok: false, error: "Room tariff changed before confirmation. Please retry booking with current price." },
        };
      }
    } else if (itemForLock) {
      const avail = await assertItemDateAvailable(itemForLock, booking.eventDate, {
        excludeBookingId: booking._id,
        requireDate: isMusicListing,
      });
      if (!avail.ok) {
        booking.status = "failed";
        booking.paymentStatus = "failed";
        booking.payment = {
          ...(booking.payment || {}),
          orderId: razorpay_order_id,
          paymentId: razorpay_payment_id,
          failureReason: avail.error,
        };
        await booking.save();
        return { status: avail.status || 409, body: { ok: false, error: avail.error } };
      }
    }

    const now = new Date();
    const totalVal = Math.max(0, Math.round(Number(booking.totalAmount || booking.amount || 0)));
    const remainingDue = Math.max(0, Math.round(Number(booking.remainingAmount || 0)));
    const paidNow =
      booking.paymentModeApplied === "advance" && Number(booking.advanceAmount || 0) > 0
        ? Math.round(Number(booking.advanceAmount))
        : totalVal;
    const isPartial = remainingDue > 0;

    booking.status = "paid";
    booking.totalAmount = totalVal;
    booking.amountPaid = paidNow;
    booking.paymentStatus = isPartial ? "partially_paid" : "paid";
    booking.remainingPaymentStatus = isPartial ? "not_due" : "none";
    booking.payment = {
      provider: "razorpay",
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
      paidAt: now,
    };
    booking.paymentTransactions = [
      buildInitialTransaction({
        booking: { remainingAmount: remainingDue },
        paidAmount: paidNow,
        provider: "razorpay",
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        signature: razorpay_signature,
        paidAt: now,
      }),
    ];
    booking.statusHistory = booking.statusHistory || [];
    booking.statusHistory.push({
      status: "paid",
      label: isPartial ? "Advance Payment Verified" : "Payment Verified",
      note: isPartial
        ? `Advance of INR ${paidNow} verified (${razorpay_payment_id}). Remaining INR ${remainingDue} due after checkout.`
        : `Razorpay payment ${razorpay_payment_id} verified`,
      updatedBy: req.user.id,
      updatedByRole: "system",
      timestamp: now,
    });
    await booking.save();
    await syncItemBookedDates(booking.item);
    await invalidateCustomerDashboardCache(booking.user);
    return { status: 200, booking, alreadyPaid: false };
  };

  const lockResult = existingBooking.room
    ? await withRoomBookingLock(existingBooking.room, runLockedVerify)
    : await withItemDateLock(existingBooking.item, existingBooking.eventDate || null, runLockedVerify);

  if (lockResult.alreadyPaid || lockResult.status !== 200) {
    return res.status(lockResult.status).json(lockResult.body);
  }
  const booking = lockResult.booking;

  // Send WhatsApp payment confirmation asynchronously to Customer & Admin
  sendPaymentWhatsAppNotifications(booking._id).catch((error) =>
    console.error("[WhatsApp] Payment WhatsApp notification error:", error.message)
  );

  // Send ONE authoritative confirmation email to the Customer & alert to Admin
  Item.findById(booking.item)
    .populate("vendor")
    .lean()
    .then((item) => {
      const vendor = item?.vendor;

      // 1. Customer Confirmation Email
      sendMail({
        to: booking.email,
        subject: `FlipsAura — Booking & Payment Confirmed (#${booking._id})`,
        html: bookingConfirmationHtml({
          name: booking.name,
          itemTitle: item?.title || "Booking",
          bookingId: booking._id,
          eventDate: booking.eventDate,
          amount: booking.amount,
          status: "paid",
          paymentId: razorpay_payment_id,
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
        subject: `🚨 NEW PAID BOOKING (#${booking._id}): ${booking.name} booked ${item?.title || "Service"} (₹${booking.amount})`,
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
          subject: `FlipsAura — New Confirmed Booking (#${booking._id}) for ${item?.title || "your listing"}`,
          html: vendorBookingAlertHtml({
            booking,
            item,
            vendor,
          }),
        }).catch((error) => console.error("Vendor booking alert mail error:", error.message));
      }
    })
    .catch((err) => console.error("item lookup error:", err.message));

  res.json({ ok: true, data: { booking } });
}

export async function failPayment(req, res) {
  const { bookingId, razorpay_order_id, reason } = req.body || {};
  if (!bookingId && !razorpay_order_id) {
    return res.status(400).json({ ok: false, error: "bookingId or razorpay_order_id required" });
  }

  await dbConnect();
  const query = bookingId
    ? { _id: bookingId, user: req.user.id }
    : { "payment.orderId": razorpay_order_id, user: req.user.id };

  const booking = await Booking.findOne(query);
  if (!booking) {
    return res.status(404).json({ ok: false, error: "Booking not found" });
  }

  if (booking.status === "paid" || booking.paymentStatus === "paid") {
    return res.json({ ok: true, data: { booking } });
  }

  const failureReason = String(reason || "Payment failed or cancelled by customer")
    .trim()
    .slice(0, 400);

  booking.status = "failed";
  booking.paymentStatus = "failed";
  booking.payment = {
    ...(booking.payment || {}),
    orderId: razorpay_order_id || booking.payment?.orderId || "",
    failureReason,
  };
  booking.statusHistory = booking.statusHistory || [];
  booking.statusHistory.push({
    status: "failed",
    label: "Payment Failed",
    note: failureReason,
    updatedBy: req.user.id,
    updatedByRole: req.user.role || "customer",
    timestamp: new Date(),
  });
  await booking.save();

  if (booking.item) {
    await syncItemBookedDates(booking.item);
  }
  await invalidateCustomerDashboardCache(booking.user);

  return res.json({ ok: true, data: { booking } });
}

/**
 * Customer creates a Razorpay order for the remaining balance of a partially paid Hotel booking.
 */
export async function createRemainingOrder(req, res) {
  try {
    await dbConnect();
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ ok: false, error: "Booking not found." });
    }
    if (String(booking.user) !== String(req.user.id)) {
      return res.status(403).json({ ok: false, error: "Forbidden" });
    }
    if (["cancelled", "rejected", "failed"].includes(booking.status) || booking.paymentStatus === "refunded") {
      return res.status(400).json({ ok: false, error: "Cancelled or refunded bookings cannot accept payments." });
    }

    const total = Math.max(0, Math.round(Number(booking.totalAmount || booking.amount || 0)));
    const paid = Math.max(0, Math.round(Number(booking.amountPaid || 0)));
    const remaining = Math.max(
      0,
      Number.isFinite(Number(booking.remainingAmount))
        ? Math.round(Number(booking.remainingAmount))
        : Math.max(0, total - paid)
    );

    if (remaining <= 0 || booking.paymentStatus === "paid") {
      return res.status(400).json({ ok: false, error: "Remaining balance is already settled." });
    }

    const order = await getRazorpay().orders.create({
      amount: Math.round(remaining * 100),
      currency: booking.currency || "INR",
      receipt: `rem_${String(booking._id).slice(-14)}_${Date.now().toString().slice(-6)}`,
      notes: {
        bookingId: String(booking._id),
        type: "remaining_hotel_balance",
      },
    });

    booking.remainingPaymentOrderId = order.id;
    booking.remainingPaymentMethod = "online";
    await booking.save();

    return res.json({
      ok: true,
      data: {
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        remainingAmount: remaining,
        keyId: process.env.RAZORPAY_KEY_ID,
      },
    });
  } catch (err) {
    console.error("createRemainingOrder error:", err);
    return res.status(500).json({ ok: false, error: err.message || "Failed to initialize remaining payment." });
  }
}

/**
 * Customer verifies a Razorpay online remaining balance payment for a Hotel booking.
 */
export async function verifyRemainingPayment(req, res) {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ ok: false, error: "Missing Razorpay payment fields." });
    }

    if (
      !verifyRazorpaySignature({
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        signature: razorpay_signature,
      })
    ) {
      return res.status(400).json({ ok: false, error: "Invalid Razorpay signature." });
    }

    await dbConnect();
    const existing = await Booking.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ ok: false, error: "Booking not found." });
    }
    const isAdmin = String(req.user.role || "").toLowerCase() === "admin";
    if (!isAdmin && String(existing.user) !== String(req.user.id)) {
      return res.status(403).json({ ok: false, error: "Forbidden" });
    }
    if (existing.remainingPaymentOrderId && existing.remainingPaymentOrderId !== razorpay_order_id) {
      return res.status(400).json({ ok: false, error: "Razorpay order ID mismatch for remaining payment." });
    }

    const { booking, alreadyRecorded } = await recordRemainingBookingPayment({
      bookingId: existing._id,
      amountPaidNow: existing.remainingAmount,
      method: "online",
      provider: "razorpay",
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
      collectedBy: req.user.id,
    });

    await invalidateCustomerDashboardCache(booking.user);
    return res.json({ ok: true, alreadyRecorded, data: { booking } });
  } catch (err) {
    console.error("verifyRemainingPayment error:", err);
    return res.status(err.statusCode || 500).json({
      ok: false,
      error: err.message || "Remaining payment verification failed.",
    });
  }
}
