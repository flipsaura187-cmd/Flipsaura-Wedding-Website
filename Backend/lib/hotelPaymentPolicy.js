import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import { redisAcquireLock, redisReleaseLock } from "./redis.js";

/**
 * Determine whether an item/room/category belongs exclusively to the Hotel category.
 */
export function isHotelItem({ item = null, category = null, categorySlug = "", itemType = "" } = {}) {
  if (String(itemType || "").toLowerCase() === "room") return true;

  const candidates = [
    categorySlug,
    item?.categorySlug,
    item?.categoryName,
    category?.slug,
    category?.name,
    item?.category?.slug,
    item?.category?.name,
    typeof item?.category === "string" ? item.category : "",
    typeof category === "string" ? category : "",
  ];

  for (const raw of candidates) {
    const val = String(raw || "").trim().toLowerCase();
    if (!val) continue;
    if (
      val === "hotel" ||
      val === "hotels" ||
      val === "hotel-stays" ||
      val === "hotel_stays" ||
      val === "hotel stays" ||
      val === "hotels & resorts" ||
      val === "hotels & stays" ||
      (/(^|[^a-z])hotels?([^a-z]|$)/.test(val) && !val.includes("banquet"))
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Determine whether an item/category belongs to the Venue category.
 */
export function isVenueItem({ item = null, category = null, categorySlug = "" } = {}) {
  if (item?.venueType) return true;

  const candidates = [
    categorySlug,
    item?.categorySlug,
    item?.categoryName,
    category?.slug,
    category?.name,
    item?.category?.slug,
    item?.category?.name,
    typeof item?.category === "string" ? item.category : "",
    typeof category === "string" ? category : "",
  ];

  for (const raw of candidates) {
    const val = String(raw || "").trim().toLowerCase();
    if (!val) continue;
    if (
      val === "venue" ||
      val === "venues" ||
      val === "venue/resorts" ||
      val.includes("venue") ||
      val.includes("banquet") ||
      val.includes("marriage garden") ||
      val.includes("lawn")
    ) {
      return true;
    }
  }
  return false;
}

export function isMusicSingerAdvanceItem({ item = null, category = null, categorySlug = "" } = {}) {
  const candidates = [
    categorySlug,
    item?.categorySlug,
    item?.categoryName,
    category?.slug,
    category?.name,
    item?.category?.slug,
    item?.category?.name,
    typeof item?.category === "string" ? item.category : "",
    typeof category === "string" ? category : "",
  ];
  for (const raw of candidates) {
    const val = String(raw || "").trim().toLowerCase();
    if (!val) continue;
    if (
      val.includes("music") ||
      val.includes("singer") ||
      val.includes("orchestra") ||
      val.includes("live-band") ||
      val.includes("live band") ||
      val === "dj" ||
      val.includes("band")
    ) {
      return true;
    }
  }
  return false;
}

export function isPhotographyItem({ item = null, category = null, categorySlug = "" } = {}) {
  const candidates = [
    categorySlug,
    item?.categorySlug,
    item?.categoryName,
    category?.slug,
    category?.name,
    item?.category?.slug,
    item?.category?.name,
    typeof item?.category === "string" ? item.category : "",
    typeof category === "string" ? category : "",
  ];
  for (const raw of candidates) {
    const val = String(raw || "").trim().toLowerCase();
    if (!val) continue;
    if (val.includes("photograph") || val.includes("videograph")) {
      return true;
    }
  }
  return false;
}

export function isMehandiItem({ item = null, category = null, categorySlug = "" } = {}) {
  const candidates = [
    categorySlug,
    item?.categorySlug,
    item?.categoryName,
    category?.slug,
    category?.name,
    item?.category?.slug,
    item?.category?.name,
    typeof item?.category === "string" ? item.category : "",
    typeof category === "string" ? category : "",
  ];
  for (const raw of candidates) {
    const val = String(raw || "").trim().toLowerCase();
    if (!val) continue;
    if (val.includes("mehandi") || val.includes("mehndi")) {
      return true;
    }
  }
  return false;
}

export function isAdvancePaymentEligibleItem(params = {}) {
  return (
    isHotelItem(params) ||
    isVenueItem(params) ||
    isMusicSingerAdvanceItem(params) ||
    isPhotographyItem(params) ||
    isMehandiItem(params)
  );
}

/**
 * Sanitize and normalize a Hotel item's payment configuration.
 */
export function normalizeHotelPaymentConfig(raw = {}) {
  const mode = String(raw?.mode || "").trim().toLowerCase() === "advance" ? "advance" : "full";
  const advanceType =
    String(raw?.advanceType || "").trim().toLowerCase() === "fixed" ? "fixed" : "percentage";

  let parsed = Number(raw?.advanceValue);
  if (!Number.isFinite(parsed) || parsed < 0) {
    parsed = advanceType === "percentage" ? 30 : 0;
  }

  if (advanceType === "percentage") {
    parsed = Math.round(parsed * 100) / 100;
    if (mode === "advance") {
      parsed = Math.min(100, Math.max(1, parsed || 30));
    } else {
      parsed = Math.min(100, Math.max(0, parsed));
    }
  } else {
    parsed = Math.max(0, Math.round(parsed));
  }

  return {
    mode,
    advanceType,
    advanceValue: parsed,
  };
}

/**
 * Compute authoritative payment breakdown (Total, Advance Payable Now, Remaining After Checkout)
 * for Hotel bookings only. Non-hotel items always use 100% full payment.
 */
export function calculateHotelPaymentBreakdown({
  item = null,
  category = null,
  categorySlug = "",
  itemType = "",
  totalAmount = 0,
  discountAmount = 0,
  paymentOption = "default",
} = {}) {
  const grossTotal = Math.max(0, Math.round(Number(totalAmount) || 0));
  const netDiscount = Math.max(0, Math.round(Number(discountAmount) || 0));
  const netTotal = Math.max(0, grossTotal - netDiscount);

  const isHotel = isHotelItem({ item, category, categorySlug, itemType });
  const isVenue = isVenueItem({ item, category, categorySlug });
  const isMusicSinger = isMusicSingerAdvanceItem({ item, category, categorySlug });
  const isPhotography = isPhotographyItem({ item, category, categorySlug });
  const isMehandi = isMehandiItem({ item, category, categorySlug });
  const isEligible = isHotel || isVenue || isMusicSinger || isPhotography || isMehandi;
  if (!isEligible) {
    return {
      isHotel: false,
      isVenue: false,
      isMusicSinger: false,
      isPhotography: false,
      isMehandi: false,
      isAdvanceEligible: false,
      policy: { mode: "full", advanceType: "percentage", advanceValue: 100 },
      requestedOption: "full",
      paymentModeApplied: "full",
      grossTotal,
      discountAmount: netDiscount,
      totalAmount: netTotal,
      advanceAmount: netTotal,
      remainingAmount: 0,
      payableNow: netTotal,
    };
  }

  const policy = normalizeHotelPaymentConfig(item?.hotelPaymentConfig);
  const reqOption = String(paymentOption || "default").trim().toLowerCase();

  // If vendor enforces Full Payment (100% upfront) OR customer opted to pay 100% full upfront
  if (policy.mode !== "advance" || reqOption === "full" || netTotal <= 0) {
    return {
      isHotel,
      isVenue,
      isMusicSinger,
      isPhotography,
      isMehandi,
      isAdvanceEligible: true,
      policy,
      requestedOption: reqOption === "full" && policy.mode === "advance" ? "full" : policy.mode,
      paymentModeApplied: "full",
      grossTotal,
      discountAmount: netDiscount,
      totalAmount: netTotal,
      advanceAmount: netTotal,
      remainingAmount: 0,
      payableNow: netTotal,
    };
  }

  let rawAdvance = 0;
  if (policy.advanceType === "fixed") {
    rawAdvance = Math.round(policy.advanceValue);
  } else {
    rawAdvance = Math.round((netTotal * policy.advanceValue) / 100);
  }

  if (!Number.isFinite(rawAdvance) || rawAdvance <= 0 || rawAdvance >= netTotal) {
    return {
      isHotel,
      isVenue,
      isMusicSinger,
      isPhotography,
      isMehandi,
      isAdvanceEligible: true,
      policy,
      requestedOption: "advance",
      paymentModeApplied: "full",
      grossTotal,
      discountAmount: netDiscount,
      totalAmount: netTotal,
      advanceAmount: netTotal,
      remainingAmount: 0,
      payableNow: netTotal,
    };
  }

  const remainingAmount = Math.max(0, netTotal - rawAdvance);
  return {
    isHotel,
    isVenue,
    isMusicSinger,
    isPhotography,
    isMehandi,
    isAdvanceEligible: true,
    policy,
    requestedOption: "advance",
    paymentModeApplied: "advance",
    grossTotal,
    discountAmount: netDiscount,
    totalAmount: netTotal,
    advanceAmount: rawAdvance,
    remainingAmount,
    payableNow: rawAdvance,
  };
}

/**
 * Atomically record the initial (advance or full) payment onto a Booking if not already recorded.
 */
export function buildInitialTransaction({
  booking,
  paidAmount,
  provider = "razorpay",
  orderId = "",
  paymentId = "",
  signature = "",
  paidAt = new Date(),
  notes = "",
}) {
  const txType = booking.remainingAmount > 0 ? "advance" : "full";
  return {
    type: txType,
    amount: Math.max(0, Math.round(Number(paidAmount) || 0)),
    method: "online",
    provider,
    status: "paid",
    orderId: orderId || "",
    paymentId: paymentId || "",
    signature: signature || "",
    paidAt,
    notes: notes || (txType === "advance" ? "Hotel advance payment verified" : "Full payment verified"),
  };
}

/**
 * Atomically settle remaining hotel booking balance (online via Razorpay or offline Cash/UPI)
 * with Redis locking + duplicate-payment protection.
 */
export async function recordRemainingBookingPayment({
  bookingId,
  amountPaidNow = null,
  method = "online",
  provider = "razorpay",
  orderId = "",
  paymentId = "",
  signature = "",
  collectedBy = null,
  notes = "",
}) {
  if (!mongoose.Types.ObjectId.isValid(String(bookingId || ""))) {
    const err = new Error("Invalid booking ID");
    err.statusCode = 400;
    throw err;
  }

  const lockKey = `lock:booking:remaining:${bookingId}`;
  const acquired = await redisAcquireLock(lockKey, 15);
  if (!acquired) {
    const err = new Error("Remaining payment is currently being processed. Please wait.");
    err.statusCode = 409;
    throw err;
  }

  try {
    const booking = await Booking.findById(bookingId);
    if (!booking) {
      const err = new Error("Booking not found");
      err.statusCode = 404;
      throw err;
    }

    if (
      paymentId &&
      Array.isArray(booking.paymentTransactions) &&
      booking.paymentTransactions.some((t) => t.paymentId && t.paymentId === paymentId)
    ) {
      return { booking, alreadyRecorded: true };
    }

    const total = Math.max(0, Math.round(Number(booking.totalAmount || booking.amount || 0)));
    const alreadyPaid = Math.max(0, Math.round(Number(booking.amountPaid || 0)));
    const currentRemaining = Math.max(
      0,
      Number.isFinite(Number(booking.remainingAmount))
        ? Math.round(Number(booking.remainingAmount))
        : Math.max(0, total - alreadyPaid)
    );

    if (currentRemaining <= 0 || booking.paymentStatus === "paid") {
      return { booking, alreadyRecorded: true };
    }

    if (
      ["cancelled", "rejected", "failed"].includes(booking.status) ||
      booking.paymentStatus === "refunded"
    ) {
      const err = new Error("Remaining balance cannot be collected for a cancelled or refunded booking.");
      err.statusCode = 400;
      throw err;
    }

    const reqAmount =
      amountPaidNow !== null && amountPaidNow !== undefined
        ? Math.round(Number(amountPaidNow))
        : currentRemaining;

    if (!Number.isFinite(reqAmount) || reqAmount <= 0) {
      const err = new Error("Invalid payment amount");
      err.statusCode = 400;
      throw err;
    }

    // Require full remaining settlement (allow <= ₹1 gateway rounding difference)
    if (Math.abs(reqAmount - currentRemaining) > 1) {
      const err = new Error(
        `Amount mismatch. Exact remaining balance due is INR ${currentRemaining}.`
      );
      err.statusCode = 400;
      throw err;
    }

    const settled = currentRemaining;
    const now = new Date();
    const validMethod = ["online", "cash_at_hotel", "upi_at_hotel"].includes(method)
      ? method
      : "online";

    booking.totalAmount = total;
    booking.amountPaid = Math.min(total, alreadyPaid + settled);
    booking.remainingAmount = Math.max(0, total - booking.amountPaid);
    booking.paymentStatus = booking.remainingAmount === 0 ? "paid" : "partially_paid";
    booking.remainingPaymentMethod = validMethod;
    booking.remainingPaymentStatus = booking.remainingAmount === 0 ? "paid" : booking.remainingPaymentStatus;

    if (provider === "razorpay" && paymentId) {
      booking.remainingPaymentOrderId = orderId || booking.remainingPaymentOrderId || "";
    }

    if (!Array.isArray(booking.paymentTransactions)) {
      booking.paymentTransactions = [];
    }

    // Backfill initial advance tx if booking existed prior to transaction array population
    if (booking.paymentTransactions.length === 0 && alreadyPaid > 0) {
      booking.paymentTransactions.push({
        type: "advance",
        amount: alreadyPaid,
        method: "online",
        provider: booking.payment?.provider || "razorpay",
        status: "paid",
        orderId: booking.payment?.orderId || "",
        paymentId: booking.payment?.paymentId || "",
        signature: booking.payment?.signature || "",
        paidAt: booking.payment?.paidAt || booking.createdAt || now,
        notes: "Advance payment",
      });
    }

    const defaultNote =
      validMethod === "cash_at_hotel"
        ? "Remaining balance received via Cash at hotel"
        : validMethod === "upi_at_hotel"
        ? "Remaining balance received via UPI at hotel"
        : "Remaining balance paid online via Razorpay";

    booking.paymentTransactions.push({
      type: "remaining",
      amount: settled,
      method: validMethod,
      provider: validMethod === "online" ? provider : "offline",
      status: "paid",
      orderId: orderId || "",
      paymentId: paymentId || `offline_${booking._id}_${Date.now()}`,
      signature: signature || "",
      paidAt: now,
      collectedBy: collectedBy || undefined,
      notes: notes || defaultNote,
    });

    booking.statusHistory.push({
      status: booking.status,
      label: "Remaining Balance Settled",
      updatedBy: collectedBy || undefined,
      updatedByRole: validMethod === "online" ? "customer" : "vendor",
      note: `${defaultNote} (INR ${settled})`,
      timestamp: now,
    });

    await booking.save();
    return { booking, alreadyRecorded: false };
  } finally {
    await redisReleaseLock(lockKey);
  }
}
