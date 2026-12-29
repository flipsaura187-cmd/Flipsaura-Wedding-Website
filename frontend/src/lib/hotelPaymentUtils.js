/**
 * Shared client-side helpers for Hotel Advance & Remaining Payment calculations
 * and Booking payment status/transaction display.
 */

export function isHotelCategory(objOrSlug = "") {
  if (!objOrSlug) return false;
  if (typeof objOrSlug === "string") {
    const val = objOrSlug.trim().toLowerCase();
    return (
      val === "hotel" ||
      val === "hotels" ||
      val === "hotel-stays" ||
      val === "hotel_stays" ||
      (/(^|[^a-z])hotels?([^a-z]|$)/.test(val) && !val.includes("banquet"))
    );
  }
  if (String(objOrSlug.itemType || "").toLowerCase() === "room" || Boolean(objOrSlug.room || objOrSlug.roomId)) {
    return true;
  }
  const candidates = [
    objOrSlug.categorySlug,
    objOrSlug.categoryName,
    objOrSlug.category?.slug,
    objOrSlug.category?.name,
    typeof objOrSlug.category === "string" ? objOrSlug.category : "",
    objOrSlug.item?.categorySlug,
    objOrSlug.item?.category?.slug,
    objOrSlug.item?.category?.name,
  ];
  return candidates.some((c) => isHotelCategory(c));
}

export function isVenueCategory(objOrSlug = "") {
  if (!objOrSlug) return false;
  if (typeof objOrSlug === "string") {
    const val = objOrSlug.trim().toLowerCase();
    return (
      val === "venue" ||
      val === "venues" ||
      val === "venue/resorts" ||
      val.includes("venue") ||
      val.includes("banquet") ||
      val.includes("marriage garden") ||
      val.includes("lawn")
    );
  }
  if (objOrSlug.venueType) return true;
  const candidates = [
    objOrSlug.categorySlug,
    objOrSlug.categoryName,
    objOrSlug.category?.slug,
    objOrSlug.category?.name,
    typeof objOrSlug.category === "string" ? objOrSlug.category : "",
    objOrSlug.item?.venueType,
    objOrSlug.item?.categorySlug,
    objOrSlug.item?.category?.slug,
    objOrSlug.item?.category?.name,
  ];
  return candidates.some((c) => isVenueCategory(c));
}

export function isMusicSingerCategory(objOrSlug = "") {
  if (!objOrSlug) return false;
  if (typeof objOrSlug === "string") {
    const val = objOrSlug.trim().toLowerCase();
    return (
      val.includes("music") ||
      val.includes("singer") ||
      val.includes("orchestra") ||
      val.includes("live-band") ||
      val.includes("live band") ||
      val === "dj" ||
      val.includes("band")
    );
  }
  const candidates = [
    objOrSlug.categorySlug,
    objOrSlug.categoryName,
    objOrSlug.category?.slug,
    objOrSlug.category?.name,
    typeof objOrSlug.category === "string" ? objOrSlug.category : "",
    objOrSlug.item?.categorySlug,
    objOrSlug.item?.category?.slug,
    objOrSlug.item?.category?.name,
  ];
  return candidates.some((c) => isMusicSingerCategory(c));
}

export function isPhotographyCategory(objOrSlug = "") {
  if (!objOrSlug) return false;
  if (typeof objOrSlug === "string") {
    const val = objOrSlug.trim().toLowerCase();
    return val.includes("photograph") || val.includes("videograph");
  }
  const candidates = [
    objOrSlug.categorySlug,
    objOrSlug.categoryName,
    objOrSlug.category?.slug,
    objOrSlug.category?.name,
    typeof objOrSlug.category === "string" ? objOrSlug.category : "",
    objOrSlug.item?.categorySlug,
    objOrSlug.item?.category?.slug,
    objOrSlug.item?.category?.name,
  ];
  return candidates.some((c) => isPhotographyCategory(c));
}

export function isMehandiCategory(objOrSlug = "") {
  if (!objOrSlug) return false;
  if (typeof objOrSlug === "string") {
    const val = objOrSlug.trim().toLowerCase();
    return val.includes("mehandi") || val.includes("mehndi");
  }
  const candidates = [
    objOrSlug.categorySlug,
    objOrSlug.categoryName,
    objOrSlug.category?.slug,
    objOrSlug.category?.name,
    typeof objOrSlug.category === "string" ? objOrSlug.category : "",
    objOrSlug.item?.categorySlug,
    objOrSlug.item?.category?.slug,
    objOrSlug.item?.category?.name,
  ];
  return candidates.some((c) => isMehandiCategory(c));
}

export function isAdvancePaymentCategory(objOrSlug = "") {
  return (
    isHotelCategory(objOrSlug) ||
    isVenueCategory(objOrSlug) ||
    isMusicSingerCategory(objOrSlug) ||
    isPhotographyCategory(objOrSlug) ||
    isMehandiCategory(objOrSlug)
  );
}

