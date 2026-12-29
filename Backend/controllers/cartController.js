import { z } from "zod";
import { dbConnect } from "../lib/db.js";
import Cart from "../models/Cart.js";
import Booking from "../models/Booking.js";
import {
  ACTIVE_MUSIC_BOOKING_STATUSES,
  isMusicSingerItem,
  normalizeUniqueDates,
} from "../lib/musicAvailability.js";
import {
  cacheGetJSON,
  cacheSetJSON,
  invalidateCustomerCartCache,
} from "../lib/redis.js";
import {
  computeCartTotals,
  isValidObjectId,
  validateAndPriceCartLine,
} from "../lib/servicePricing.js";
import { calculateHotelPaymentBreakdown } from "../lib/hotelPaymentPolicy.js";

const CART_CACHE_TTL = 60;

const AddCartItemSchema = z
  .object({
    itemId: z.string().min(1),
    roomId: z.string().optional().nullable(),
    packageKey: z.string().max(80).optional(),
    quantity: z.coerce.number().int().min(1).max(10000).optional(),
    serviceDate: z.string().max(20).optional(),
    endDate: z.string().max(20).optional(),
    notes: z.string().max(600).optional(),
    paymentOption: z.enum(["default", "advance", "full"]).optional(),
  })
  .strict();

const UpdateCartItemSchema = z
  .object({
    packageKey: z.string().max(80).optional(),
    quantity: z.coerce.number().int().min(1).max(10000).optional(),
    serviceDate: z.string().max(20).optional(),
    endDate: z.string().max(20).optional(),
    notes: z.string().max(600).optional(),
    paymentOption: z.enum(["default", "advance", "full"]).optional(),
  })
  .strict();

const ApplyCouponSchema = z
  .object({
    couponCode: z.string().max(40).optional(),
  })
  .strict();

