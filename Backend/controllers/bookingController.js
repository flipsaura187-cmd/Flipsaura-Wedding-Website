import { dbConnect } from "../lib/db.js";
import Booking from "../models/Booking.js";
import Item from "../models/Item.js";
import User from "../models/User.js";
import { sendMail, bookingConfirmationHtml } from "../lib/mailer.js";
import { sendBookingWhatsAppNotifications } from "../lib/whatsapp.js";
import { invalidateCustomerDashboardCache } from "../lib/redis.js";
import {
  ACTIVE_MUSIC_BOOKING_STATUSES,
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
  calculateHotelPaymentBreakdown,
  recordRemainingBookingPayment,
} from "../lib/hotelPaymentPolicy.js";

const STATUS_LABELS = {
  pending: "Booking Placed",
  paid: "Payment Verified",
  confirmed: "Vendor Confirmed",
  scheduled: "Service Scheduled",
  in_progress: "Service In Progress",
  completed: "Service Completed",
  cancelled: "Booking Cancelled",
  rejected: "Booking Declined by Vendor",
  failed: "Payment Failed",
};

const VALID_BOOKING_STATUSES = new Set(Object.keys(STATUS_LABELS));
const SAFE_VENDOR_SELECT =
  "name phone email vendorProfile.businessName vendorProfile.city vendorProfile.state vendorProfile.verified vendorProfile.whatsapp vendorProfile.ownerPhone vendorProfile.approved";

/**
 * Returns true only when a booking has completed online payment, was free (₹0),
 * or is a legacy confirmed/completed booking created before paymentStatus tracking.
 */
export function isBookingPaidOrFree(booking) {
  if (!booking) return false;
  const status = String(booking.status || "").toLowerCase();
  const paymentStatus = String(booking.paymentStatus || "").toLowerCase();

  if (paymentStatus === "paid" || paymentStatus === "partially_paid" || paymentStatus === "refunded") return true;
  if (status === "paid") return true;
  if (Boolean(booking.payment?.paymentId) || Boolean(booking.payment?.paidAt)) return true;
  if (Number(booking.amount || 0) <= 0 && status !== "failed") return true;

  if (
    !booking.paymentStatus &&
    ["paid", "confirmed", "scheduled", "in_progress", "completed"].includes(status)
  ) {
    return true;
  }
  return false;
}

/**
 * Mongo filter ensuring vendors never see unpaid, abandoned, or failed checkout attempts.
 */
export function buildVendorVisibleBookingFilter(vendorId) {
  return {
    vendor: vendorId,
    $or: [
      { paymentStatus: { $in: ["paid", "partially_paid", "refunded"] } },
      { status: "paid" },
      { "payment.paymentId": { $exists: true, $nin: ["", null] } },
      { "payment.paidAt": { $exists: true, $ne: null } },
      { amount: { $lte: 0 }, status: { $ne: "failed" } },
      {
        paymentStatus: { $exists: false },
        status: { $in: ["paid", "confirmed", "scheduled", "in_progress", "completed"] },
      },
    ],
  };
}

export async function getBookings(req, res) {
  await dbConnect();
  const filter =
    req.user.role === "admin"
      ? {}
      : req.user.role === "vendor"
        ? buildVendorVisibleBookingFilter(req.user.id)
        : { user: req.user.id };

  const bookings = await Booking.find(filter)
    .populate({
      path: "item",
      select: "title slug images city state category price rentalPrice contactPhone contactEmail vendor hotelPaymentConfig",
      populate: [
        { path: "category", select: "name slug" },
        { path: "vendor", select: SAFE_VENDOR_SELECT },
      ],
    })
    .populate("room", "name roomType pricePerNight")
    .populate("vendor", SAFE_VENDOR_SELECT)
    .sort({ createdAt: -1 })
    .lean();

  res.json({ ok: true, data: { bookings } });
}

