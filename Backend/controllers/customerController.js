import { z } from "zod";
import { dbConnect } from "../lib/db.js";
import User from "../models/User.js";
import CustomerProfile from "../models/CustomerProfile.js";
import Wishlist from "../models/Wishlist.js";
import Booking from "../models/Booking.js";
import CheckoutOrder from "../models/CheckoutOrder.js";
import Cart from "../models/Cart.js";
import Item from "../models/Item.js";
import {
  cacheGetJSON,
  cacheSetJSON,
  invalidateCustomerDashboardCache,
  invalidateUserAuthCache,
} from "../lib/redis.js";
import { isValidIsoDate, isValidObjectId } from "../lib/servicePricing.js";

const UpdateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(120),
    phone: z.string().trim().max(24).optional().default(""),
    avatar: z.string().trim().max(500).optional().default(""),
    address: z
      .object({
        street: z.string().trim().max(240).optional().default(""),
        city: z.string().trim().max(100).optional().default(""),
        state: z.string().trim().max(100).optional().default(""),
        pincode: z.string().trim().max(16).optional().default(""),
        country: z.string().trim().max(80).optional().default("India"),
      })
      .optional(),
    upcomingEventDate: z.string().trim().max(20).optional().default(""),
    eventType: z.string().trim().max(60).optional().default("Wedding"),
    partnerName: z.string().trim().max(120).optional().default(""),
    guestEstimate: z.coerce.number().int().min(0).max(50000).optional().default(0),
    notes: z.string().trim().max(1000).optional().default(""),
  })
  .strict();

const WishlistToggleSchema = z
  .object({
    itemId: z.string().min(1),
    packageKey: z.string().max(80).optional().default(""),
    packageName: z.string().max(120).optional().default(""),
  })
  .strict();

function buildSafeProfilePayload(userDoc, profileDoc) {
  const addr = profileDoc?.address || {};
  const formattedAddress = [addr.street, addr.city, addr.state, addr.pincode]
    .filter(Boolean)
    .join(", ");

  return {
    userId: String(userDoc._id),
    fullName: profileDoc?.fullName || userDoc.name || "",
    email: userDoc.email || profileDoc?.email || "",
    phone: profileDoc?.phone || userDoc.phone || "",
    avatar: profileDoc?.avatar || userDoc.avatar || "",
    role: userDoc.role || "user",
    address: {
      street: addr.street || "",
      city: addr.city || "",
      state: addr.state || "",
      pincode: addr.pincode || "",
      country: addr.country || "India",
    },
    formattedAddress,
    upcomingEventDate: profileDoc?.upcomingEventDate || "",
    eventType: profileDoc?.eventType || "Wedding",
    partnerName: profileDoc?.partnerName || "",
    guestEstimate: Number(profileDoc?.guestEstimate || 0),
    notes: profileDoc?.notes || "",
    createdAt: userDoc.createdAt,
  };
}

export async function getCustomerProfile(req, res) {
  try {
    await dbConnect();
    const userId = String(req.user.id);
    const cacheKey = `customer:profile:${userId}`;
    const cached = await cacheGetJSON(cacheKey);
    if (cached) {
      return res.json({ ok: true, data: { profile: cached } });
    }

    const user = await User.findById(userId)
      .select("name email phone avatar role createdAt")
      .lean();
    if (!user) {
      return res.status(404).json({ ok: false, error: "Customer account not found." });
    }

    let profile = await CustomerProfile.findOne({ user: userId }).lean();
    if (!profile) {
      profile = await CustomerProfile.create({
        user: userId,
        fullName: user.name || "",
        email: user.email || "",
        phone: user.phone || "",
        avatar: user.avatar || "",
      });
    }

    const payload = buildSafeProfilePayload(user, profile);
    await cacheSetJSON(cacheKey, payload, 120);
    return res.json({ ok: true, data: { profile: payload } });
  } catch (err) {
    console.error("getCustomerProfile error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load customer profile." });
  }
}