async function hydrateCartResponse(cartDoc) {
  if (!cartDoc) {
    return {
      _id: null,
      items: [],
      itemCount: 0,
      subtotal: 0,
      discountAmount: 0,
      platformFee: 0,
      gstAmount: 0,
      totalAmount: 0,
      couponCode: "",
      couponMessage: "",
      currency: "INR",
    };
  }

  const populated = await Cart.findById(cartDoc._id)
    .populate({
      path: "items.item",
      select: "title slug price rentalPrice pricePerPlateVeg pricePerPlateNonVeg images city state active category vendor photographyPackages mehandiPackages unavailableDates bookedDates hotelPaymentConfig",
      populate: [
        { path: "category", select: "name slug" },
        { path: "vendor", select: "name vendorProfile.businessName vendorProfile.verified" },
      ],
    })
    .populate({
      path: "items.room",
      select: "name roomType pricePerNight availableRooms maxGuests images",
    })
    .lean();

  const rawEntries = populated?.items || [];
  const musicDatesToCheck = rawEntries
    .filter((entry) => entry.item && entry.serviceDate && isMusicSingerItem(entry.item))
    .map((entry) => ({ item: entry.item._id, eventDate: entry.serviceDate }));

  const musicConflictSet = new Set();
  if (musicDatesToCheck.length > 0) {
    const conflicts = await Booking.find({
      $or: musicDatesToCheck,
      status: { $in: ACTIVE_MUSIC_BOOKING_STATUSES },
    })
      .select("item eventDate")
      .lean();
    for (const c of conflicts) {
      musicConflictSet.add(`${String(c.item)}|${String(c.eventDate)}`);
    }
  }

  const items = rawEntries.map((entry) => {
    const liveItem = entry.item;
    const liveRoom = entry.room;
    const isItemActive = Boolean(liveItem && liveItem.active !== false);
    const isRoomOk = !entry.room || Boolean(liveRoom && (liveRoom.availableRooms ?? 1) > 0);
    const isMusic = isMusicSingerItem(liveItem);
    const cleanDate = String(entry.serviceDate || "").trim();
    const isMusicBusy =
      isMusic &&
      cleanDate &&
      normalizeUniqueDates(liveItem?.unavailableDates).includes(cleanDate);
    const isMusicBooked =
      isMusic &&
      cleanDate &&
      musicConflictSet.has(`${String(liveItem._id)}|${cleanDate}`);
    const available = isItemActive && isRoomOk && !isMusicBusy && !isMusicBooked;

    const unitPrice = Number(entry.unitPrice || 0);
    const quantity = Math.max(1, Number(entry.quantity || 1));
    const lineTotal = Math.round(unitPrice * quantity);
    const paymentBreakdown = calculateHotelPaymentBreakdown({
      item: liveItem,
      category: liveItem?.category,
      categorySlug: liveItem?.category?.slug || entry.categorySlug,
      itemType: entry.itemType || "item",
      totalAmount: lineTotal,
      paymentOption: entry.paymentOption || "default",
    });

    return {
      _id: String(entry._id),
      itemId: liveItem ? String(liveItem._id) : String(entry.item || ""),
      roomId: liveRoom ? String(liveRoom._id) : entry.room ? String(entry.room) : null,
      itemType: entry.itemType || "item",
      vendorId: entry.vendor ? String(entry.vendor) : liveItem?.vendor?._id ? String(liveItem.vendor._id) : null,
      title: liveItem?.title
        ? liveRoom?.name
          ? `${liveItem.title} — ${liveRoom.name}`
          : liveItem.title
        : entry.titleSnapshot || "Wedding Service",
      categorySlug: liveItem?.category?.slug || entry.categorySlug || "",
      categoryName: liveItem?.category?.name || "",
      vendorName:
        liveItem?.vendor?.vendorProfile?.businessName ||
        liveItem?.vendor?.name ||
        entry.vendorNameSnapshot ||
        "Verified Vendor",
      image:
        liveRoom?.images?.[0] ||
        liveItem?.images?.[0] ||
        entry.imageSnapshot ||
        "",
      city: liveItem?.city || "",
      state: liveItem?.state || "",
      packageKey: entry.packageKey || "standard",
      packageName: entry.packageName || "Standard Package",
      quantity,
      serviceDate: entry.serviceDate || "",
      endDate: entry.endDate || "",
      unitPrice,
      lineTotal,
      isHotel: paymentBreakdown.isHotel,
      isVenue: paymentBreakdown.isVenue,
      isAdvanceEligible: paymentBreakdown.isAdvanceEligible,
      hotelPaymentConfig: paymentBreakdown.policy,
      paymentOption: entry.paymentOption || "default",
      paymentMode: paymentBreakdown.paymentModeApplied,
      advanceAmount: paymentBreakdown.advanceAmount,
      remainingAmount: paymentBreakdown.remainingAmount,
      notes: entry.notes || "",
      available,
      unavailableReason: !isItemActive
        ? "Service is no longer active"
        : !isRoomOk
        ? "Selected room is sold out"
        : isMusicBusy
        ? `Artist marked Busy on ${cleanDate} — please pick another date`
        : isMusicBooked
        ? `Already booked on ${cleanDate} — please pick another date`
        : "",
      addedAt: entry.addedAt,
    };
  });

  const totals = computeCartTotals(
    items.filter((i) => i.available),
    populated?.couponCode || ""
  );

  return {
    _id: String(populated._id),
    items,
    itemCount: items.length,
    totalQuantity: items.reduce((sum, i) => sum + i.quantity, 0),
    subtotal: totals.subtotal,
    fullSubtotal: totals.fullSubtotal,
    discountAmount: totals.discountAmount,
    platformFee: totals.platformFee,
    gstAmount: totals.gstAmount,
    totalAmount: totals.totalAmount,
    remainingTotalAmount: totals.remainingTotalAmount,
    couponCode: totals.couponCode,
    couponMessage: totals.couponMessage,
    currency: populated?.currency || "INR",
  };
}

export async function getCart(req, res) {
  try {
    await dbConnect();
    const userId = String(req.user.id);
    const cacheKey = `customer:cart:${userId}`;
    const cached = await cacheGetJSON(cacheKey);
    if (cached) {
      return res.json({ ok: true, data: { cart: cached } });
    }

    let cart = await Cart.findOne({ user: userId });
    if (!cart) {
      cart = await Cart.create({ user: userId, items: [] });
    }

    const hydrated = await hydrateCartResponse(cart);
    await cacheSetJSON(cacheKey, hydrated, CART_CACHE_TTL);
    return res.json({ ok: true, data: { cart: hydrated } });
  } catch (err) {
    console.error("getCart error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load cart." });
  }
}