export async function createBooking(req, res) {
  const { itemId } = req.body;
  if (!itemId) return res.status(400).json({ ok: false, error: "itemId required" });

  await dbConnect();
  const item = await Item.findById(itemId).populate("category", "name slug");
  if (!item) return res.status(404).json({ ok: false, error: "Item not found" });

  let bookingAmount =
    Number(item.price) > 0
      ? Number(item.price)
      : Number(item.rentalPrice) > 0
        ? Number(item.rentalPrice)
        : 0;
  if (req.body.amount !== undefined && Number(req.body.amount) >= 0) {
    bookingAmount = Number(req.body.amount);
  }

  const eventDate = String(req.body.eventDate || "").trim();
  const endDate = String(req.body.endDate || "").trim();
  const roomId = req.body.roomId ? String(req.body.roomId).trim() : null;

  // Hotel Room Stay Flow: strictly validate check-in/check-out availability & compute nights * perNightPrice on server
  if (roomId) {
    return withRoomBookingLock(roomId, async () => {
      const roomCheck = await checkRoomRangeAvailability({
        roomId,
        hotelId: item._id,
        checkIn: eventDate,
        checkOut: endDate,
        userId: req.user.id,
        requireCheckOut: true,
      });

      if (!roomCheck.ok || !roomCheck.available) {
        return res.status(roomCheck.status || 409).json({
          ok: false,
          error: roomCheck.error || "Selected room is unavailable for these dates.",
        });
      }

      const bd = calculateHotelPaymentBreakdown({
        item,
        category: item.category,
        categorySlug: item.category?.slug || "hotels",
        itemType: "room",
        totalAmount: roomCheck.totalPrice,
        paymentOption: req.body.paymentOption || "default",
      });

      const recentRoomBooking = await Booking.findOne({
        user: req.user.id,
        item: item._id,
        room: roomCheck.room._id,
        eventDate: roomCheck.checkIn,
        endDate: roomCheck.checkOut,
        paymentModeApplied: bd.paymentModeApplied,
        status: "pending",
        createdAt: { $gte: new Date(Date.now() - 10000) },
      });
      if (recentRoomBooking) {
        return res.json({ ok: true, data: { booking: recentRoomBooking } });
      }

      const booking = await Booking.create({
        user: req.user.id,
        item: item._id,
        room: roomCheck.room._id,
        vendor: item.vendor,
        name: req.body.name || req.user.name,
        email: req.body.email || req.user.email,
        phone: req.body.phone || req.user.phone,
        eventDate: roomCheck.checkIn,
        endDate: roomCheck.checkOut,
        address: req.body.address,
        notes: req.body.notes,
        categorySlug: item.category?.slug || "hotels",
        packageName: roomCheck.room.name || req.body.packageName || "",
        packageKey: `room:${String(roomCheck.room._id)}`,
        quantity: roomCheck.nights,
        unitPrice: roomCheck.perNightPrice,
        amount: bd.totalAmount,
        totalAmount: bd.totalAmount,
        advanceAmount: bd.advanceAmount,
        remainingAmount: bd.remainingAmount,
        amountPaid: 0,
        paymentModeApplied: bd.paymentModeApplied,
        hotelPaymentPolicySnapshot: bd.policy,
        remainingPaymentMethod: "none",
        remainingPaymentStatus: bd.remainingAmount > 0 ? "not_due" : "none",
        status: "pending",
        paymentStatus: bd.totalAmount === 0 ? "paid" : "unpaid",
        statusHistory: [
          {
            status: "pending",
            label: STATUS_LABELS.pending,
            note: `Hotel room booking (${roomCheck.nights} night${roomCheck.nights === 1 ? "" : "s"}: ${roomCheck.checkIn} to ${roomCheck.checkOut})`,
            updatedBy: req.user.id,
            updatedByRole: req.user.role || "customer",
            timestamp: new Date(),
          },
        ],
      });

      await invalidateCustomerDashboardCache(req.user.id);
      return res.json({ ok: true, data: { booking } });
    });
  }

  const isMusicListing = isMusicSingerItem(item);

  return withItemDateLock(
    item._id,
    eventDate || null,
    async () => {
      const avail = await assertItemDateAvailable(item, eventDate, {
        requireDate: isMusicListing,
      });
      if (!avail.ok) {
        return res.status(avail.status || 409).json({ ok: false, error: avail.error });
      }

      // Prevent duplicate bookings from rapid double-clicks / repeated submissions (within 10s)
      const recentBooking = await Booking.findOne({
        user: req.user.id,
        item: item._id,
        eventDate: req.body.eventDate,
        amount: bookingAmount,
        status: "pending",
        paymentStatus: "unpaid",
        createdAt: { $gte: new Date(Date.now() - 10000) },
      });
      if (recentBooking) {
        return res.json({ ok: true, data: { booking: recentBooking } });
      }

      const bd = calculateHotelPaymentBreakdown({
        item,
        category: item.category,
        categorySlug: item.category?.slug || "",
        itemType: "item",
        totalAmount: bookingAmount,
        paymentOption: req.body.paymentOption || "default",
      });

      const booking = await Booking.create({
        user: req.user.id,
        item: item._id,
        vendor: item.vendor,
        name: req.body.name || req.user.name,
        email: req.body.email || req.user.email,
        phone: req.body.phone || req.user.phone,
        eventDate: eventDate || req.body.eventDate,
        endDate: endDate || req.body.endDate || "",
        address: req.body.address,
        notes: req.body.notes,
        categorySlug: item.category?.slug || "",
        packageName: req.body.packageName || "",
        packageKey: req.body.packageKey || "",
        quantity: Math.max(1, Number(req.body.quantity) || 1),
        unitPrice: bookingAmount,
        amount: bd.totalAmount,
        totalAmount: bd.totalAmount,
        advanceAmount: bd.advanceAmount,
        remainingAmount: bd.remainingAmount,
        amountPaid: 0,
        paymentModeApplied: bd.paymentModeApplied,
        hotelPaymentPolicySnapshot: bd.policy,
        remainingPaymentMethod: "none",
        remainingPaymentStatus: bd.remainingAmount > 0 ? "not_due" : "none",
        status: "pending",
        paymentStatus: bd.totalAmount === 0 ? "paid" : "unpaid",
        statusHistory: [
          {
            status: "pending",
            label: STATUS_LABELS.pending,
            note: "Booking request created",
            updatedBy: req.user.id,
            updatedByRole: req.user.role || "customer",
            timestamp: new Date(),
          },
        ],
      });

      if (booking.status === "paid" || booking.amount === 0) {
        await syncItemBookedDates(item._id);
      }

      await invalidateCustomerDashboardCache(req.user.id);

      // If booking is free/paid at creation, send confirmation immediately.
      // For online checkouts, the official confirmation email and notifications are dispatched
      // upon successful payment verification in paymentController.js to prevent duplicate emails.
      if (booking.status === "paid" || booking.amount === 0) {
        sendMail({
          to: booking.email,
          subject: `FlipsAura — Booking Confirmed (#${booking._id})`,
          html: bookingConfirmationHtml({
            name: booking.name,
            itemTitle: item.title,
            bookingId: booking._id,
            eventDate: booking.eventDate,
            amount: booking.amount,
            status: "paid",
            notes: booking.notes,
            phone: booking.phone,
          }),
        }).catch((error) => console.error("booking mail error:", error.message));

        sendBookingWhatsAppNotifications(booking._id).catch((error) =>
          console.error("[WhatsApp] Booking notification error:", error.message)
        );
      }

      return res.json({ ok: true, data: { booking } });
    }
  );
}

