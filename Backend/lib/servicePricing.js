import mongoose from "mongoose";
import Item from "../models/Item.js";
import Room from "../models/Room.js";
import Booking from "../models/Booking.js";
import { assertItemDateAvailable } from "./musicAvailability.js";
import { checkRoomRangeAvailability, computeHotelNights } from "./roomAvailability.js";
import { calculateHotelPaymentBreakdown } from "./hotelPaymentPolicy.js";

const ACTIVE_BOOKING_STATUSES = ["paid", "confirmed", "scheduled", "in_progress"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const PLATFORM_FEE_RATE = 0; // Transparent 0% convenience fee by default; extensible via config
export const GST_RATE = 0; // Inclusive / vendor-quoted tariff unless configured

export const COUPON_CODES = {
  WEDDING5: { type: "percent", value: 5, maxDiscount: 5000, minSubtotal: 10000, label: "5% Wedding Bundle Savings" },
  BEPLANR500: { type: "flat", value: 500, maxDiscount: 500, minSubtotal: 5000, label: "₹500 Off on Wedding Bookings" },
};

export function isValidObjectId(val) {
  return mongoose.Types.ObjectId.isValid(String(val || ""));
}

export function isValidIsoDate(str) {
  if (!str || !DATE_RE.test(str)) return false;
  const d = new Date(`${str}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === str;
}

export function isDateInPast(str) {
  if (!isValidIsoDate(str)) return false;
  const todayStr = new Date().toISOString().slice(0, 10);
  return str < todayStr;
}

export function computeDaysBetween(startDate, endDate) {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) return 1;
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 1;
}

/**
 * Authoritative package & unit price resolver from persisted Item / Room documents.
 * Client-supplied prices are NEVER trusted.
 */
export function resolvePackageFromItem(item, room = null, requestedPackageKey = "") {
  const pkgKey = String(requestedPackageKey || "").trim().toLowerCase();

  if (room) {
    const unitPrice = Number(room.pricePerNight) > 0 ? Number(room.pricePerNight) : 0;
    return {
      itemType: "room",
      packageKey: `room:${String(room._id)}`,
      packageName: room.name || room.roomType || "Hotel Room",
      unitPrice,
      titleSnapshot: `${item.title} — ${room.name || room.roomType || "Room"}`,
      imageSnapshot: (Array.isArray(room.images) && room.images[0]) || (Array.isArray(item.images) && item.images[0]) || "",
    };
  }

  const tierKeys = ["basic", "standard", "premium", "luxury"];
  const pkgBags = [item.photographyPackages, item.mehandiPackages].filter(Boolean);

  if (pkgKey && tierKeys.includes(pkgKey)) {
    for (const bag of pkgBags) {
      const tier = bag?.[pkgKey];
      if (tier && Number(tier.price) > 0) {
        return {
          itemType: "item",
          packageKey: pkgKey,
          packageName: tier.title || `${pkgKey.charAt(0).toUpperCase() + pkgKey.slice(1)} Package`,
          unitPrice: Number(tier.price),
          titleSnapshot: item.title,
          imageSnapshot: (Array.isArray(item.images) && item.images[0]) || "",
        };
      }
    }
  }

  if (pkgKey === "rental" && Number(item.rentalPrice) > 0) {
    return {
      itemType: "item",
      packageKey: "rental",
      packageName: "Full Venue Rental",
      unitPrice: Number(item.rentalPrice),
      titleSnapshot: item.title,
      imageSnapshot: (Array.isArray(item.images) && item.images[0]) || "",
    };
  }

  if ((pkgKey === "veg_plate" || pkgKey === "veg-plate") && Number(item.pricePerPlateVeg) > 0) {
    return {
      itemType: "item",
      packageKey: "veg_plate",
      packageName: "Veg Thali / Plate",
      unitPrice: Number(item.pricePerPlateVeg),
      titleSnapshot: item.title,
      imageSnapshot: (Array.isArray(item.images) && item.images[0]) || "",
    };
  }

  if ((pkgKey === "nonveg_plate" || pkgKey === "nonveg-plate") && Number(item.pricePerPlateNonVeg) > 0) {
    return {
      itemType: "item",
      packageKey: "nonveg_plate",
      packageName: "Non-Veg Thali / Plate",
      unitPrice: Number(item.pricePerPlateNonVeg),
      titleSnapshot: item.title,
      imageSnapshot: (Array.isArray(item.images) && item.images[0]) || "",
    };
  }

  if ((pkgKey === "full_plate" || pkgKey === "full-plate") && Number(item.thaliConfig?.fullPlatePrice) > 0) {
    return {
      itemType: "item",
      packageKey: "full_plate",
      packageName: item.thaliConfig?.fullPlateLabel || "Full Feast Plate / Royal Thali",
      unitPrice: Number(item.thaliConfig.fullPlatePrice),
      titleSnapshot: item.title,
      imageSnapshot: (Array.isArray(item.images) && item.images[0]) || "",
    };
  }

  if (pkgKey === "starters" && Number(item.startersConfig?.price) > 0) {
    return {
      itemType: "item",
      packageKey: "starters",
      packageName: "Starters & Live Appetizers",
      unitPrice: Number(item.startersConfig.price),
      titleSnapshot: item.title,
      imageSnapshot: (Array.isArray(item.images) && item.images[0]) || "",
    };
  }

  // Fallback chain to lowest valid tariff on the item
  let fallbackPrice = Number(item.price) > 0 ? Number(item.price) : 0;
  let fallbackKey = "standard";
  let fallbackName = "Standard Service";

  if (fallbackPrice <= 0 && Number(item.rentalPrice) > 0) {
    fallbackPrice = Number(item.rentalPrice);
    fallbackKey = "rental";
    fallbackName = "Full Venue Rental";
  }

  if (fallbackPrice <= 0) {
    for (const bag of pkgBags) {
      for (const k of tierKeys) {
        const tier = bag?.[k];
        if (tier && Number(tier.price) > 0) {
          fallbackPrice = Number(tier.price);
          fallbackKey = k;
          fallbackName = tier.title || `${k.charAt(0).toUpperCase() + k.slice(1)} Package`;
          break;
        }
      }
      if (fallbackPrice > 0) break;
    }
  }

  if (fallbackPrice <= 0 && Number(item.pricePerPlateVeg) > 0) {
    fallbackPrice = Number(item.pricePerPlateVeg);
    fallbackKey = "veg_plate";
    fallbackName = "Veg Thali / Plate";
  }

  if (fallbackPrice <= 0 && Number(item.pricePerPlateNonVeg) > 0) {
    fallbackPrice = Number(item.pricePerPlateNonVeg);
    fallbackKey = "nonveg_plate";
    fallbackName = "Non-Veg Thali / Plate";
  }

  if (fallbackPrice <= 0 && Number(item.thaliConfig?.fullPlatePrice) > 0) {
    fallbackPrice = Number(item.thaliConfig.fullPlatePrice);
    fallbackKey = "full_plate";
    fallbackName = item.thaliConfig?.fullPlateLabel || "Full Feast Plate";
  }

  if (fallbackPrice <= 0 && Number(item.startersConfig?.price) > 0) {
    fallbackPrice = Number(item.startersConfig.price);
    fallbackKey = "starters";
    fallbackName = "Starters & Live Appetizers";
  }

  return {
    itemType: "item",
    packageKey: pkgKey || fallbackKey,
    packageName: fallbackName,
    unitPrice: fallbackPrice,
    titleSnapshot: item.title,
    imageSnapshot: (Array.isArray(item.images) && item.images[0]) || "",
  };
}

export async function validateAndPriceCartLine({
  itemId,
  roomId = null,
  packageKey = "",
  quantity = 1,
  serviceDate = "",
  endDate = "",
  notes = "",
  paymentOption = "default",
  checkAvailability = true,
}) {
  if (!isValidObjectId(itemId)) {
    return { ok: false, status: 400, error: "Invalid service ID." };
  }

  const item = await Item.findById(itemId)
    .populate("category", "name slug")
    .populate("vendor", "name email phone vendorProfile.businessName vendorProfile.verified vendorProfile.status")
    .lean();

  if (!item || item.active === false) {
    return { ok: false, status: 404, error: "This service is currently unavailable or inactive." };
  }

  let room = null;
  if (roomId) {
    if (!isValidObjectId(roomId)) {
      return { ok: false, status: 400, error: "Invalid room ID." };
    }
    room = await Room.findById(roomId).lean();
    if (!room || (room.hotel && String(room.hotel) !== String(item._id))) {
      return { ok: false, status: 404, error: "Selected room was not found for this property." };
    }
    if (typeof room.availableRooms === "number" && room.availableRooms <= 0) {
      return { ok: false, status: 409, error: `Room "${room.name}" is currently sold out.` };
    }
  }

  const resolved = resolvePackageFromItem(item, room, packageKey);
  if (resolved.unitPrice <= 0) {
    return {
      ok: false,
      status: 400,
      error: `"${item.title}" is a Price-on-Request listing. Please request a custom quote on its detail page.`,
    };
  }

  const safeDate = String(serviceDate || "").trim();
  const safeEndDate = String(endDate || "").trim();
  if (safeDate) {
    if (!isValidIsoDate(safeDate)) {
      return { ok: false, status: 400, error: "Invalid service date format (use YYYY-MM-DD)." };
    }
    if (isDateInPast(safeDate)) {
      return { ok: false, status: 400, error: `Service date ${safeDate} cannot be in the past.` };
    }
  }

  if (safeEndDate) {
    if (!isValidIsoDate(safeEndDate)) {
      return { ok: false, status: 400, error: "Invalid check-out/end date format." };
    }
    if (safeDate && safeEndDate < safeDate) {
      return { ok: false, status: 400, error: "End date must be on or after the service date." };
    }
  }

  let qty = Math.max(1, Math.min(10000, Number(quantity) || 1));
  if (resolved.itemType === "room" && safeDate && safeEndDate) {
    const nights = computeHotelNights(safeDate, safeEndDate);
    if (nights <= 0) {
      return {
        ok: false,
        status: 400,
        error: "Check-out date must be after check-in date (minimum 1 night stay).",
      };
    }
    qty = nights;
  }

  if (checkAvailability && safeDate) {
    if (resolved.itemType === "room" && room) {
      const roomAvail = await checkRoomRangeAvailability({
        roomId: room._id,
        hotelId: item._id,
        checkIn: safeDate,
        checkOut: safeEndDate,
        requireCheckOut: false,
        allowSingleNightFallback: true,
      });
      if (!roomAvail.ok || !roomAvail.available) {
        return {
          ok: false,
          status: roomAvail.status || 409,
          error: roomAvail.error || `"${room.name}" is unavailable for the selected dates.`,
        };
      }
    } else {
      const itemAvail = await assertItemDateAvailable(item, safeDate, {
        requireDate: false,
      });
      if (!itemAvail.ok) {
        return {
          ok: false,
          status: itemAvail.status || 409,
          error: itemAvail.error,
        };
      }
    }
  }

  const vendorNameSnapshot =
    item.vendor?.vendorProfile?.businessName ||
    item.vendor?.name ||
    item.contactPerson ||
    item.title;

  const lineTotal = Math.round(resolved.unitPrice * qty);
  const paymentBreakdown = calculateHotelPaymentBreakdown({
    item,
    category: item.category,
    categorySlug: item.category?.slug,
    itemType: resolved.itemType,
    totalAmount: lineTotal,
    paymentOption,
  });

  return {
    ok: true,
    line: {
      item: item._id,
      room: room ? room._id : null,
      itemType: resolved.itemType,
      vendor: item.vendor?._id || item.vendor || null,
      categorySlug: item.category?.slug || "",
      categoryName: item.category?.name || "",
      packageKey: resolved.packageKey,
      packageName: resolved.packageName,
      quantity: qty,
      serviceDate: safeDate,
      endDate: safeEndDate,
      unitPrice: resolved.unitPrice,
      lineTotal,
      fullLineTotal: lineTotal,
      paymentOption: paymentBreakdown.requestedOption,
      paymentPolicy: paymentBreakdown.policy,
      paymentMode: paymentBreakdown.paymentModeApplied,
      advanceAmount: paymentBreakdown.advanceAmount,
      remainingAmount: paymentBreakdown.remainingAmount,
      isHotel: paymentBreakdown.isHotel,
      isVenue: paymentBreakdown.isVenue,
      isAdvanceEligible: paymentBreakdown.isAdvanceEligible,
      titleSnapshot: resolved.titleSnapshot,
      vendorNameSnapshot,
      imageSnapshot: resolved.imageSnapshot,
      notes: String(notes || "").trim().slice(0, 600),
    },
    item,
    room,
  };
}

export function computeCartTotals(items = [], couponCode = "") {
  const fullSubtotal = Math.round(
    items.reduce(
      (sum, line) =>
        sum + Math.round(Number(line.unitPrice || 0) * Math.max(1, Number(line.quantity || 1))),
      0
    )
  );
  const cleanCode = String(couponCode || "").trim().toUpperCase();
  const coupon = COUPON_CODES[cleanCode] || null;

  let discountAmount = 0;
  let couponApplied = false;
  let couponMessage = "";

  if (cleanCode && coupon) {
    if (fullSubtotal >= coupon.minSubtotal) {
      const rawDiscount = coupon.type === "percent" ? (fullSubtotal * coupon.value) / 100 : coupon.value;
      discountAmount = Math.min(fullSubtotal, Math.round(Math.min(rawDiscount, coupon.maxDiscount)));
      couponApplied = true;
      couponMessage = coupon.label;
    } else {
      couponMessage = `Minimum cart subtotal ₹${coupon.minSubtotal.toLocaleString("en-IN")} required for ${cleanCode}.`;
    }
  } else if (cleanCode) {
    couponMessage = "Invalid coupon code.";
  }

  let remainingDiscountPool = discountAmount;
  let payableSubtotal = 0;
  let remainingTotalAmount = 0;
  const lineBreakdowns = items.map((line, index) => {
    const qty = Math.max(1, Number(line.quantity || 1));
    const grossLineTotal = Math.round(Number(line.unitPrice || 0) * qty);
    let lineDiscount = 0;
    if (discountAmount > 0 && fullSubtotal > 0) {
      if (index === items.length - 1) {
        lineDiscount = Math.min(grossLineTotal, Math.max(0, remainingDiscountPool));
      } else {
        lineDiscount = Math.min(
          grossLineTotal,
          Math.max(0, Math.round((grossLineTotal / fullSubtotal) * discountAmount))
        );
      }
      remainingDiscountPool -= lineDiscount;
    }

    const itemObj =
      line.item && typeof line.item === "object"
        ? line.item
        : {
            hotelPaymentConfig:
              line.hotelPaymentConfig || line.paymentPolicy || line.paymentPolicySnapshot,
          };

    const bd = calculateHotelPaymentBreakdown({
      item: itemObj,
      category: line.category || line.item?.category,
      categorySlug: line.categorySlug || line.item?.category?.slug,
      itemType: line.itemType,
      totalAmount: grossLineTotal,
      discountAmount: lineDiscount,
      paymentOption: line.paymentOption || "default",
    });

    payableSubtotal += bd.advanceAmount;
    remainingTotalAmount += bd.remainingAmount;
    return bd;
  });

  const platformFee = Math.round(payableSubtotal * PLATFORM_FEE_RATE);
  const gstAmount = Math.round(payableSubtotal * GST_RATE);
  const totalAmount = Math.max(0, payableSubtotal + platformFee + gstAmount);

  return {
    subtotal: payableSubtotal,
    fullSubtotal,
    discountAmount,
    platformFee,
    gstAmount,
    totalAmount,
    remainingTotalAmount,
    lineBreakdowns,
    couponCode: couponApplied ? cleanCode : "",
    couponApplied,
    couponMessage,
  };
}