export function getPaymentPlaceLabel(obj = {}) {
  if (isVenueCategory(obj)) return "Venue";
  if (isHotelCategory(obj)) return "Hotel";
  return "Vendor";
}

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
    parsed = mode === "advance" ? Math.min(100, Math.max(1, parsed || 30)) : Math.min(100, Math.max(0, parsed));
  } else {
    parsed = Math.max(0, Math.round(parsed));
  }
  return { mode, advanceType, advanceValue: parsed };
}

export function computeHotelPaymentBreakdown({
  hotelPaymentConfig = null,
  totalAmount = 0,
  paymentOption = "default",
} = {}) {
  const netTotal = Math.max(0, Math.round(Number(totalAmount) || 0));
  const policy = normalizeHotelPaymentConfig(hotelPaymentConfig || {});
  const reqOption = String(paymentOption || "default").trim().toLowerCase();

  if (policy.mode !== "advance" || reqOption === "full" || netTotal <= 0) {
    return {
      policy,
      paymentModeApplied: "full",
      totalAmount: netTotal,
      advanceAmount: netTotal,
      remainingAmount: 0,
      payableNow: netTotal,
    };
  }

  let rawAdvance =
    policy.advanceType === "fixed"
      ? Math.round(policy.advanceValue)
      : Math.round((netTotal * policy.advanceValue) / 100);

  if (!Number.isFinite(rawAdvance) || rawAdvance <= 0 || rawAdvance >= netTotal) {
    return {
      policy,
      paymentModeApplied: "full",
      totalAmount: netTotal,
      advanceAmount: netTotal,
      remainingAmount: 0,
      payableNow: netTotal,
    };
  }

  return {
    policy,
    paymentModeApplied: "advance",
    totalAmount: netTotal,
    advanceAmount: rawAdvance,
    remainingAmount: Math.max(0, netTotal - rawAdvance),
    payableNow: rawAdvance,
  };
}

export function formatPolicyLabel(config) {
  const norm = normalizeHotelPaymentConfig(config);
  if (norm.mode !== "advance") return "100% Full Payment";
  if (norm.advanceType === "fixed") {
    return `₹${Number(norm.advanceValue || 0).toLocaleString("en-IN")} Advance + Pay Balance at Checkout`;
  }
  return `${norm.advanceValue}% Advance + ${100 - norm.advanceValue}% at Checkout`;
}

export function getBookingPaymentSummary(booking = {}) {
  const totalAmount = Math.max(0, Math.round(Number(booking.totalAmount || booking.amount || 0)));
  const status = String(booking.status || "").toLowerCase();
  const paymentStatus = String(booking.paymentStatus || "").toLowerCase();
  const isCancelled = ["cancelled", "rejected", "failed"].includes(status);

  const hasExplicitPaid =
    booking.amountPaid !== undefined &&
    booking.amountPaid !== null &&
    (paymentStatus === "partially_paid" || paymentStatus === "paid");

  const amountPaid = hasExplicitPaid
    ? Math.max(0, Math.round(Number(booking.amountPaid || 0)))
    : paymentStatus === "paid" || status === "paid"
    ? totalAmount
    : 0;

  const remainingAmount = isCancelled
    ? 0
    : booking.remainingAmount !== undefined && booking.remainingAmount !== null
    ? Math.max(0, Math.round(Number(booking.remainingAmount || 0)))
    : Math.max(0, totalAmount - amountPaid);

  const remainingStatus = String(booking.remainingPaymentStatus || "").toLowerCase();
  const remainingMethod = String(booking.remainingPaymentMethod || "none").toLowerCase();

  let badgeKey = "unpaid";
  let badgeLabel = "Unpaid";
  if (paymentStatus === "refunded") {
    badgeKey = "refunded";
    badgeLabel = "Refunded";
  } else if (isCancelled && amountPaid > 0) {
    badgeKey = "cancelled_advance";
    badgeLabel = "Cancelled (Advance Eligible for Refund)";
  } else if (paymentStatus === "paid" && remainingAmount <= 0) {
    badgeKey = "paid";
    badgeLabel = "Paid";
  } else if (paymentStatus === "partially_paid" || (amountPaid > 0 && remainingAmount > 0)) {
    if (status === "completed" || remainingStatus === "pending") {
      badgeKey = "remaining_pending";
      badgeLabel = "Remaining Payment Pending";
    } else {
      badgeKey = "partially_paid";
      badgeLabel = "Partially Paid";
    }
  } else if (paymentStatus === "failed") {
    badgeKey = "failed";
    badgeLabel = "Payment Failed";
  }

  const isRemainingDueNow =
    !isCancelled &&
    remainingAmount > 0 &&
    (status === "completed" || remainingStatus === "pending");

  return {
    totalAmount,
    amountPaid,
    remainingAmount,
    remainingStatus,
    remainingMethod,
    isRemainingDueNow,
    hasRemainingBalance: !isCancelled && remainingAmount > 0,
    paymentModeApplied: booking.paymentModeApplied || (remainingAmount > 0 ? "advance" : "full"),
    badgeKey,
    badgeLabel,
    transactions: Array.isArray(booking.paymentTransactions) ? booking.paymentTransactions : [],
  };
}