export async function addCartItem(req, res) {
  try {
    await dbConnect();
    const parsed = AddCartItemSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues?.[0]?.message || "Invalid cart item data.",
      });
    }

    const userId = String(req.user.id);
    const { itemId, roomId, packageKey, quantity, serviceDate, endDate, notes, paymentOption } = parsed.data;

    const priced = await validateAndPriceCartLine({
      itemId,
      roomId: roomId || null,
      packageKey: packageKey || "",
      quantity: quantity || 1,
      serviceDate: serviceDate || "",
      endDate: endDate || "",
      notes: notes || "",
      paymentOption: paymentOption || "default",
      checkAvailability: Boolean(serviceDate),
    });

    if (!priced.ok) {
      return res.status(priced.status || 400).json({ ok: false, error: priced.error });
    }

    let cart = await Cart.findOne({ user: userId });
    if (!cart) {
      cart = new Cart({ user: userId, items: [] });
    }

    const duplicate = cart.items.find((existing) => {
      const sameItem = String(existing.item) === String(priced.line.item);
      const sameRoom = String(existing.room || "") === String(priced.line.room || "");
      const samePkg = String(existing.packageKey || "") === String(priced.line.packageKey || "");
      const sameDate = String(existing.serviceDate || "") === String(priced.line.serviceDate || "");
      return sameItem && sameRoom && samePkg && sameDate;
    });

    if (duplicate) {
      return res.status(409).json({
        ok: false,
        duplicate: true,
        error: "This service package is already in your cart.",
      });
    }

    cart.items.push(priced.line);
    const totals = computeCartTotals(cart.items, cart.couponCode);
    cart.subtotal = totals.subtotal;
    cart.discountAmount = totals.discountAmount;
    cart.platformFee = totals.platformFee;
    cart.gstAmount = totals.gstAmount;
    cart.totalAmount = totals.totalAmount;
    cart.lastSyncedAt = new Date();
    await cart.save();

    await invalidateCustomerCartCache(userId);
    const hydrated = await hydrateCartResponse(cart);
    return res.status(201).json({
      ok: true,
      message: "Service added to cart.",
      data: { cart: hydrated },
    });
  } catch (err) {
    console.error("addCartItem error:", err);
    return res.status(500).json({ ok: false, error: "Could not add service to cart." });
  }
}

export async function updateCartItem(req, res) {
  try {
    await dbConnect();
    const { cartItemId } = req.params;
    if (!isValidObjectId(cartItemId)) {
      return res.status(400).json({ ok: false, error: "Invalid cart item ID." });
    }

    const parsed = UpdateCartItemSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues?.[0]?.message || "Invalid update payload.",
      });
    }

    const userId = String(req.user.id);
    const cart = await Cart.findOne({ user: userId });
    if (!cart) {
      return res.status(404).json({ ok: false, error: "Cart not found." });
    }

    const target = cart.items.id(cartItemId);
    if (!target) {
      return res.status(404).json({ ok: false, error: "Cart item not found." });
    }

    const nextPkg = parsed.data.packageKey !== undefined ? parsed.data.packageKey : target.packageKey;
    const nextQty = parsed.data.quantity !== undefined ? parsed.data.quantity : target.quantity;
    const nextDate = parsed.data.serviceDate !== undefined ? parsed.data.serviceDate : target.serviceDate;
    const nextEndDate = parsed.data.endDate !== undefined ? parsed.data.endDate : target.endDate;
    const nextNotes = parsed.data.notes !== undefined ? parsed.data.notes : target.notes;
    const nextPaymentOption = parsed.data.paymentOption !== undefined ? parsed.data.paymentOption : (target.paymentOption || "default");

    const priced = await validateAndPriceCartLine({
      itemId: target.item,
      roomId: target.room || null,
      packageKey: nextPkg,
      quantity: nextQty,
      serviceDate: nextDate,
      endDate: nextEndDate,
      notes: nextNotes,
      paymentOption: nextPaymentOption,
      checkAvailability: Boolean(nextDate),
    });

    if (!priced.ok) {
      return res.status(priced.status || 400).json({ ok: false, error: priced.error });
    }

    // Check duplicate against OTHER lines
    const conflict = cart.items.find(
      (other) =>
        String(other._id) !== String(cartItemId) &&
        String(other.item) === String(priced.line.item) &&
        String(other.room || "") === String(priced.line.room || "") &&
        String(other.packageKey || "") === String(priced.line.packageKey || "") &&
        String(other.serviceDate || "") === String(priced.line.serviceDate || "")
    );
    if (conflict) {
      return res.status(409).json({
        ok: false,
        duplicate: true,
        error: "Another entry with the same package and service date already exists in your cart.",
      });
    }

    target.packageKey = priced.line.packageKey;
    target.packageName = priced.line.packageName;
    target.quantity = priced.line.quantity;
    target.serviceDate = priced.line.serviceDate;
    target.endDate = priced.line.endDate;
    target.unitPrice = priced.line.unitPrice;
    target.lineTotal = priced.line.lineTotal;
    target.paymentOption = priced.line.paymentOption || "default";
    target.notes = priced.line.notes;

    const totals = computeCartTotals(cart.items, cart.couponCode);
    cart.subtotal = totals.subtotal;
    cart.discountAmount = totals.discountAmount;
    cart.platformFee = totals.platformFee;
    cart.gstAmount = totals.gstAmount;
    cart.totalAmount = totals.totalAmount;
    cart.lastSyncedAt = new Date();
    await cart.save();

    await invalidateCustomerCartCache(userId);
    const hydrated = await hydrateCartResponse(cart);
    return res.json({ ok: true, data: { cart: hydrated } });
  } catch (err) {
    console.error("updateCartItem error:", err);
    return res.status(500).json({ ok: false, error: "Could not update cart item." });
  }
}