export async function getBooking(req, res) {
  await dbConnect();
  const booking = await Booking.findById(req.params.id)
    .populate({
      path: "item",
      select: "title slug images city state category address contactPhone contactEmail vendor hotelPaymentConfig",
      populate: [
        { path: "category", select: "name slug" },
        { path: "vendor", select: SAFE_VENDOR_SELECT },
      ],
    })
    .populate("room", "name roomType pricePerNight")
    .populate("vendor", SAFE_VENDOR_SELECT)
    .lean();
  if (!booking) return res.status(404).json({ ok: false, error: "Not found" });

  if (
    req.user.role !== "admin" &&
    String(booking.user) !== req.user.id &&
    String(booking.vendor?._id || booking.vendor) !== req.user.id
  ) {
    return res.status(403).json({ ok: false, error: "Forbidden" });
  }

  if (req.user.role === "vendor" && !isBookingPaidOrFree(booking)) {
    return res.status(403).json({ ok: false, error: "Booking payment has not been completed yet." });
  }

  res.json({ ok: true, data: { booking } });
}

export async function updateBooking(req, res) {
  await dbConnect();

  if (req.user.role === "vendor") {
    const dbUser = await User.findById(req.user.id).lean();
    const isApproved = Boolean(
      dbUser?.vendorProfile?.approved &&
      dbUser?.vendorProfile?.verificationStatus === "approved"
    );
    if (!isApproved) {
      return res.status(403).json({
        ok: false,
        error: "Vendor account is not approved yet. All vendor features are locked until admin verification and approval.",
      });
    }
  }

  const booking = await Booking.findById(req.params.id);
  if (!booking) return res.status(404).json({ ok: false, error: "Not found" });

  if (req.user.role !== "admin" && String(booking.vendor) !== req.user.id) {
    return res.status(403).json({ ok: false, error: "Forbidden" });
  }

  if (req.user.role === "vendor" && !isBookingPaidOrFree(booking)) {
    return res.status(400).json({
      ok: false,
      error: "Cannot confirm or update an unpaid booking. Payment must be verified first.",
    });
  }

  const nextStatus = String(req.body.status || "").trim().toLowerCase();
  if (nextStatus) {
    if (!VALID_BOOKING_STATUSES.has(nextStatus)) {
      return res.status(400).json({ ok: false, error: "Invalid booking status." });
    }
    if (booking.status !== nextStatus) {
      if (ACTIVE_MUSIC_BOOKING_STATUSES.includes(nextStatus)) {
        if (booking.room) {
          const roomAvail = await checkRoomRangeAvailability({
            roomId: booking.room,
            hotelId: booking.item,
            checkIn: booking.eventDate,
            checkOut: booking.endDate,
            excludeBookingId: booking._id,
            requireCheckOut: false,
            allowSingleNightFallback: true,
          });
          if (!roomAvail.ok || !roomAvail.available) {
            return res.status(roomAvail.status || 409).json({ ok: false, error: roomAvail.error });
          }
        } else {
          const availCheck = await assertItemDateAvailable(booking.item, booking.eventDate, {
            excludeBookingId: booking._id,
            requireDate: false,
          });
          if (!availCheck.ok) {
            return res.status(availCheck.status || 409).json({ ok: false, error: availCheck.error });
          }
        }
      }
      booking.status = nextStatus;
      let extraNote = String(req.body.note || "").trim().slice(0, 300);

      if (
        nextStatus === "completed" &&
        Number(booking.remainingAmount || 0) > 0 &&
        booking.paymentStatus === "partially_paid"
      ) {
        booking.remainingPaymentStatus = "pending";
        if (!extraNote) {
          extraNote = `Hotel checkout completed — remaining INR ${Number(booking.remainingAmount).toLocaleString("en-IN")} payment pending.`;
        }
      }

      if (nextStatus === "cancelled" || nextStatus === "rejected") {
        if (Number(booking.remainingAmount || 0) > 0 || booking.paymentStatus === "partially_paid") {
          booking.refundEligibleAmount = Math.max(0, Number(booking.amountPaid || booking.advanceAmount || 0));
          booking.remainingAmount = 0;
          booking.remainingPaymentStatus = "none";
        }
        booking.cancellation = {
          reason: String(req.body.reason || req.body.note || "Cancelled by vendor/admin").trim().slice(0, 300),
          cancelledBy: req.user.id,
          cancelledByRole: req.user.role || "vendor",
          cancelledAt: new Date(),
        };
      }

      booking.statusHistory = booking.statusHistory || [];
      booking.statusHistory.push({
        status: nextStatus,
        label: STATUS_LABELS[nextStatus] || nextStatus,
        note: extraNote,
        updatedBy: req.user.id,
        updatedByRole: req.user.role || "vendor",
        timestamp: new Date(),
      });
    }
  }
  await booking.save();
  await syncItemBookedDates(booking.item);
  await invalidateCustomerDashboardCache(booking.user);

  res.json({ ok: true, data: { booking } });
}