export async function updateCustomerProfile(req, res) {
  try {
    await dbConnect();
    const parsed = UpdateProfileSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues?.[0]?.message || "Invalid profile update fields.",
      });
    }

    const data = parsed.data;
    if (data.upcomingEventDate && !isValidIsoDate(data.upcomingEventDate)) {
      return res.status(400).json({
        ok: false,
        error: "Invalid wedding/event date format (expected YYYY-MM-DD).",
      });
    }

    const userId = String(req.user.id);
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ ok: false, error: "Account not found." });
    }

    user.name = data.fullName;
    if (data.phone !== undefined) user.phone = data.phone;
    if (data.avatar !== undefined) user.avatar = data.avatar;
    await user.save();

    const profile = await CustomerProfile.findOneAndUpdate(
      { user: userId },
      {
        $set: {
          user: userId,
          fullName: data.fullName,
          email: user.email || "",
          phone: data.phone || "",
          avatar: data.avatar || "",
          address: {
            street: data.address?.street || "",
            city: data.address?.city || "",
            state: data.address?.state || "",
            pincode: data.address?.pincode || "",
            country: data.address?.country || "India",
          },
          upcomingEventDate: data.upcomingEventDate || "",
          eventType: data.eventType || "Wedding",
          partnerName: data.partnerName || "",
          guestEstimate: Number(data.guestEstimate || 0),
          notes: data.notes || "",
        },
      },
      { new: true, upsert: true }
    ).lean();

    await Promise.all([
      invalidateUserAuthCache(userId),
      invalidateCustomerDashboardCache(userId),
    ]);

    return res.json({
      ok: true,
      message: "Profile updated successfully.",
      data: { profile: buildSafeProfilePayload(user, profile) },
    });
  } catch (err) {
    console.error("updateCustomerProfile error:", err);
    return res.status(500).json({ ok: false, error: "Failed to update profile." });
  }
}

export async function getCustomerDashboard(req, res) {
  try {
    await dbConnect();
    const userId = String(req.user.id);
    const cacheKey = `customer:dashboard:${userId}`;
    const cached = await cacheGetJSON(cacheKey);
    if (cached) {
      return res.json({ ok: true, data: cached });
    }

    const [bookings, orders, wishlistDoc, cartDoc] = await Promise.all([
      Booking.find({ user: userId })
        .sort({ createdAt: -1 })
        .populate({
          path: "item",
          select: "title slug images city state category vendor",
          populate: [
            { path: "category", select: "name slug" },
            { path: "vendor", select: "name vendorProfile.businessName" },
          ],
        })
        .lean(),
      CheckoutOrder.find({ user: userId }).sort({ createdAt: -1 }).lean(),
      Wishlist.findOne({ user: userId }).select("items").lean(),
      Cart.findOne({ user: userId }).select("items").lean(),
    ]);

    const todayStr = new Date().toISOString().slice(0, 10);
    let upcomingServices = 0;
    let completedServices = 0;
    let pendingBookings = 0;
    let cancelledBookings = 0;
    let totalAmountSpent = 0;

    for (const b of bookings) {
      const st = String(b.status || "pending").toLowerCase();
      const isPaid =
        b.paymentStatus === "paid" ||
        b.paymentStatus === "partially_paid" ||
        Boolean(b.payment?.paidAt) ||
        ["paid", "confirmed", "scheduled", "in_progress", "completed"].includes(st);

      if (isPaid && !["cancelled", "rejected", "failed"].includes(st)) {
        const paidVal = Number(b.amountPaid || 0) > 0 ? Number(b.amountPaid) : Number(b.amount || 0);
        totalAmountSpent += paidVal;
      }

      if (st === "completed") {
        completedServices += 1;
      } else if (["cancelled", "rejected", "failed"].includes(st)) {
        cancelledBookings += 1;
      } else if (st === "pending") {
        pendingBookings += 1;
      }

      if (
        ["paid", "confirmed", "scheduled", "in_progress", "pending"].includes(st) &&
        (!b.eventDate || b.eventDate >= todayStr)
      ) {
        upcomingServices += 1;
      }
    }

    const summary = {
      totalBookedServices: bookings.length,
      upcomingServices,
      completedServices,
      pendingBookings,
      cancelledBookings,
      totalAmountSpent: Math.round(totalAmountSpent),
      wishlistCount: wishlistDoc?.items?.length || 0,
      cartCount: cartDoc?.items?.length || 0,
      totalTransactions: orders.length,
    };

    const result = {
      summary,
      recentBookings: bookings.slice(0, 5),
    };
    await cacheSetJSON(cacheKey, result, 60);
    return res.json({ ok: true, data: result });
  } catch (err) {
    console.error("getCustomerDashboard error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load dashboard summary." });
  }
}