export async function removeCartItem(req, res) {
  try {
    await dbConnect();
    const { cartItemId } = req.params;
    if (!isValidObjectId(cartItemId)) {
      return res.status(400).json({ ok: false, error: "Invalid cart item ID." });
    }

    const userId = String(req.user.id);
    const cart = await Cart.findOne({ user: userId });
    if (!cart) {
      return res.status(404).json({ ok: false, error: "Cart not found." });
    }

    const beforeLen = cart.items.length;
    cart.items = cart.items.filter(
      (entry) => String(entry._id) !== String(cartItemId) && String(entry.item) !== String(cartItemId)
    );

    if (cart.items.length === beforeLen) {
      return res.status(404).json({ ok: false, error: "Cart item not found." });
    }

    const totals = computeCartTotals(cart.items, cart.couponCode);
    cart.subtotal = totals.subtotal;
    cart.discountAmount = totals.discountAmount;
    cart.platformFee = totals.platformFee;
    cart.gstAmount = totals.gstAmount;
    cart.totalAmount = totals.totalAmount;
    cart.lastSyncedAt = new Date();
    await cart.save();

    await invalidateCustomerCartCache(userId);
    const hydrated = await hydrateCartResponse(cart);
    return res.json({ ok: true, data: { cart: hydrated } });
  } catch (err) {
    console.error("removeCartItem error:", err);
    return res.status(500).json({ ok: false, error: "Could not remove cart item." });
  }
}

export async function clearCart(req, res) {
  try {
    await dbConnect();
    const userId = String(req.user.id);
    const cart = await Cart.findOneAndUpdate(
      { user: userId },
      {
        $set: {
          items: [],
          couponCode: "",
          discountAmount: 0,
          subtotal: 0,
          platformFee: 0,
          gstAmount: 0,
          totalAmount: 0,
          lastSyncedAt: new Date(),
        },
      },
      { new: true, upsert: true }
    );

    await invalidateCustomerCartCache(userId);
    const hydrated = await hydrateCartResponse(cart);
    return res.json({ ok: true, data: { cart: hydrated } });
  } catch (err) {
    console.error("clearCart error:", err);
    return res.status(500).json({ ok: false, error: "Could not clear cart." });
  }
}

export async function applyCartCoupon(req, res) {
  try {
    await dbConnect();
    const parsed = ApplyCouponSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: "Invalid coupon request." });
    }

    const userId = String(req.user.id);
    const cart = await Cart.findOne({ user: userId });
    if (!cart) {
      return res.status(404).json({ ok: false, error: "Cart not found." });
    }

    const requestedCode = String(parsed.data.couponCode || "").trim().toUpperCase();
    const totals = computeCartTotals(cart.items, requestedCode);

    if (requestedCode && !totals.couponApplied) {
      return res.status(400).json({
        ok: false,
        error: totals.couponMessage || "Invalid coupon code.",
      });
    }

    cart.couponCode = totals.couponCode;
    cart.discountAmount = totals.discountAmount;
    cart.subtotal = totals.subtotal;
    cart.platformFee = totals.platformFee;
    cart.gstAmount = totals.gstAmount;
    cart.totalAmount = totals.totalAmount;
    cart.lastSyncedAt = new Date();
    await cart.save();

    await invalidateCustomerCartCache(userId);
    const hydrated = await hydrateCartResponse(cart);
    return res.json({
      ok: true,
      message: requestedCode ? totals.couponMessage : "Coupon removed.",
      data: { cart: hydrated },
    });
  } catch (err) {
    console.error("applyCartCoupon error:", err);
    return res.status(500).json({ ok: false, error: "Failed to apply coupon." });
  }
}
