import crypto from "crypto";
import { z } from "zod";
import { dbConnect } from "../lib/db.js";
import Cart from "../models/Cart.js";
import CheckoutOrder from "../models/CheckoutOrder.js";
import Booking from "../models/Booking.js";
import {
  getRazorpay,
  isRazorpayConfigured,
  isRazorpayWebhookConfigured,
  verifyRazorpaySignature,
  verifyRazorpayWebhookSignature,
} from "../lib/razorpay.js";
import {
  computeCartTotals,
  isValidObjectId,
  validateAndPriceCartLine,
} from "../lib/servicePricing.js";
import {
  invalidateCustomerCartCache,
  invalidateCustomerDashboardCache,
  redisAcquireLock,
  redisReleaseLock,
} from "../lib/redis.js";
import { sendPaymentWhatsAppNotifications } from "../lib/whatsapp.js";
import {
  assertItemDateAvailable,
  isMusicSingerItem,
  syncItemBookedDates,
} from "../lib/musicAvailability.js";
import { checkRoomRangeAvailability } from "../lib/roomAvailability.js";
import {
  buildInitialTransaction,
  recordRemainingBookingPayment,
} from "../lib/hotelPaymentPolicy.js";

const CreateCheckoutOrderSchema = z
  .object({
    source: z.enum(["cart", "direct"]).default("cart"),
    couponCode: z.string().max(40).optional().default(""),
    idempotencyKey: z.string().max(120).optional().default(""),
    billingDetails: z.object({
      name: z.string().trim().min(2, "Full name is required").max(120),
      email: z.string().trim().email("Valid email address is required").max(160),
      phone: z.string().trim().min(8, "Valid phone number is required").max(24),
      address: z.string().trim().max(400).optional().default(""),
      notes: z.string().trim().max(800).optional().default(""),
    }),
    // Optional direct override (validated on backend against Item/Room models)
    items: z
      .array(
        z.object({
          itemId: z.string().min(1),
          roomId: z.string().optional().nullable(),
          packageKey: z.string().max(80).optional().default(""),
          quantity: z.coerce.number().int().min(1).max(10000).optional().default(1),
          serviceDate: z.string().min(10, "Please select a service date for every service").max(20),
          endDate: z.string().max(20).optional().default(""),
          paymentOption: z.enum(["default", "advance", "full"]).optional().default("default"),
          notes: z.string().max(600).optional().default(""),
        })
      )
      .optional(),
    // Optional per-cartItem date overrides supplied right before checkout
    dateOverrides: z.record(z.string(), z.string()).optional(),
    // Optional per-cartItem hotel payment option overrides ("advance" | "full")
    hotelPaymentOptions: z.record(z.string(), z.enum(["default", "advance", "full"])).optional(),
  })
  .strict();

const VerifyCheckoutSchema = z
  .object({
    checkoutOrderId: z.string().optional(),
    razorpay_order_id: z.string().min(4).max(120),
    razorpay_payment_id: z.string().min(4).max(120),
    razorpay_signature: z.string().regex(/^[0-9a-fA-F]{64}$/, "Invalid signature format"),
  })
  .strict();

const FailCheckoutSchema = z
  .object({
    checkoutOrderId: z.string().optional(),
    razorpay_order_id: z.string().optional(),
    reason: z.string().max(400).optional().default("Payment failed or cancelled by user"),
  })
  .strict();

/**
 * Shared atomic finalization after Razorpay signature/webhook is verified.
 * Idempotent: concurrent verify + webhook calls never produce duplicate bookings.
 */
