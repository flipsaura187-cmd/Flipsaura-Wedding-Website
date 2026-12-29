"use client";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import Link from "@/compat/Link";
import { useSearchParams } from "@/compat/navigation";
import { CheckCircle2, Calendar, Store, FileText, ArrowRight, Compass, Sparkles } from "lucide-react";
import api from "@/api/axios";
import { cldUrl } from "@/lib/cloudinary";

export default function BookingSuccessPage() {
  const { t } = useTranslation("marketplace");
  const sp = useSearchParams();
  const orderId = sp.get("orderId");

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!orderId) {
      setLoading(false);
      return;
    }
    let active = true;
    api
      .get(`/api/payment/checkout/${orderId}`)
      .then((res) => {
        if (!active) return;
        if (res.data?.ok) {
          setOrder(res.data.data.order);
        } else {
          setError(res.data?.error || t("bookingSuccess.errors.loadSummary"));
        }
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.error || t("bookingSuccess.errors.fetchFailed"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderId, t]);

  const handleDownloadReceipt = () => {
    if (!order) return;
    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${t("bookingSuccess.receipt.pageTitle", { receipt: order.receipt })}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #1f2937; padding: 32px; max-width: 780px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #f3e8ff; padding-bottom: 16px; margin-bottom: 24px; }
    h1 { color: #8B1E3F; margin: 0; font-size: 26px; }
    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
    th, td { border-bottom: 1px solid #e5e7eb; padding: 12px 8px; text-align: left; font-size: 14px; }
    th { background: #fdf2f8; color: #8B1E3F; font-size: 12px; text-transform: uppercase; }
    .totals { margin-top: 20px; text-align: right; font-size: 14px; }
    .grand { font-size: 20px; font-weight: 800; color: #8B1E3F; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${t("bookingSuccess.receipt.heading")}</h1>
      <p style="margin:4px 0 0;color:#6b7280;font-size:13px;">${t("bookingSuccess.receipt.receiptNo", { receipt: order.receipt })}</p>
      <p style="margin:2px 0 0;color:#6b7280;font-size:13px;">${t("bookingSuccess.receipt.transactionId", { id: order.razorpayPaymentId || order.razorpayOrderId })}</p>
    </div>
    <div style="text-align:right;font-size:13px;">
      <div><strong>${t("bookingSuccess.receipt.dateLabel")}</strong> ${new Date(order.paidAt || order.createdAt).toLocaleDateString("en-IN")}</div>
      <div><strong>${t("bookingSuccess.receipt.statusLabel")}</strong> ${String(order.status || "PAID").toUpperCase()}</div>
    </div>
  </div>
  <div style="font-size:14px;">
    <strong>${t("bookingSuccess.receipt.billedToLabel")}</strong> ${order.billingDetails?.name || ""} (${order.billingDetails?.phone || ""})<br/>
    ${order.billingDetails?.email || ""}<br/>
    ${order.billingDetails?.address || ""}
  </div>
  <table>
    <thead>
      <tr><th>${t("bookingSuccess.receipt.colServiceVendor")}</th><th>${t("bookingSuccess.receipt.colPackage")}</th><th>${t("bookingSuccess.receipt.colDate")}</th><th>${t("bookingSuccess.receipt.colQty")}</th><th style="text-align:right;">${t("bookingSuccess.receipt.colTotal")}</th></tr>
    </thead>
    <tbody>
      ${(order.items || [])
        .map(
          (i) => `<tr>
            <td><strong>${i.title}</strong><br/><span style="color:#6b7280;font-size:12px;">${i.vendorName || ""}</span></td>
            <td>${i.packageName || t("bookingSuccess.defaultPackage")}</td>
            <td>${i.serviceDate || "—"}</td>
            <td>${i.quantity || 1}</td>
            <td style="text-align:right;">₹${Number(i.lineTotal || 0).toLocaleString("en-IN")}</td>
          </tr>`
        )
        .join("")}
    </tbody>
  </table>
  <div class="totals">
    <div>${t("bookingSuccess.receipt.subtotal", { amount: Number(order.subtotal || 0).toLocaleString("en-IN") })}</div>
    ${order.discountAmount > 0 ? `<div>${t("bookingSuccess.receipt.discount", { amount: Number(order.discountAmount).toLocaleString("en-IN") })}</div>` : ""}
    <div class="grand">${t("bookingSuccess.receipt.totalPaid", { amount: Number(order.totalAmount || 0).toLocaleString("en-IN") })}</div>
  </div>
</body>
</html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Beplanr-Receipt-${order.receipt}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center text-brand-600 font-semibold animate-pulse">
        {t("bookingSuccess.loading")}
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-serif text-2xl font-bold text-ink">{t("bookingSuccess.errorHeading")}</h1>
        <p className="text-sm text-muted">{error || t("bookingSuccess.errorFallback")}</p>
        <Link
          href="/account?tab=bookings"
          className="inline-block px-6 py-3 rounded-xl bg-brand-600 text-white font-bold text-sm"
        >
          {t("bookingSuccess.goToBookings")}
        </Link>
      </div>
    );
  }

  const bookings = order.bookings || [];

  return (
    <section className="py-10 sm:py-14 bg-surface min-h-[82vh]">
      <div className="max-w-3xl mx-auto px-4 space-y-6">
        <div className="bg-white rounded-3xl border border-emerald-200 shadow-lg p-6 sm:p-10 text-center space-y-3">
          <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            <Sparkles className="w-3.5 h-3.5" /> {t("bookingSuccess.paymentConfirmedBadge")}
          </span>
          <h1 className="font-serif text-2xl sm:text-4xl font-bold text-ink">
            {t("bookingSuccess.title")}
          </h1>
          <p className="text-sm text-muted max-w-lg mx-auto">
            {t("bookingSuccess.receiptLabel")} <b className="text-ink font-mono">{order.receipt}</b> • {t("bookingSuccess.transactionLabel")}{" "}
            <b className="text-ink font-mono">{order.razorpayPaymentId || order.razorpayOrderId}</b>
          </p>
          <div className="text-3xl font-extrabold text-brand-700 pt-1">
            {t("bookingSuccess.amountPaid", { amount: Number(order.totalAmount || 0).toLocaleString("en-IN") })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
            <Link
              href="/account?tab=bookings"
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-brand-600 to-brand-700 text-white font-bold text-sm shadow-md inline-flex items-center gap-2"
            >
              {t("bookingSuccess.trackBookings")} <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={handleDownloadReceipt}
              className="px-5 py-3 rounded-2xl border border-brand-200 bg-white text-ink font-bold text-sm hover:bg-brand-50 inline-flex items-center gap-2 cursor-pointer"
            >
              <FileText className="w-4 h-4 text-brand-600" /> {t("bookingSuccess.downloadReceipt")}
            </button>
          </div>
        </div>

        {/* Individual Vendor Bookings */}
        <div className="bg-white rounded-3xl border border-brand-100 shadow-xs p-5 sm:p-7 space-y-4">
          <h2 className="font-serif text-xl font-bold text-ink">
            {t("bookingSuccess.confirmedBookingsHeading", { count: bookings.length || order.items?.length || 0 })}
          </h2>

          <div className="space-y-3">
            {(bookings.length > 0 ? bookings : order.items || []).map((b, idx) => {
              const title = b.item?.title || b.title || t("bookingSuccess.defaultServiceTitle");
              const vendorName =
                b.vendor?.vendorProfile?.businessName ||
                b.vendor?.name ||
                b.vendorName ||
                t("bookingSuccess.defaultVendorName");
              const img = b.item?.images?.[0] || b.image;
              const date = b.eventDate || b.serviceDate || "—";
              const amount = b.amount ?? b.lineTotal ?? 0;

              return (
                <div
                  key={b._id || idx}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-brand-100 bg-brand-50/20"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={img ? cldUrl(img, "f_auto,q_auto,w_200") : "/images/categories/venues.webp"}
                      alt={title}
                      className="w-16 h-16 rounded-xl object-cover border border-brand-100 shrink-0"
                    />
                    <div className="min-w-0 space-y-0.5">
                      {b._id && (
                        <div className="text-[11px] font-mono text-muted">
                          {t("bookingSuccess.bookingId", { id: String(b._id).slice(-8).toUpperCase() })}
                        </div>
                      )}
                      <div className="font-bold text-sm sm:text-base text-ink truncate">{title}</div>
                      <div className="text-xs text-muted flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 font-semibold text-ink/80">
                          <Store className="w-3.5 h-3.5 text-brand-600" /> {vendorName}
                        </span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-brand-600" /> {date}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                    <span className="font-extrabold text-base text-brand-700">
                      ₹{Number(amount).toLocaleString("en-IN")}
                    </span>
                    {Number(b.remainingAmount || 0) > 0 ? (
                      <div className="text-right space-y-0.5">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                          Partially Paid (Advance ₹{Number(b.amountPaid || b.advanceAmount || 0).toLocaleString("en-IN")})
                        </span>
                        <div className="text-[11px] font-semibold text-amber-700">
                          Remaining ₹{Number(b.remainingAmount).toLocaleString("en-IN")} due at checkout
                        </div>
                      </div>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 capitalize">
                        {b.status || t("bookingSuccess.defaultStatus")}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 text-center">
            <Link
              href="/listings"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:underline"
            >
              <Compass className="w-4 h-4" /> {t("bookingSuccess.continueExploring")}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
