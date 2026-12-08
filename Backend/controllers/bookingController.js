import crypto from "crypto";
import mongoose from "mongoose";
import { dbConnect } from "../lib/db.js";
import Booking from "../models/Booking.js";
import Item from "../models/Item.js";
import User from "../models/User.js";
import { sanitizePlainText } from "../lib/invitationUtils.js";
import { sendMail, bookingConfirmationHtml } from "../lib/mailer.js";
import { sendBookingWhatsAppNotifications } from "../lib/whatsapp.js";

const PHOTOGRAPHY_PACKAGE_KEYS = ["basic", "standard", "premium", "luxury"];

function generateBookingReference(bookingType = "general") {
  const prefix = bookingType === "photography" ? "BP-PHO" : "BP-BKG";
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}-${y}${m}${d}-${suffix}`;
}

function getTodayIstString() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

/**
 * Resolves authoritative package metadata & tariff strictly from the Item document
 * for photography/package bookings without trusting client-submitted prices or promo discounts.
 */
function resolveAuthoritativePhotographyPackage(item, rawPackageKey, rawPackageTitle = "", notes = "") {
  const pkgs = item?.photographyPackages || {};
  const cleanKey = String(rawPackageKey || "").trim().toLowerCase();

  if (cleanKey) {
    if (!PHOTOGRAPHY_PACKAGE_KEYS.includes(cleanKey)) {
      return { ok: false, status: 400, error: "Invalid photography package key" };
    }
    const pkg = pkgs[cleanKey];
    const price = Math.round(Number(pkg?.price || 0));
    if (!pkg || !Number.isFinite(price) || price <= 0) {
      return {
        ok: false,
        status: 400,
        error: "Selected photography package is unavailable or priced on request",
      };
    }
    return {
      ok: true,
      packageKey: cleanKey,
      title: sanitizePlainText(pkg.title || `${cleanKey[0].toUpperCase()}${cleanKey.slice(1)} Package`, 120),
      description: sanitizePlainText(pkg.description || "", 500),
      deliverables: Array.isArray(pkg.deliverables)
        ? pkg.deliverables.map((d) => sanitizePlainText(d, 200)).filter(Boolean)
        : [],
      basePrice: price,
    };
  }

  // Legacy checkout compatibility: infer package only by matching configured DB package titles
  const candidateTitle =
    String(rawPackageTitle || "").trim() ||
    (String(notes || "").match(/Selected Plan:\s*([^•\n]+)/i)?.[1] || "").trim();

  if (candidateTitle) {
    const lowerCandidate = candidateTitle.toLowerCase();
    for (const key of PHOTOGRAPHY_PACKAGE_KEYS) {
      const pkg = pkgs[key];
      const pkgTitle = String(pkg?.title || `${key} package`).trim().toLowerCase();
      if (pkg && Number(pkg.price) > 0 && (pkgTitle === lowerCandidate || lowerCandidate.includes(key))) {
        return {
          ok: true,
          packageKey: key,
          title: sanitizePlainText(pkg.title || `${key[0].toUpperCase()}${key.slice(1)} Package`, 120),
          description: sanitizePlainText(pkg.description || "", 500),
          deliverables: Array.isArray(pkg.deliverables)
            ? pkg.deliverables.map((d) => sanitizePlainText(d, 200)).filter(Boolean)
            : [],
          basePrice: Math.round(Number(pkg.price)),
        };
      }
    }
  }

  // Fallback to item base price ONLY when stored price is positive and no package tiers exist
  const hasTiered = PHOTOGRAPHY_PACKAGE_KEYS.some((k) => Number(pkgs?.[k]?.price || 0) > 0);
  if (!hasTiered && Number(item?.price) > 0) {
    return {
      ok: true,
      packageKey: "",
      title: sanitizePlainText(item.title || "Photography Package", 120),
      description: sanitizePlainText(item.about || "", 500),
      deliverables: [],
      basePrice: Math.round(Number(item.price)),
    };
  }

  return {
    ok: false,
    status: 400,
    error: "Please select a valid photography package before checkout",
  };
}

export async function getBookings(req, res) {
  await dbConnect();
  const filter =
    req.user.role === "admin"
      ? {}
      : req.user.role === "vendor"
        ? { vendor: req.user.id }
        : { user: req.user.id };

  const bookings = await Booking.find(filter)
    .populate({
      path: "item",
      populate: { path: "vendor", select: "name phone vendorProfile" },
    })
    .populate("vendor", "name email phone vendorProfile")
    .sort({ createdAt: -1 })
    .lean();

  res.json({ ok: true, data: { bookings } });
}

export async function createBooking(req, res) {
  try {
    const { itemId } = req.body || {};
    if (!itemId || !mongoose.Types.ObjectId.isValid(String(itemId))) {
      return res.status(400).json({ ok: false, error: "Valid itemId is required" });
    }

    await dbConnect();
    const item = await Item.findById(itemId).populate("category", "slug name").lean();
    if (!item) return res.status(404).json({ ok: false, error: "Item not found" });
    if (item.active === false) {
      return res.status(400).json({ ok: false, error: "This listing is currently unavailable for booking" });
    }

    const catSlug = String(item.category?.slug || "").toLowerCase();
    const catName = String(item.category?.name || "").toLowerCase();
    const hasPkgKey = Boolean(String(req.body?.packageKey || "").trim());
    const isPhotographyCategory =
      catSlug.includes("photograph") ||
      catSlug.includes("video") ||
      catName.includes("photograph") ||
      catName.includes("videograph");
    const isPackageBooking = isPhotographyCategory || hasPkgKey;

    if (isPackageBooking) {
      // Promo codes are disabled by business policy; reject tampered promo requests cleanly.
      if (String(req.body?.promoCode || "").trim()) {
        return res.status(400).json({ ok: false, error: "Promo codes are not currently supported" });
      }

      const resolvedPkg = resolveAuthoritativePhotographyPackage(
        item,
        req.body?.packageKey,
        req.body?.packageTitle,
        req.body?.notes
      );
      if (!resolvedPkg.ok) {
        return res.status(resolvedPkg.status || 400).json({ ok: false, error: resolvedPkg.error });
      }

      const eventDate = sanitizePlainText(req.body?.eventDate || "", 20);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
        return res.status(400).json({ ok: false, error: "Valid eventDate (YYYY-MM-DD) is required" });
      }
      if (eventDate < getTodayIstString()) {
        return res.status(400).json({ ok: false, error: "Event date cannot be in the past" });
      }

      const address = sanitizePlainText(req.body?.address || "", 400);
      if (!address) {
        return res.status(400).json({ ok: false, error: "Shoot venue / location address is required" });
      }

      const cleanName = sanitizePlainText(req.body?.name || req.user.name || "", 100);
      if (cleanName.length < 2) {
        return res.status(400).json({ ok: false, error: "Full name is required" });
      }
      const cleanEmail = sanitizePlainText(req.body?.email || req.user.email || "", 160).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
        return res.status(400).json({ ok: false, error: "Please provide a valid email address" });
      }
      const rawPhone = sanitizePlainText(req.body?.phone || req.user.phone || "", 30);
      let cleanPhone = rawPhone.replace(/[\s\-().+]/g, "");
      if (cleanPhone.length === 12 && cleanPhone.startsWith("91")) {
        cleanPhone = cleanPhone.slice(2);
      } else if (cleanPhone.length === 11 && cleanPhone.startsWith("0")) {
        cleanPhone = cleanPhone.slice(1);
      }
      if (!/^\d{10}$/.test(cleanPhone)) {
        return res.status(400).json({
          ok: false,
          error: "Please provide a valid 10-digit Indian mobile number",
        });
      }
      const eventTime = sanitizePlainText(req.body?.eventTime || "", 40);
      const occasionType = sanitizePlainText(req.body?.occasionType || "", 80);
      const notes = sanitizePlainText(req.body?.notes || "", 800);

      // GST is included in package price & promo discounts are disabled.
      const totalPayable = resolvedPkg.basePrice;
      const pricingBreakdown = {
        basePrice: resolvedPkg.basePrice,
        taxRatePercent: 0,
        taxAmount: 0,
        taxInclusive: true,
        discountAmount: 0,
        promoCode: "",
        totalPayable,
      };
      const packageDetails = {
        packageKey: resolvedPkg.packageKey,
        title: resolvedPkg.title,
        description: resolvedPkg.description,
        deliverables: resolvedPkg.deliverables,
      };

      // 1. Block duplicate confirmed/paid booking for the same user, photographer, date & package
      const existingPaid = await Booking.findOne({
        user: req.user.id,
        item: item._id,
        eventDate,
        status: { $in: ["paid", "confirmed"] },
        ...(resolvedPkg.packageKey ? { "packageDetails.packageKey": resolvedPkg.packageKey } : {}),
      });
      if (existingPaid) {
        return res.status(409).json({
          ok: false,
          duplicateBooking: true,
          error: "You already have a confirmed booking for this photographer package on the selected date.",
          data: {
            existingBookingId: String(existingPaid._id),
            bookingReference: existingPaid.bookingReference || "",
          },
        });
      }

      // 2. Reuse existing unpaid pending booking cleanly for payment retry / double-submit
      const existingPending = await Booking.findOne({
        user: req.user.id,
        item: item._id,
        eventDate,
        status: "pending",
        ...(resolvedPkg.packageKey ? { "packageDetails.packageKey": resolvedPkg.packageKey } : {}),
      }).sort({ createdAt: -1 });

      if (existingPending) {
        if (!existingPending.bookingReference) {
          existingPending.bookingReference = generateBookingReference("photography");
        }
        existingPending.bookingType = isPhotographyCategory ? "photography" : "package";
        existingPending.name = cleanName;
        existingPending.email = cleanEmail;
        existingPending.phone = cleanPhone;
        existingPending.eventTime = eventTime;
        existingPending.occasionType = occasionType;
        existingPending.address = address;
        existingPending.notes = notes;
        existingPending.packageDetails = packageDetails;
        existingPending.pricingBreakdown = pricingBreakdown;
        existingPending.amount = totalPayable;
        existingPending.currency = "INR";

        // Preserve historical orderId cleanly while forcing createOrder to issue a fresh order if tariff changed or previous payment failed
        const expectedPaise = Math.round(totalPayable * 100);
        if (existingPending.payment?.orderId) {
          const hist = Array.isArray(existingPending.payment.orderHistory)
            ? existingPending.payment.orderHistory
            : [];
          if (!hist.includes(existingPending.payment.orderId)) {
            existingPending.set("payment.orderHistory", [...hist, existingPending.payment.orderId]);
          }
        }
        if (
          existingPending.payment?.amountPaise !== expectedPaise ||
          existingPending.payment?.failedAt
        ) {
          existingPending.set("payment.amountPaise", expectedPaise);
          existingPending.set("payment.orderExpiresAt", null);
          if (!existingPending.payment?.failedAt && existingPending.payment?.orderId) {
            existingPending.set("payment.failedAt", new Date());
            existingPending.set("payment.failureReason", "Package tariff updated before checkout");
          }
        }

        await existingPending.save();
        return res.json({
          ok: true,
          reused: true,
          data: { booking: existingPending },
        });
      }

      // 3. Create new authoritative pending booking with unique Booking Reference
      let created = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          created = await Booking.create({
            bookingReference: generateBookingReference(isPhotographyCategory ? "photography" : "general"),
            bookingType: isPhotographyCategory ? "photography" : "package",
            user: req.user.id,
            item: item._id,
            vendor: item.vendor,
            name: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            eventDate,
            eventTime,
            occasionType,
            address,
            notes,
            packageDetails,
            pricingBreakdown,
            amount: totalPayable,
            currency: "INR",
            status: "pending",
          });
          break;
        } catch (err) {
          if (err?.code === 11000 && String(err?.message || "").includes("bookingReference") && attempt < 2) {
            continue;
          }
          throw err;
        }
      }

      return res.json({ ok: true, data: { booking: created } });
    }

    // Legacy non-photography categories (Hotels, Venues, Catering, etc.): preserve existing flow cleanly
    let bookingAmount = item.price;
    if (req.body.amount !== undefined && Number(req.body.amount) >= 0) {
      bookingAmount = Number(req.body.amount);
    }

    // Prevent duplicate bookings from rapid double-clicks / repeated submissions (within 10s)
    const recentBooking = await Booking.findOne({
      user: req.user.id,
      item: item._id,
      eventDate: req.body.eventDate,
      amount: bookingAmount,
      createdAt: { $gte: new Date(Date.now() - 10000) },
    });
    if (recentBooking) {
      return res.json({ ok: true, data: { booking: recentBooking } });
    }

    const booking = await Booking.create({
      bookingReference: generateBookingReference("general"),
      bookingType: "general",
      user: req.user.id,
      item: item._id,
      vendor: item.vendor,
      name: req.body.name || req.user.name,
      email: req.body.email || req.user.email,
      phone: req.body.phone || req.user.phone,
      eventDate: req.body.eventDate,
      address: req.body.address,
      notes: req.body.notes,
      pricingBreakdown: {
        basePrice: bookingAmount,
        taxRatePercent: 0,
        taxAmount: 0,
        taxInclusive: true,
        discountAmount: 0,
        promoCode: "",
        totalPayable: bookingAmount,
      },
      amount: bookingAmount,
      status: "pending",
    });

    // If booking is free/paid at creation, send confirmation immediately.
    // For online checkouts, the official confirmation email and notifications are dispatched
    // upon successful payment verification in paymentController.js to prevent duplicate emails.
    if (booking.status === "paid" || booking.amount === 0) {
      sendMail({
        to: booking.email,
        subject: `FlipsAura — Booking Confirmed (${booking.bookingReference || `#${booking._id}`})`,
        html: bookingConfirmationHtml({
          name: booking.name,
          itemTitle: item.title,
          bookingId: booking._id,
          bookingReference: booking.bookingReference || "",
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
  } catch (err) {
    console.error("[Bookings] createBooking error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to create booking" });
  }
}

export async function getBooking(req, res) {
  if (!mongoose.Types.ObjectId.isValid(String(req.params.id || ""))) {
    return res.status(400).json({ ok: false, error: "Invalid booking ID" });
  }
  await dbConnect();
  const booking = await Booking.findById(req.params.id)
    .populate({
      path: "item",
      select: "title slug city state address images contactPhone contactEmail category photographyPackages",
      populate: { path: "category", select: "name slug" },
    })
    .populate("vendor", "name email phone vendorProfile")
    .lean();
  if (!booking) return res.status(404).json({ ok: false, error: "Not found" });

  if (
    req.user.role !== "admin" &&
    String(booking.user) !== req.user.id &&
    String(booking.vendor?._id || booking.vendor || "") !== req.user.id
  ) {
    return res.status(403).json({ ok: false, error: "Forbidden" });
  }

  res.json({ ok: true, data: { booking } });
}

export async function updateBooking(req, res) {
  const { id } = req.params;
  if (!id || !mongoose.Types.ObjectId.isValid(String(id))) {
    return res.status(400).json({ ok: false, error: "Invalid booking ID" });
  }

  await dbConnect();

  const role = String(req.user.role || "").toLowerCase();
  if (role !== "admin" && role !== "vendor") {
    return res.status(403).json({ ok: false, error: "Forbidden" });
  }

  if (role === "vendor") {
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

  const booking = await Booking.findById(id);
  if (!booking) return res.status(404).json({ ok: false, error: "Not found" });

  if (role !== "admin" && String(booking.vendor) !== req.user.id) {
    return res.status(403).json({ ok: false, error: "Forbidden" });
  }

  const allowedStatuses = ["pending", "paid", "confirmed", "cancelled", "completed"];
  const nextStatus = String(req.body?.status || "").trim().toLowerCase();
  if (!nextStatus || !allowedStatuses.includes(nextStatus)) {
    return res.status(400).json({ ok: false, error: "Valid target booking status is required" });
  }

  const currentStatus = String(booking.status || "pending").toLowerCase();
  if (nextStatus === currentStatus) {
    return res.json({ ok: true, data: { booking } });
  }

  // Payment status can ONLY change via verified Razorpay payment or webhook flow
  if (nextStatus === "paid") {
    return res.status(400).json({
      ok: false,
      error: "Manual transition to 'paid' is prohibited. Payment status is updated only after gateway verification.",
    });
  }

  const isPackageOrPhoto =
    booking.bookingType === "photography" ||
    booking.bookingType === "package" ||
    Boolean(booking.packageDetails?.packageKey);

  // Explicit transition matrix
  const ALLOWED_TRANSITIONS = {
    pending: isPackageOrPhoto
      ? ["cancelled"] // Unpaid photography/package bookings cannot bypass payment into confirmed/completed
      : ["confirmed", "completed", "cancelled"],
    paid: ["confirmed", "completed", "cancelled"],
    confirmed: ["completed", "cancelled"],
    completed: [],
    cancelled: [],
  };

  const validNext = ALLOWED_TRANSITIONS[currentStatus] || [];
  if (!validNext.includes(nextStatus)) {
    return res.status(400).json({
      ok: false,
      error: `Invalid booking status transition from '${currentStatus}' to '${nextStatus}'`,
    });
  }

  booking.status = nextStatus;
  await booking.save();

  res.json({ ok: true, data: { booking } });
}