export async function cancelBooking(req, res) {
  await dbConnect();
  const booking = await Booking.findById(req.params.id);
  if (!booking) return res.status(404).json({ ok: false, error: "Booking not found." });

  const isAdmin = String(req.user.role || "").toLowerCase() === "admin";
  if (!isAdmin && String(booking.user) !== String(req.user.id)) {
    return res.status(403).json({ ok: false, error: "You are not authorized to cancel this booking." });
  }

  if (["completed", "cancelled", "rejected"].includes(String(booking.status))) {
    return res.status(400).json({
      ok: false,
      error: `Bookings with status "${booking.status}" cannot be cancelled.`,
    });
  }

  if (booking.status === "in_progress" && !isAdmin) {
    return res.status(400).json({
      ok: false,
      error: "Services already in progress cannot be cancelled directly. Please contact support.",
    });
  }

  const reason = String(req.body?.reason || "Cancelled by customer").trim().slice(0, 300);
  const now = new Date();
  booking.status = "cancelled";
  if (Number(booking.remainingAmount || 0) > 0 || booking.paymentStatus === "partially_paid") {
    booking.refundEligibleAmount = Math.max(0, Number(booking.amountPaid || booking.advanceAmount || 0));
    booking.remainingAmount = 0;
    booking.remainingPaymentStatus = "none";
  }
  booking.cancellation = {
    reason,
    cancelledBy: req.user.id,
    cancelledByRole: req.user.role || "customer",
    cancelledAt: now,
  };
  booking.statusHistory = booking.statusHistory || [];
  booking.statusHistory.push({
    status: "cancelled",
    label: STATUS_LABELS.cancelled,
    note: reason,
    updatedBy: req.user.id,
    updatedByRole: req.user.role || "customer",
    timestamp: now,
  });
  await booking.save();
  await syncItemBookedDates(booking.item);
  await invalidateCustomerDashboardCache(booking.user);

  return res.json({ ok: true, message: "Booking cancelled successfully.", data: { booking } });
}