export async function getWishlist(req, res) {
  try {
    await dbConnect();
    const userId = String(req.user.id);
    const cacheKey = `customer:wishlist:${userId}`;
    const cached = await cacheGetJSON(cacheKey);
    if (cached) {
      return res.json({ ok: true, data: { items: cached } });
    }

    let doc = await Wishlist.findOne({ user: userId })
      .populate({
        path: "items.item",
        select:
          "title slug price rentalPrice pricePerPlateVeg pricePerPlateNonVeg images city state rating reviewsCount active category vendor photographyPackages mehandiPackages",
        populate: [
          { path: "category", select: "name slug" },
          { path: "vendor", select: "name vendorProfile.businessName" },
        ],
      })
      .lean();

    if (!doc) {
      doc = { items: [] };
    }

    const items = (doc.items || [])
      .filter((entry) => Boolean(entry.item))
      .map((entry) => ({
        _id: String(entry._id),
        itemId: String(entry.item._id),
        packageKey: entry.packageKey || "",
        packageName: entry.packageName || "",
        addedAt: entry.addedAt,
        item: entry.item,
      }));

    await cacheSetJSON(cacheKey, items, 120);
    return res.json({ ok: true, data: { items } });
  } catch (err) {
    console.error("getWishlist error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load saved services." });
  }
}

export async function toggleWishlist(req, res) {
  try {
    await dbConnect();
    const parsed = WishlistToggleSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: "Invalid wishlist request." });
    }

    const { itemId, packageKey, packageName } = parsed.data;
    if (!isValidObjectId(itemId)) {
      return res.status(400).json({ ok: false, error: "Invalid service ID." });
    }

    const exists = await Item.findById(itemId).select("_id active").lean();
    if (!exists || exists.active === false) {
      return res.status(404).json({ ok: false, error: "Service not found." });
    }

    const userId = String(req.user.id);
    let wishlist = await Wishlist.findOne({ user: userId });
    if (!wishlist) {
      wishlist = new Wishlist({ user: userId, items: [] });
    }

    const idx = wishlist.items.findIndex((entry) => String(entry.item) === String(itemId));
    let saved = false;
    if (idx >= 0) {
      wishlist.items.splice(idx, 1);
      saved = false;
    } else {
      wishlist.items.unshift({
        item: itemId,
        packageKey: packageKey || "",
        packageName: packageName || "",
        addedAt: new Date(),
      });
      saved = true;
    }

    await wishlist.save();
    await invalidateCustomerDashboardCache(userId);

    return res.json({
      ok: true,
      data: {
        saved,
        itemId: String(itemId),
        count: wishlist.items.length,
      },
    });
  } catch (err) {
    console.error("toggleWishlist error:", err);
    return res.status(500).json({ ok: false, error: "Failed to update saved services." });
  }
}

export async function removeWishlistItem(req, res) {
  try {
    await dbConnect();
    const { itemId } = req.params;
    if (!isValidObjectId(itemId)) {
      return res.status(400).json({ ok: false, error: "Invalid service ID." });
    }

    const userId = String(req.user.id);
    const wishlist = await Wishlist.findOne({ user: userId });
    if (!wishlist) {
      return res.json({ ok: true, data: { removed: false, count: 0 } });
    }

    wishlist.items = wishlist.items.filter(
      (entry) => String(entry.item) !== String(itemId) && String(entry._id) !== String(itemId)
    );
    await wishlist.save();
    await invalidateCustomerDashboardCache(userId);

    return res.json({
      ok: true,
      data: { removed: true, count: wishlist.items.length },
    });
  } catch (err) {
    console.error("removeWishlistItem error:", err);
    return res.status(500).json({ ok: false, error: "Failed to remove saved service." });
  }
}

export async function getPaymentHistory(req, res) {
  try {
    await dbConnect();
    const userId = String(req.user.id);

    const [orders, directBookings] = await Promise.all([
      CheckoutOrder.find({ user: userId }).sort({ createdAt: -1 }).lean(),
      Booking.find({
        user: userId,
        checkoutOrder: null,
        $or: [
          { "payment.orderId": { $exists: true, $ne: "" } },
          { "payment.paymentId": { $exists: true, $ne: "" } },
          { paymentStatus: { $in: ["paid", "partially_paid", "failed", "refunded"] } },
          { status: "paid" },
        ],
      })
        .sort({ createdAt: -1 })
        .populate("item", "title category images")
        .lean(),
    ]);

    const payments = [];

    for (const ord of orders) {
      payments.push({
        _id: String(ord._id),
        source: "checkout_order",
        receipt: ord.receipt,
        transactionId: ord.razorpayPaymentId || ord.razorpayOrderId || ord.receipt,
        orderId: ord.razorpayOrderId || "",
        paymentId: ord.razorpayPaymentId || "",
        bookingIds: (ord.bookings || []).map((b) => String(b)),
        itemsCount: ord.items?.length || 0,
        serviceTitles: (ord.items || []).map((i) => i.title),
        subtotal: ord.subtotal,
        discountAmount: ord.discountAmount || 0,
        platformFee: ord.platformFee || 0,
        amount: ord.totalAmount,
        currency: ord.currency || "INR",
        status: ord.status,
        paymentDate: ord.paidAt || ord.updatedAt || ord.createdAt,
        failureReason: ord.failureReason || "",
      });
    }

    for (const b of directBookings) {
      const isPartial = b.paymentStatus === "partially_paid";
      const collected = Number(b.amountPaid || 0) > 0 ? Number(b.amountPaid) : Number(b.amount || 0);
      payments.push({
        _id: String(b._id),
        source: "booking",
        receipt: `BK-${String(b._id).slice(-8).toUpperCase()}`,
        transactionId: b.payment?.paymentId || b.payment?.orderId || `BK-${String(b._id).slice(-6)}`,
        orderId: b.payment?.orderId || "",
        paymentId: b.payment?.paymentId || "",
        bookingIds: [String(b._id)],
        itemsCount: 1,
        serviceTitles: [b.item?.title || "Wedding Service"],
        subtotal: Number(b.totalAmount || b.amount || 0),
        discountAmount: 0,
        platformFee: b.platformFee || 0,
        amount: collected,
        remainingAmount: Number(b.remainingAmount || 0),
        paymentStatus: b.paymentStatus || b.status,
        currency: b.currency || "INR",
        status:
          b.paymentStatus === "paid" || b.status === "paid" || isPartial
            ? isPartial
              ? "partially_paid"
              : "paid"
            : b.status === "failed"
            ? "failed"
            : "pending",
        paymentDate: b.payment?.paidAt || b.createdAt,
        failureReason: b.payment?.failureReason || "",
      });
    }

    payments.sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime());
    return res.json({ ok: true, data: { payments } });
  } catch (err) {
    console.error("getPaymentHistory error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load payment history." });
  }
}

