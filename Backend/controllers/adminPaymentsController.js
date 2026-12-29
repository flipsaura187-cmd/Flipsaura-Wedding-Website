import { dbConnect } from "../lib/db.js";
import CheckoutOrder from "../models/CheckoutOrder.js";
import Booking from "../models/Booking.js";
import InvitationPayment from "../models/InvitationPayment.js";
import VehicleBooking from "../models/VehicleBooking.js";
import Registration from "../models/Registration.js";

function normalizeStatus(rawStatus = "", paymentFlag = "") {
  const s = String(rawStatus || "").trim().toLowerCase();
  const p = String(paymentFlag || "").trim().toLowerCase();

  if (s === "refunded" || p === "refunded") return "refunded";
  if (s === "paid" || p === "paid") return "paid";
  if (s === "failed" || p === "failed") return "failed";
  return "pending";
}

function buildUserInfo(userDoc, fallback = {}) {
  if (userDoc && typeof userDoc === "object" && userDoc._id) {
    return {
      id: String(userDoc._id),
      name: userDoc.name || fallback.name || "Customer",
      email: userDoc.email || fallback.email || "",
      phone: userDoc.phone || fallback.phone || "",
    };
  }
  return {
    id: userDoc ? String(userDoc) : "",
    name: fallback.name || "Customer",
    email: fallback.email || "",
    phone: fallback.phone || "",
  };
}

/**
 * Computes authoritative total real revenue (in INR) across all completed payments
 * from service checkouts, direct bookings, digital invitations, vehicle bookings, and events.
 * Uses database-level aggregation with no row cap so totals stay exact at any scale.
 */
export async function calculateTotalRealRevenue() {
  await dbConnect();

  const [checkoutAgg, bookingAgg, cartRemainingAgg, invitationAgg, vehicleAgg, eventAgg] = await Promise.all([
    CheckoutOrder.aggregate([
      { $match: { status: "paid" } },
      { $group: { _id: null, total: { $sum: { $ifNull: ["$totalAmount", 0] } } } },
    ]),
    // Also treat partially_paid Hotel bookings as paid advance in ledger summary
    Booking.aggregate([
      {
        $match: {
          checkoutOrder: null,
          $or: [{ paymentStatus: { $in: ["paid", "partially_paid"] } }, { status: "paid" }],
        },
      },
      {
        $group: {
          _id: null,
          total: {
            $sum: {
              $cond: [
                { $gt: ["$amountPaid", 0] },
                "$amountPaid",
                { $ifNull: ["$amount", 0] },
              ],
            },
          },
        },
      },
    ]),
    Booking.aggregate([
      { $match: { checkoutOrder: { $ne: null }, "paymentTransactions.type": "remaining" } },
      { $unwind: "$paymentTransactions" },
      {
        $match: {
          "paymentTransactions.type": "remaining",
          "paymentTransactions.status": "paid",
        },
      },
      { $group: { _id: null, total: { $sum: { $ifNull: ["$paymentTransactions.amount", 0] } } } },
    ]),
    InvitationPayment.aggregate([
      { $match: { status: { $in: ["PAID", "paid"] } } },
      { $group: { _id: null, total: { $sum: { $ifNull: ["$amountInr", 0] } } } },
    ]),
    VehicleBooking.aggregate([
      { $match: { paymentStatus: { $in: ["paid", "PAID"] } } },
      {
        $group: {
          _id: null,
          total: {
            $sum: {
              $cond: [
                { $gt: ["$priceBreakdown.quotedAmount", 0] },
                "$priceBreakdown.quotedAmount",
                { $ifNull: ["$priceBreakdown.totalAmount", 0] },
              ],
            },
          },
        },
      },
    ]),
    Registration.aggregate([
      { $match: { paymentStatus: { $in: ["PAID", "paid"] } } },
      { $group: { _id: null, total: { $sum: { $ifNull: ["$amount", 0] } } } },
    ]),
  ]);

  return (
    Number(checkoutAgg[0]?.total || 0) +
    Number(bookingAgg[0]?.total || 0) +
    Number(cartRemainingAgg[0]?.total || 0) +
    Number(invitationAgg[0]?.total || 0) +
    Number(vehicleAgg[0]?.total || 0) +
    Number(eventAgg[0]?.total || 0)
  );
}

/**
 * GET /api/admin/payments
 * Admin-only consolidated ledger of all customer Razorpay & booking payments across
 * service checkouts, direct bookings, digital invitations, vehicle bookings, and events.
 */