async function finalizeCheckoutOrder({
  orderDoc,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature = "",
  viaWebhook = false,
}) {
  // Fast idempotency check
  if (orderDoc.status === "paid" && Array.isArray(orderDoc.bookings) && orderDoc.bookings.length > 0) {
    const existingBookings = await Booking.find({ _id: { $in: orderDoc.bookings } })
      .populate("item", "title images city state category")
      .populate("vendor", "name email phone vendorProfile.businessName")
      .lean();
    return { alreadyFinalized: true, order: orderDoc, bookings: existingBookings };
  }

  // Acquire distributed lock per Razorpay order ID to prevent race between verify & webhook
  const lockKey = `checkout:finalize:${String(orderDoc._id)}`;
  const lockToken = crypto.randomBytes(8).toString("hex");
  const acquired = await redisAcquireLock(lockKey, 20, lockToken);

  try {
    // Re-read inside lock
    const freshOrder = await CheckoutOrder.findById(orderDoc._id);
    if (!freshOrder) {
      throw new Error("Checkout order disappeared.");
    }
    if (freshOrder.status === "paid" && freshOrder.bookings?.length > 0) {
      const existingBookings = await Booking.find({ _id: { $in: freshOrder.bookings } })
        .populate("item", "title images city state category")
        .populate("vendor", "name email phone vendorProfile.businessName")
        .lean();
      return { alreadyFinalized: true, order: freshOrder, bookings: existingBookings };
    }

    const now = new Date();
    const totalSubtotal = Math.max(1, Number(freshOrder.fullSubtotal || freshOrder.subtotal || 0));
    const orderDiscount = Number(freshOrder.discountAmount || 0);

    // Re-verify schedule availability across categories inside distributed lock before creating bookings
    for (const line of freshOrder.items) {
      if (line.itemType === "room" && line.room) {
        const roomAvail = await checkRoomRangeAvailability({
          roomId: line.room,
          hotelId: line.item,
          checkIn: line.serviceDate,
          checkOut: line.endDate,
          userId: freshOrder.user,
          requireCheckOut: false,
          allowSingleNightFallback: true,
        });
        if (!roomAvail.ok || !roomAvail.available) {
          const err = new Error(roomAvail.error || "Selected hotel room is no longer available.");
          err.status = roomAvail.status || 409;
          throw err;
        }
      } else {
        const requireDate = isMusicSingerItem({ categorySlug: line.categorySlug });
        if (requireDate || line.serviceDate) {
          const avail = await assertItemDateAvailable(line.item, line.serviceDate, {
            requireDate,
            allowMultipleRooms: line.itemType === "room",
          });
          if (!avail.ok) {
            const err = new Error(avail.error);
            err.status = avail.status || 409;
            throw err;
          }
        }
      }
    }

    // Create one individual vendor Booking per service line
    const createdBookings = [];
    for (const line of freshOrder.items) {
      let netAmount = 0;
      let advancePaid = 0;
      let remainingDue = 0;
      let paymentModeApplied = "full";
      let policySnapshot = { mode: "full", advanceType: "percentage", advanceValue: 100 };

      if (Number(line.advanceAmount || 0) > 0 || Number(line.remainingAmount || 0) > 0) {
        advancePaid = Math.max(1, Math.round(Number(line.advanceAmount || 0)));
        remainingDue = Math.max(0, Math.round(Number(line.remainingAmount || 0)));
        netAmount = Math.max(1, advancePaid + remainingDue);
        paymentModeApplied = line.paymentMode || (remainingDue > 0 ? "advance" : "full");
        policySnapshot = line.paymentPolicySnapshot || policySnapshot;
      } else {
        const ratio = Number(line.lineTotal || 0) / totalSubtotal;
        const lineDiscount = orderDiscount > 0 ? Math.round(orderDiscount * ratio) : 0;
        netAmount = Math.max(1, Math.round(Number(line.lineTotal || 0) - lineDiscount));
        advancePaid = netAmount;
        remainingDue = 0;
      }

      const isPartial = remainingDue > 0;
      const initialTx = buildInitialTransaction({
        booking: { remainingAmount: remainingDue },
        paidAmount: advancePaid,
        provider: "razorpay",
        orderId: razorpayOrderId,
        paymentId: razorpayPaymentId,
        signature: razorpaySignature || freshOrder.razorpaySignature || "",
        paidAt: now,
        notes: isPartial
          ? `Hotel advance payment verified (INR ${advancePaid} of INR ${netAmount})`
          : `Order ${freshOrder.receipt} payment verified`,
      });

      const noteSegments = [];
      if (line.packageName) noteSegments.push(`Package: ${line.packageName}`);
      if (Number(line.quantity) > 1) noteSegments.push(`Qty: ${line.quantity}`);
      if (line.endDate) noteSegments.push(`End Date: ${line.endDate}`);
      if (line.notes) noteSegments.push(line.notes);
      if (freshOrder.billingDetails?.notes) noteSegments.push(`Order Note: ${freshOrder.billingDetails.notes}`);

      const booking = await Booking.create({
        user: freshOrder.user,
        item: line.item,
        room: line.room || null,
        vendor: line.vendor || null,
        checkoutOrder: freshOrder._id,
        name: freshOrder.billingDetails?.name || "",
        email: freshOrder.billingDetails?.email || "",
        phone: freshOrder.billingDetails?.phone || "",
        eventDate: line.serviceDate || "",
        endDate: line.endDate || "",
        address: freshOrder.billingDetails?.address || "",
        notes: noteSegments.join(" • "),
        categorySlug: line.categorySlug || "",
        packageKey: line.packageKey || "",
        packageName: line.packageName || "",
        quantity: line.quantity || 1,
        unitPrice: line.unitPrice || netAmount,
        amount: netAmount,
        totalAmount: netAmount,
        advanceAmount: advancePaid,
        remainingAmount: remainingDue,
        amountPaid: advancePaid,
        paymentModeApplied,
        hotelPaymentPolicySnapshot: policySnapshot,
        remainingPaymentMethod: "none",
        remainingPaymentStatus: isPartial ? "not_due" : "none",
        paymentTransactions: [initialTx],
        currency: freshOrder.currency || "INR",
        status: "paid",
        paymentStatus: isPartial ? "partially_paid" : "paid",
        payment: {
          provider: "razorpay",
          orderId: razorpayOrderId,
          paymentId: razorpayPaymentId,
          signature: razorpaySignature || freshOrder.razorpaySignature || "",
          paidAt: now,
        },
        statusHistory: [
          {
            status: "pending",
            label: "Booking Placed",
            note: `Order ${freshOrder.receipt} initiated`,
            updatedBy: freshOrder.user,
            updatedByRole: "customer",
            timestamp: freshOrder.createdAt || now,
          },
          {
            status: "paid",
            label: viaWebhook
              ? isPartial
                ? "Advance Confirmed (Webhook)"
                : "Payment Confirmed (Webhook)"
              : isPartial
              ? "Advance Payment Verified"
              : "Payment Verified",
            note: isPartial
              ? `Advance of INR ${advancePaid} verified (${razorpayPaymentId}). Remaining INR ${remainingDue} due after checkout.`
              : `Razorpay payment ${razorpayPaymentId} verified`,
            updatedBy: freshOrder.user,
            updatedByRole: "system",
            timestamp: now,
          },
        ],
      });

      createdBookings.push(booking);
    }

    freshOrder.status = "paid";
    freshOrder.razorpayOrderId = razorpayOrderId;
    freshOrder.razorpayPaymentId = razorpayPaymentId;
    if (razorpaySignature) freshOrder.razorpaySignature = razorpaySignature;
    freshOrder.paidAt = now;
    if (viaWebhook) freshOrder.webhookVerifiedAt = now;
    freshOrder.bookings = createdBookings.map((b) => b._id);
    await freshOrder.save();

    // Remove ONLY the purchased items from customer's cart
    const cart = await Cart.findOne({ user: freshOrder.user });
    if (cart && cart.items.length > 0) {
      const purchasedSignatures = new Set(
        freshOrder.items.map(
          (i) => `${String(i.item)}|${String(i.room || "")}|${String(i.packageKey || "")}|${String(i.serviceDate || "")}`
        )
      );
      const purchasedIds = new Set((freshOrder.cartItemIds || []).map(String));

      cart.items = cart.items.filter((ci) => {
        if (purchasedIds.has(String(ci._id))) return false;
        const sig = `${String(ci.item)}|${String(ci.room || "")}|${String(ci.packageKey || "")}|${String(
          ci.serviceDate || ""
        )}`;
        return !purchasedSignatures.has(sig);
      });

      if (cart.items.length === 0) {
        cart.couponCode = "";
      }
      const nextTotals = computeCartTotals(cart.items, cart.couponCode);
      cart.subtotal = nextTotals.subtotal;
      cart.discountAmount = nextTotals.discountAmount;
      cart.platformFee = nextTotals.platformFee;
      cart.gstAmount = nextTotals.gstAmount;
      cart.totalAmount = nextTotals.totalAmount;
      cart.lastSyncedAt = new Date();
      await cart.save();
    }

    await Promise.all([
      invalidateCustomerCartCache(freshOrder.user),
      invalidateCustomerDashboardCache(freshOrder.user),
      ...freshOrder.items.map((line) => syncItemBookedDates(line.item)),
    ]);

    // Dispatch async WhatsApp/vendor/admin notifications without blocking response
    for (const b of createdBookings) {
      sendPaymentWhatsAppNotifications(b._id).catch((err) => {
        console.error("[MultiCheckout WhatsApp]", err?.message);
      });
    }

    const hydratedBookings = await Booking.find({ _id: { $in: createdBookings.map((b) => b._id) } })
      .populate("item", "title images city state category")
      .populate("vendor", "name email phone vendorProfile.businessName")
      .lean();

    return {
      alreadyFinalized: false,
      order: freshOrder,
      bookings: hydratedBookings,
    };
  } finally {
    if (acquired) {
      await redisReleaseLock(lockKey, lockToken).catch(() => {});
    }
  }
}