export async function getPaymentReceipt(req, res) {
  try {
    await dbConnect();
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid payment ID." });
    }

    const userId = String(req.user.id);
    const isAdmin = String(req.user.role || "").toLowerCase() === "admin";

    const order = await CheckoutOrder.findById(id).lean();
    if (order) {
      if (!isAdmin && String(order.user) !== userId) {
        return res.status(403).json({ ok: false, error: "You are not authorized to access this receipt." });
      }
      const receiptPayload = {
        receiptNumber: order.receipt,
        transactionId: order.razorpayPaymentId || order.razorpayOrderId || order.receipt,
        orderId: order.razorpayOrderId || "",
        paymentId: order.razorpayPaymentId || "",
        status: order.status,
        paidAt: order.paidAt || order.createdAt,
        currency: order.currency || "INR",
        customer: order.billingDetails,
        items: order.items,
        subtotal: order.subtotal,
        discountAmount: order.discountAmount || 0,
        platformFee: order.platformFee || 0,
        gstAmount: order.gstAmount || 0,
        totalAmount: order.totalAmount,
        bookingIds: (order.bookings || []).map((b) => String(b)),
      };
      return res.json({ ok: true, data: { receipt: receiptPayload } });
    }

    const booking = await Booking.findById(id)
      .populate("item", "title city state")
      .populate("vendor", "name vendorProfile.businessName")
      .lean();

    if (!booking) {
      return res.status(404).json({ ok: false, error: "Payment receipt not found." });
    }

    if (!isAdmin && String(booking.user) !== userId) {
      return res.status(403).json({ ok: false, error: "You are not authorized to access this receipt." });
    }

    const receiptPayload = {
      receiptNumber: `BK-${String(booking._id).slice(-8).toUpperCase()}`,
      transactionId: booking.payment?.paymentId || booking.payment?.orderId || String(booking._id),
      orderId: booking.payment?.orderId || "",
      paymentId: booking.payment?.paymentId || "",
      status: booking.paymentStatus === "paid" || booking.payment?.paidAt ? "paid" : booking.status,
      paidAt: booking.payment?.paidAt || booking.createdAt,
      currency: booking.currency || "INR",
      customer: {
        name: booking.name,
        email: booking.email,
        phone: booking.phone,
        address: booking.address,
      },
      items: [
        {
          title: booking.item?.title || "Wedding Service",
          vendorName: booking.vendor?.vendorProfile?.businessName || booking.vendor?.name || "Verified Vendor",
          packageName: booking.packageName || "Standard Package",
          quantity: booking.quantity || 1,
          serviceDate: booking.eventDate || "",
          unitPrice: booking.unitPrice || booking.amount,
          lineTotal: booking.amount,
        },
      ],
      subtotal: booking.amount,
      discountAmount: 0,
      platformFee: booking.platformFee || 0,
      gstAmount: 0,
      totalAmount: booking.amount,
      bookingIds: [String(booking._id)],
    };

    return res.json({ ok: true, data: { receipt: receiptPayload } });
  } catch (err) {
    console.error("getPaymentReceipt error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load receipt." });
  }
}