/**
 * Customer selects Cash / UPI at hotel as their remaining payment method.
 */
export async function setRemainingPaymentMethod(req, res) {
  await dbConnect();
  const booking = await Booking.findById(req.params.id);
  if (!booking) return res.status(404).json({ ok: false, error: "Booking not found." });

  const isAdmin = String(req.user.role || "").toLowerCase() === "admin";
  if (!isAdmin && String(booking.user) !== String(req.user.id)) {
    return res.status(403).json({ ok: false, error: "Forbidden" });
  }

  if (["cancelled", "rejected", "failed"].includes(booking.status) || booking.paymentStatus === "refunded") {
    return res.status(400).json({ ok: false, error: "Booking is cancelled or refunded." });
  }

  if (Number(booking.remainingAmount || 0) <= 0 || booking.paymentStatus === "paid") {
    return res.status(400).json({ ok: false, error: "No remaining balance due for this booking." });
  }

  const rawMethod = String(req.body?.method || "").trim().toLowerCase();
  const allowed = new Set(["cash_at_hotel", "upi_at_hotel", "online"]);
  if (!allowed.has(rawMethod)) {
    return res.status(400).json({ ok: false, error: "Invalid remaining payment method." });
  }

  booking.remainingPaymentMethod = rawMethod;
  if (booking.remainingPaymentStatus === "none") {
    booking.remainingPaymentStatus = booking.status === "completed" ? "pending" : "not_due";
  }

  const methodLabel =
    rawMethod === "cash_at_hotel"
      ? "Cash at Hotel"
      : rawMethod === "upi_at_hotel"
      ? "UPI at Hotel"
      : "Online Payment";

  booking.statusHistory = booking.statusHistory || [];
  booking.statusHistory.push({
    status: booking.status,
    label: "Remaining Payment Method Selected",
    note: `Customer selected ${methodLabel} for remaining INR ${Number(booking.remainingAmount).toLocaleString("en-IN")}`,
    updatedBy: req.user.id,
    updatedByRole: req.user.role || "customer",
    timestamp: new Date(),
  });
  await booking.save();
  await invalidateCustomerDashboardCache(booking.user);

  return res.json({ ok: true, data: { booking } });
}

/**
 * Hotel Vendor (or Admin) marks offline Cash / UPI remaining payment as received.
 */
export async function collectOfflineRemainingPayment(req, res) {
  try {
    await dbConnect();
    const isAdmin = String(req.user.role || "").toLowerCase() === "admin";

    if (req.user.role === "vendor") {
      const dbUser = await User.findById(req.user.id).lean();
      const isApproved = Boolean(
        dbUser?.vendorProfile?.approved &&
        dbUser?.vendorProfile?.verificationStatus === "approved"
      );
      if (!isApproved) {
        return res.status(403).json({
          ok: false,
          error: "Vendor account is not approved yet.",
        });
      }
    }

    const existing = await Booking.findById(req.params.id).lean();
    if (!existing) {
      return res.status(404).json({ ok: false, error: "Booking not found." });
    }

    if (!isAdmin && String(existing.vendor) !== String(req.user.id)) {
      return res.status(403).json({ ok: false, error: "Forbidden" });
    }

    const rawMethod = String(req.body?.method || "").trim().toLowerCase();
    const method = rawMethod === "upi_at_hotel" ? "upi_at_hotel" : "cash_at_hotel";
    const notes = String(req.body?.notes || "").trim().slice(0, 300);

    const { booking, alreadyRecorded } = await recordRemainingBookingPayment({
      bookingId: existing._id,
      amountPaidNow: existing.remainingAmount,
      method,
      provider: "offline",
      collectedBy: req.user.id,
      notes,
    });

    await invalidateCustomerDashboardCache(booking.user);
    return res.json({
      ok: true,
      alreadyRecorded,
      data: { booking },
    });
  } catch (err) {
    return res.status(err.statusCode || 500).json({
      ok: false,
      error: err.message || "Could not record offline payment.",
    });
  }
}