export async function createCartCheckoutOrder(req, res) {
  try {
    await dbConnect();
    const parsed = CreateCheckoutOrderSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues?.[0]?.message || "Invalid checkout payload.",
      });
    }

    if (!isRazorpayConfigured()) {
      return res.status(503).json({
        ok: false,
        error: "Razorpay payment gateway is not configured on the server.",
      });
    }

    const userId = String(req.user.id);
    const {
      source,
      couponCode,
      idempotencyKey,
      billingDetails,
      items: directItems,
      dateOverrides,
      hotelPaymentOptions,
    } = parsed.data;

    // Idempotency return for unfinalized order created recently with same key
    if (idempotencyKey) {
      const existing = await CheckoutOrder.findOne({
        user: userId,
        idempotencyKey,
        status: { $in: ["created", "attempted"] },
      }).lean();
      if (existing && existing.razorpayOrderId) {
        return res.json({
          ok: true,
          data: {
            checkoutOrderId: String(existing._id),
            orderId: existing.razorpayOrderId,
            amount: Math.round(existing.totalAmount * 100),
            currency: existing.currency || "INR",
            keyId: process.env.RAZORPAY_KEY_ID,
            summary: {
              subtotal: existing.subtotal,
              fullSubtotal: existing.fullSubtotal || existing.subtotal,
              discountAmount: existing.discountAmount,
              platformFee: existing.platformFee,
              gstAmount: existing.gstAmount,
              totalAmount: existing.totalAmount,
              remainingTotalAmount: existing.remainingTotalAmount || 0,
              itemsCount: existing.items.length,
            },
          },
        });
      }
    }

    let candidateLines = [];
    let cartDoc = null;
    const cartItemIds = [];

    if (source === "cart") {
      cartDoc = await Cart.findOne({ user: userId });
      if (!cartDoc || cartDoc.items.length === 0) {
        return res.status(400).json({
          ok: false,
          error: "Your cart is empty. Add services before proceeding to checkout.",
        });
      }

      for (const ci of cartDoc.items) {
        cartItemIds.push(String(ci._id));
        const overrideDate = dateOverrides?.[String(ci._id)] || ci.serviceDate || "";
        if (!overrideDate) {
          return res.status(400).json({
            ok: false,
            error: `Please select a service date for "${ci.titleSnapshot || "your service"}" before paying.`,
          });
        }
        candidateLines.push({
          itemId: String(ci.item),
          roomId: ci.room ? String(ci.room) : null,
          packageKey: ci.packageKey || "",
          quantity: ci.quantity || 1,
          serviceDate: overrideDate,
          endDate: ci.endDate || "",
          paymentOption: hotelPaymentOptions?.[String(ci._id)] || ci.paymentOption || "default",
          notes: ci.notes || "",
        });
      }
    } else {
      if (!directItems || directItems.length === 0) {
        return res.status(400).json({ ok: false, error: "At least one service is required for checkout." });
      }
      candidateLines = directItems;
    }

    // Revalidate ALL prices & availability authoritatively from DB
    const validatedItems = [];
    for (const line of candidateLines) {
      const check = await validateAndPriceCartLine({
        ...line,
        checkAvailability: true,
      });
      if (!check.ok) {
        return res.status(check.status || 400).json({
          ok: false,
          error: check.error,
        });
      }
      validatedItems.push({
        item: check.line.item,
        room: check.line.room,
        itemType: check.line.itemType,
        vendor: check.line.vendor,
        vendorName: check.line.vendorNameSnapshot,
        categorySlug: check.line.categorySlug,
        categoryName: check.line.categoryName,
        title: check.line.titleSnapshot,
        image: check.line.imageSnapshot,
        packageKey: check.line.packageKey,
        packageName: check.line.packageName,
        quantity: check.line.quantity,
        serviceDate: check.line.serviceDate,
        endDate: check.line.endDate,
        unitPrice: check.line.unitPrice,
        lineTotal: check.line.lineTotal,
        fullLineTotal: check.line.lineTotal,
        paymentOption: check.line.paymentOption || "default",
        paymentMode: check.line.paymentMode || "full",
        advanceAmount: check.line.advanceAmount,
        remainingAmount: check.line.remainingAmount,
        paymentPolicySnapshot: check.line.paymentPolicy,
        notes: check.line.notes,
      });
    }

    // Also update any selected dates / payment options back to Cart if provided
    if (cartDoc && (dateOverrides || hotelPaymentOptions)) {
      let dirty = false;
      for (const ci of cartDoc.items) {
        const d = dateOverrides?.[String(ci._id)];
        if (d && d !== ci.serviceDate) {
          ci.serviceDate = d;
          dirty = true;
        }
        const po = hotelPaymentOptions?.[String(ci._id)];
        if (po && po !== ci.paymentOption) {
          ci.paymentOption = po;
          dirty = true;
        }
      }
      if (dirty) await cartDoc.save();
    }

    const effectiveCoupon = couponCode || cartDoc?.couponCode || "";
    const totals = computeCartTotals(
      validatedItems.map((vi) => ({
        ...vi,
        hotelPaymentConfig: vi.paymentPolicySnapshot,
      })),
      effectiveCoupon
    );

    // Sync final post-discount hotel advance / remaining breakdown onto order lines
    totals.lineBreakdowns?.forEach((bd, idx) => {
      if (validatedItems[idx]) {
        validatedItems[idx].fullLineTotal = bd.grossTotal;
        validatedItems[idx].advanceAmount = bd.advanceAmount;
        validatedItems[idx].remainingAmount = bd.remainingAmount;
        validatedItems[idx].paymentOption = bd.requestedOption;
        validatedItems[idx].paymentMode = bd.paymentModeApplied;
        validatedItems[idx].paymentPolicySnapshot = bd.policy;
      }
    });

    if (totals.totalAmount <= 0) {
      return res.status(400).json({
        ok: false,
        error: "Payable total must be greater than ₹0.",
      });
    }

    const receipt = `BP-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const checkoutOrder = await CheckoutOrder.create({
      receipt,
      user: userId,
      idempotencyKey: idempotencyKey || "",
      items: validatedItems,
      subtotal: totals.subtotal,
      fullSubtotal: totals.fullSubtotal,
      platformFee: totals.platformFee,
      gstAmount: totals.gstAmount,
      discountAmount: totals.discountAmount,
      totalAmount: totals.totalAmount,
      remainingTotalAmount: totals.remainingTotalAmount,
      couponCode: totals.couponCode,
      currency: "INR",
      billingDetails,
      cartItemIds,
      status: "created",
    });

    const rz = getRazorpay();
    const amountPaise = Math.round(totals.totalAmount * 100);
    const rzOrder = await rz.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt,
      notes: {
        checkoutOrderId: String(checkoutOrder._id),
        userId,
        itemsCount: String(validatedItems.length),
      },
    });

    checkoutOrder.razorpayOrderId = rzOrder.id;
    await checkoutOrder.save();

    return res.status(201).json({
      ok: true,
      data: {
        checkoutOrderId: String(checkoutOrder._id),
        orderId: rzOrder.id,
        amount: rzOrder.amount,
        currency: rzOrder.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
        receipt,
        summary: {
          subtotal: totals.subtotal,
          fullSubtotal: totals.fullSubtotal,
          discountAmount: totals.discountAmount,
          platformFee: totals.platformFee,
          gstAmount: totals.gstAmount,
          totalAmount: totals.totalAmount,
          remainingTotalAmount: totals.remainingTotalAmount,
          itemsCount: validatedItems.length,
        },
      },
    });
  } catch (err) {
    console.error("createCartCheckoutOrder error:", err);
    return res.status(500).json({ ok: false, error: err?.message || "Failed to initialize Razorpay checkout." });
  }
}

export async function verifyCartCheckoutPayment(req, res) {
  try {
    await dbConnect();
    const parsed = VerifyCheckoutSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues?.[0]?.message || "Invalid payment verification payload.",
      });
    }

    const { checkoutOrderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;
    const userId = String(req.user.id);

    const isValidSig = verifyRazorpaySignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });
    if (!isValidSig) {
      return res.status(400).json({ ok: false, error: "Invalid payment signature. Verification failed." });
    }

    const query = checkoutOrderId && isValidObjectId(checkoutOrderId)
      ? { _id: checkoutOrderId }
      : { razorpayOrderId: razorpay_order_id };

    const orderDoc = await CheckoutOrder.findOne(query);
    if (!orderDoc) {
      return res.status(404).json({ ok: false, error: "Checkout order not found." });
    }

    if (String(orderDoc.user) !== userId && String(req.user.role || "").toLowerCase() !== "admin") {
      return res.status(403).json({ ok: false, error: "Unauthorized checkout verification attempt." });
    }

    if (orderDoc.razorpayOrderId && orderDoc.razorpayOrderId !== razorpay_order_id) {
      return res.status(400).json({ ok: false, error: "Razorpay order ID mismatch." });
    }

    const result = await finalizeCheckoutOrder({
      orderDoc,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      viaWebhook: false,
    });

    return res.json({
      ok: true,
      alreadyFinalized: result.alreadyFinalized,
      data: {
        checkoutOrder: {
          _id: String(result.order._id),
          receipt: result.order.receipt,
          status: result.order.status,
          totalAmount: result.order.totalAmount,
          subtotal: result.order.subtotal,
          discountAmount: result.order.discountAmount,
          paidAt: result.order.paidAt,
          razorpayOrderId: result.order.razorpayOrderId,
          razorpayPaymentId: result.order.razorpayPaymentId,
        },
        bookings: result.bookings,
      },
    });
  } catch (err) {
    console.error("verifyCartCheckoutPayment error:", err);
    return res.status(err.status || 500).json({ ok: false, error: err.status ? err.message : "Payment verification failed." });
  }
}

export async function failCartCheckoutPayment(req, res) {
  try {
    await dbConnect();
    const parsed = FailCheckoutSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: "Invalid failure report." });
    }

    const userId = String(req.user.id);
    const { checkoutOrderId, razorpay_order_id, reason } = parsed.data;
    const query = checkoutOrderId && isValidObjectId(checkoutOrderId)
      ? { _id: checkoutOrderId }
      : razorpay_order_id
      ? { razorpayOrderId: razorpay_order_id }
      : null;

    if (!query) {
      return res.status(400).json({ ok: false, error: "Order identifier is required." });
    }

    const orderDoc = await CheckoutOrder.findOne(query);
    if (!orderDoc) {
      return res.status(404).json({ ok: false, error: "Order not found." });
    }

    if (String(orderDoc.user) !== userId && String(req.user.role || "").toLowerCase() !== "admin") {
      return res.status(403).json({ ok: false, error: "Forbidden." });
    }

    // Never overwrite a paid order and NEVER clear the cart on failure
    if (orderDoc.status !== "paid") {
      orderDoc.status = "failed";
      orderDoc.failureReason = reason || "Payment failed";
      await orderDoc.save();
    }

    return res.json({
      ok: true,
      message: "Payment failure recorded. Your cart items have been preserved.",
      data: { status: orderDoc.status },
    });
  } catch (err) {
    console.error("failCartCheckoutPayment error:", err);
    return res.status(500).json({ ok: false, error: "Could not record payment failure." });
  }
}

export async function getCheckoutOrderSummary(req, res) {
  try {
    await dbConnect();
    const { orderId } = req.params;
    const userId = String(req.user.id);
    const isAdmin = String(req.user.role || "").toLowerCase() === "admin";

    const query = isValidObjectId(orderId) ? { _id: orderId } : { razorpayOrderId: orderId };
    const orderDoc = await CheckoutOrder.findOne(query)
      .populate({
        path: "bookings",
        populate: [
          { path: "item", select: "title images city state category" },
          { path: "vendor", select: "name email phone vendorProfile.businessName" },
        ],
      })
      .lean();

    if (!orderDoc) {
      return res.status(404).json({ ok: false, error: "Checkout order not found." });
    }

    if (!isAdmin && String(orderDoc.user) !== userId) {
      return res.status(403).json({ ok: false, error: "You are not authorized to view this order." });
    }

    return res.json({ ok: true, data: { order: orderDoc } });
  } catch (err) {
    console.error("getCheckoutOrderSummary error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load order summary." });
  }
}

/**
 * Raw-body Razorpay webhook for cart multi-service checkout orders.
 * Mounted BEFORE express.json() in Backend/index.js.
 */
export async function handleCheckoutRazorpayWebhook(req, res) {
  try {
    if (!isRazorpayWebhookConfigured()) {
      return res.status(503).json({ ok: false, error: "Webhook secret not configured." });
    }

    const signature = req.headers["x-razorpay-signature"];
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}));

    if (!verifyRazorpayWebhookSignature({ rawBody, signature })) {
      return res.status(400).json({ ok: false, error: "Invalid webhook signature." });
    }

    const event = JSON.parse(rawBody.toString("utf8"));
    const eventType = String(event?.event || "");
    const paymentEntity = event?.payload?.payment?.entity;
    const orderEntity = event?.payload?.order?.entity;
    const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id;
    const razorpayPaymentId = paymentEntity?.id || "";

    if (!razorpayOrderId) {
      return res.json({ ok: true, ignored: true });
    }

    await dbConnect();
    const orderDoc = await CheckoutOrder.findOne({ razorpayOrderId });
    if (!orderDoc) {
      // Check if this order belongs to a Hotel remaining-balance online payment
      const remBooking = await Booking.findOne({ remainingPaymentOrderId: razorpayOrderId });
      if (remBooking) {
        if (eventType === "payment.captured" || eventType === "order.paid") {
          await recordRemainingBookingPayment({
            bookingId: remBooking._id,
            amountPaidNow: paymentEntity?.amount ? paymentEntity.amount / 100 : null,
            method: "online",
            provider: "razorpay",
            orderId: razorpayOrderId,
            paymentId: razorpayPaymentId || `wh_rem_${Date.now()}`,
          });
          await invalidateCustomerDashboardCache(remBooking.user);
        }
        return res.json({ ok: true, handled: true, remaining: true });
      }

      // May belong to single-booking flow (/api/payment/create-order) or invitations — handle gracefully
      const booking = await Booking.findOne({ "payment.orderId": razorpayOrderId });
      if (booking && (eventType === "payment.captured" || eventType === "order.paid")) {
        if (!["paid", "partially_paid"].includes(booking.paymentStatus)) {
          const totalVal = Math.max(0, Math.round(Number(booking.totalAmount || booking.amount || 0)));
          const remainingDue = Math.max(0, Math.round(Number(booking.remainingAmount || 0)));
          const paidNow =
            booking.advanceAmount > 0 && booking.paymentModeApplied === "advance"
              ? Math.round(booking.advanceAmount)
              : totalVal;
          const isPartial = remainingDue > 0;
          const paidAt = new Date();

          booking.status = "paid";
          booking.totalAmount = totalVal;
          booking.amountPaid = paidNow;
          booking.paymentStatus = isPartial ? "partially_paid" : "paid";
          booking.remainingPaymentStatus = isPartial ? "not_due" : "none";
          booking.payment = {
            ...booking.payment,
            paymentId: razorpayPaymentId || booking.payment?.paymentId,
            paidAt,
          };
          if (!Array.isArray(booking.paymentTransactions) || booking.paymentTransactions.length === 0) {
            booking.paymentTransactions = [
              buildInitialTransaction({
                booking: { remainingAmount: remainingDue },
                paidAmount: paidNow,
                provider: "razorpay",
                orderId: razorpayOrderId,
                paymentId: razorpayPaymentId || booking.payment?.paymentId || "",
                paidAt,
              }),
            ];
          }
          booking.statusHistory = booking.statusHistory || [];
          booking.statusHistory.push({
            status: "paid",
            label: isPartial ? "Advance Confirmed (Webhook)" : "Payment Confirmed (Webhook)",
            note: isPartial
              ? `Advance of INR ${paidNow} verified. Remaining INR ${remainingDue} due after checkout.`
              : `Razorpay payment verified`,
            updatedByRole: "system",
            timestamp: paidAt,
          });
          await booking.save();
          await syncItemBookedDates(booking.item);
          await invalidateCustomerDashboardCache(booking.user);
        }
      } else if (
        booking &&
        eventType === "payment.failed" &&
        !["paid", "partially_paid"].includes(booking.paymentStatus)
      ) {
        booking.status = "failed";
        booking.paymentStatus = "failed";
        booking.payment = {
          ...booking.payment,
          failureReason: paymentEntity?.error_description || "Payment failed",
        };
        await booking.save();
      }
      return res.json({ ok: true, handled: Boolean(booking) });
    }

    if (eventType === "payment.captured" || eventType === "order.paid") {
      await finalizeCheckoutOrder({
        orderDoc,
        razorpayOrderId,
        razorpayPaymentId: razorpayPaymentId || `wh_${Date.now()}`,
        viaWebhook: true,
      });
    } else if (eventType === "payment.failed" && orderDoc.status !== "paid") {
      orderDoc.status = "failed";
      orderDoc.failureReason = paymentEntity?.error_description || "Payment failed via webhook";
      await orderDoc.save();
    }

    return res.json({ ok: true });
  } catch (err) {
    console.error("handleCheckoutRazorpayWebhook error:", err);
    return res.status(500).json({ ok: false, error: "Webhook processing failed." });
  }
}