export async function getAdminPayments(req, res) {
  try {
    await dbConnect();

    const sourceFilter = String(req.query.source || "all").trim().toLowerCase();
    const statusFilter = String(req.query.status || "all").trim().toLowerCase();
    const searchQuery = String(req.query.q || "").trim().toLowerCase();

    const [checkoutOrders, directBookings, invitationPayments, vehicleBookings, eventRegistrations] =
      await Promise.all([
        CheckoutOrder.find({})
          .populate("user", "name email phone")
          .sort({ createdAt: -1 })
          .limit(300)
          .lean(),
        Booking.find({
          checkoutOrder: null,
          $or: [
            { "payment.orderId": { $exists: true, $ne: "" } },
            { "payment.paymentId": { $exists: true, $ne: "" } },
            { paymentStatus: { $in: ["paid", "partially_paid", "failed", "refunded", "pending"] } },
            { status: "paid" },
          ],
        })
          .populate("user", "name email phone")
          .populate("vendor", "name email phone vendorProfile.businessName")
          .populate("item", "title category")
          .sort({ createdAt: -1 })
          .limit(300)
          .lean(),
        InvitationPayment.find({})
          .populate("owner", "name email phone")
          .populate("invitation", "slug status content.brideName content.groomName")
          .populate("package", "name code priceInr")
          .sort({ createdAt: -1 })
          .limit(300)
          .lean(),
        VehicleBooking.find({
          $or: [
            { "payment.orderId": { $exists: true, $ne: "" } },
            { "payment.paymentId": { $exists: true, $ne: "" } },
            { paymentStatus: { $in: ["paid", "refunded"] } },
          ],
        })
          .populate("customer", "name email phone")
          .populate("owner", "name email phone vendorProfile.businessName")
          .populate("vehicle", "name brand model city")
          .sort({ createdAt: -1 })
          .limit(300)
          .lean(),
        Registration.find({
          $or: [
            { "payment.orderId": { $exists: true, $ne: "" } },
            { "payment.paymentId": { $exists: true, $ne: "" } },
            { paymentStatus: { $in: ["PAID", "FAILED", "PENDING"] } },
          ],
        })
          .sort({ createdAt: -1 })
          .limit(300)
          .lean(),
      ]);

    const allPayments = [];

    for (const ord of checkoutOrders) {
      const items = Array.isArray(ord.items) ? ord.items : [];
      const titles = items.map((i) => i.title).filter(Boolean);
      const vendors = Array.from(new Set(items.map((i) => i.vendorName).filter(Boolean)));
      const normalizedStatus = normalizeStatus(ord.status);

      allPayments.push({
        id: String(ord._id),
        source: "checkout_order",
        sourceLabel: "Service Checkout",
        receipt: ord.receipt || `ORD-${String(ord._id).slice(-6).toUpperCase()}`,
        transactionId: ord.razorpayPaymentId || ord.razorpayOrderId || ord.receipt || String(ord._id),
        orderId: ord.razorpayOrderId || "",
        paymentId: ord.razorpayPaymentId || "",
        customer: buildUserInfo(ord.user, ord.billingDetails || {}),
        vendorNames: vendors,
        title: titles.length > 0 ? titles.join(", ") : "Wedding Service Order",
        subtitle:
          items.length > 1
            ? `${items.length} services${ord.couponCode ? ` • Coupon: ${ord.couponCode}` : ""}`
            : items[0]?.packageName || items[0]?.categoryName || (ord.couponCode ? `Coupon: ${ord.couponCode}` : "Checkout Order"),
        subtotal: Number(ord.subtotal || ord.totalAmount || 0),
        discountAmount: Number(ord.discountAmount || 0),
        platformFee: Number(ord.platformFee || 0),
        amount: Number(ord.totalAmount || 0),
        currency: ord.currency || "INR",
        rawStatus: ord.status || "created",
        status: normalizedStatus,
        failureReason: ord.failureReason || "",
        paymentDate: ord.paidAt || ord.updatedAt || ord.createdAt,
        createdAt: ord.createdAt,
        itemsBreakdown: items.map((it) => ({
          title: it.title,
          packageName: it.packageName || "",
          vendorName: it.vendorName || "",
          serviceDate: it.serviceDate || "",
          quantity: it.quantity || 1,
          amount: Number(it.lineTotal || it.unitPrice || 0),
        })),
      });
    }

    for (const b of directBookings) {
      const isPartial = b.paymentStatus === "partially_paid";
      const normalizedStatus = isPartial ? "paid" : normalizeStatus(b.status, b.paymentStatus);
      const vendorDisplay =
        b.vendor?.vendorProfile?.businessName || b.vendor?.name || "";
      const collectedAmount = Number(b.amountPaid || 0) > 0 ? Number(b.amountPaid) : Number(b.amount || 0);

      allPayments.push({
        id: String(b._id),
        source: "booking",
        sourceLabel: isPartial ? "Hotel Advance Booking" : "Direct Booking",
        receipt: `BK-${String(b._id).slice(-8).toUpperCase()}`,
        transactionId:
          b.payment?.paymentId || b.payment?.orderId || `BK-${String(b._id).slice(-6).toUpperCase()}`,
        orderId: b.payment?.orderId || "",
        paymentId: b.payment?.paymentId || "",
        customer: buildUserInfo(b.user, { name: b.name, email: b.email, phone: b.phone }),
        vendorNames: vendorDisplay ? [vendorDisplay] : [],
        title: b.item?.title || "Wedding Service",
        subtitle: [
          b.packageName,
          b.eventDate ? `Event: ${b.eventDate}` : "",
          isPartial && Number(b.remainingAmount || 0) > 0
            ? `Partially Paid • Remaining ₹${Number(b.remainingAmount).toLocaleString("en-IN")}`
            : "",
        ]
          .filter(Boolean)
          .join(" • "),
        subtotal: Number(b.totalAmount || b.amount || 0),
        discountAmount: 0,
        platformFee: Number(b.platformFee || 0),
        amount: collectedAmount,
        currency: b.currency || "INR",
        rawStatus: b.paymentStatus || b.status || "pending",
        status: normalizedStatus,
        failureReason: b.payment?.failureReason || "",
        paymentDate: b.payment?.paidAt || b.createdAt,
        createdAt: b.createdAt,
        itemsBreakdown: [
          {
            title: b.item?.title || "Wedding Service",
            packageName: b.packageName || "",
            vendorName: vendorDisplay,
            serviceDate: b.eventDate || "",
            quantity: b.quantity || 1,
            amount: Number(b.amount || 0),
          },
        ],
      });
    }

    for (const invPay of invitationPayments) {
      const normalizedStatus = normalizeStatus(invPay.status);
      const bride = invPay.invitation?.content?.brideName || "";
      const groom = invPay.invitation?.content?.groomName || "";
      const couple = [groom, bride].filter(Boolean).join(" & ");
      const pkgLabel = invPay.package?.name || invPay.targetPackageCode || "Basic";
      const slug = invPay.invitation?.slug || invPay.requestedSlug || "";

      allPayments.push({
        id: String(invPay._id),
        source: "invitation",
        sourceLabel: "Digital Invitation",
        receipt: `INV-${String(invPay._id).slice(-8).toUpperCase()}`,
        transactionId:
          invPay.razorpayPaymentId ||
          invPay.razorpayOrderId ||
          `INV-${String(invPay._id).slice(-6).toUpperCase()}`,
        orderId: invPay.razorpayOrderId || "",
        paymentId: invPay.razorpayPaymentId || "",
        customer: buildUserInfo(invPay.owner),
        vendorNames: ["Beplanr Digital Atelier"],
        title: couple ? `Digital Invitation: ${couple}` : `Digital Invitation (${pkgLabel})`,
        subtitle: [
          `${pkgLabel} Plan`,
          invPay.paymentType === "PACKAGE_UPGRADE" ? "Upgrade" : "Publish",
          slug ? `/i/${slug}` : "",
        ]
          .filter(Boolean)
          .join(" • "),
        subtotal: Number(invPay.amountInr || 0),
        discountAmount: 0,
        platformFee: 0,
        amount: Number(invPay.amountInr || 0),
        currency: invPay.currency || "INR",
        rawStatus: invPay.status || "CREATED",
        status: normalizedStatus,
        failureReason: invPay.failureReason || invPay.conflictReason || "",
        paymentDate: invPay.paidAt || invPay.createdAt,
        createdAt: invPay.createdAt,
        itemsBreakdown: [
          {
            title: couple ? `${couple} (${pkgLabel})` : `Digital Invitation (${pkgLabel})`,
            packageName: invPay.paymentType || "INITIAL_PUBLISH",
            vendorName: "Beplanr",
            serviceDate: slug ? `/i/${slug}` : "",
            quantity: 1,
            amount: Number(invPay.amountInr || 0),
          },
        ],
      });
    }

    for (const vb of vehicleBookings) {
      const normalizedStatus = normalizeStatus(vb.paymentStatus);
      const vehicleName = vb.vehicle?.name || "Wedding Vehicle";
      const ownerName =
        vb.owner?.vendorProfile?.businessName || vb.owner?.name || "";
      const amount = Number(
        vb.priceBreakdown?.quotedAmount || vb.priceBreakdown?.totalAmount || 0
      );

      allPayments.push({
        id: String(vb._id),
        source: "vehicle",
        sourceLabel: "Vehicle Booking",
        receipt: vb.bookingRef || `VB-${String(vb._id).slice(-6).toUpperCase()}`,
        transactionId: vb.payment?.paymentId || vb.payment?.orderId || vb.bookingRef || String(vb._id),
        orderId: vb.payment?.orderId || "",
        paymentId: vb.payment?.paymentId || "",
        customer: buildUserInfo(vb.customer, {
          name: vb.customerName,
          email: vb.customerEmail,
          phone: vb.customerPhone,
        }),
        vendorNames: ownerName ? [ownerName] : [],
        title: vehicleName,
        subtitle: [vb.serviceType, vb.bookingRef].filter(Boolean).join(" • "),
        subtotal: amount,
        discountAmount: 0,
        platformFee: 0,
        amount,
        currency: "INR",
        rawStatus: vb.paymentStatus || "unpaid",
        status: normalizedStatus,
        failureReason: "",
        paymentDate: vb.payment?.paidAt || vb.createdAt,
        createdAt: vb.createdAt,
        itemsBreakdown: [
          {
            title: vehicleName,
            packageName: vb.serviceType || "",
            vendorName: ownerName,
            serviceDate: "",
            quantity: 1,
            amount,
          },
        ],
      });
    }

    for (const reg of eventRegistrations) {
      const normalizedStatus = normalizeStatus(reg.paymentStatus);
      allPayments.push({
        id: String(reg._id),
        source: "event",
        sourceLabel: "Event Registration",
        receipt: reg.registrationId || `EVT-${String(reg._id).slice(-6).toUpperCase()}`,
        transactionId:
          reg.payment?.paymentId || reg.payment?.orderId || reg.registrationId || String(reg._id),
        orderId: reg.payment?.orderId || "",
        paymentId: reg.payment?.paymentId || "",
        customer: {
          id: "",
          name: reg.primaryName || "Participant",
          email: reg.primaryEmail || "",
          phone: reg.primaryPhone || "",
        },
        vendorNames: ["Beplanr Events"],
        title: reg.eventTitle || "Event Registration",
        subtitle: [reg.participationType, reg.teamName, reg.registrationId]
          .filter(Boolean)
          .join(" • "),
        subtotal: Number(reg.amount || 0),
        discountAmount: 0,
        platformFee: 0,
        amount: Number(reg.amount || 0),
        currency: reg.currency || "INR",
        rawStatus: reg.paymentStatus || "CREATED",
        status: normalizedStatus,
        failureReason: reg.payment?.failureReason || "",
        paymentDate: reg.payment?.paidAt || reg.createdAt,
        createdAt: reg.createdAt,
        itemsBreakdown: [
          {
            title: reg.eventTitle || "Event Registration",
            packageName: reg.participationType || "",
            vendorName: "Beplanr Events",
            serviceDate: "",
            quantity: 1,
            amount: Number(reg.amount || 0),
          },
        ],
      });
    }

    // Sort newest payment first
    allPayments.sort(
      (a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime()
    );

    // Aggregate authoritative summary metrics over unfiltered payments
    const summary = {
      totalRevenue: 0,
      totalTransactions: allPayments.length,
      paidCount: 0,
      pendingCount: 0,
      failedCount: 0,
      refundedCount: 0,
      bySource: {
        checkout_order: { count: 0, revenue: 0 },
        booking: { count: 0, revenue: 0 },
        invitation: { count: 0, revenue: 0 },
        vehicle: { count: 0, revenue: 0 },
        event: { count: 0, revenue: 0 },
      },
    };

    for (const p of allPayments) {
      if (summary.bySource[p.source]) {
        summary.bySource[p.source].count += 1;
        if (p.status === "paid") {
          summary.bySource[p.source].revenue += Number(p.amount || 0);
        }
      }
      if (p.status === "paid") {
        summary.paidCount += 1;
        summary.totalRevenue += Number(p.amount || 0);
      } else if (p.status === "refunded") {
        summary.refundedCount += 1;
      } else if (p.status === "failed") {
        summary.failedCount += 1;
      } else {
        summary.pendingCount += 1;
      }
    }

    const filtered = allPayments.filter((p) => {
      if (sourceFilter !== "all" && p.source !== sourceFilter) return false;
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (searchQuery) {
        const hay = [
          p.receipt,
          p.transactionId,
          p.orderId,
          p.paymentId,
          p.customer?.name,
          p.customer?.email,
          p.customer?.phone,
          p.title,
          p.subtitle,
          ...(p.vendorNames || []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(searchQuery)) return false;
      }
      return true;
    });

    return res.json({
      ok: true,
      data: {
        payments: filtered,
        summary,
      },
    });
  } catch (err) {
    console.error("[AdminPayments] getAdminPayments error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load customer payments." });
  }
}
