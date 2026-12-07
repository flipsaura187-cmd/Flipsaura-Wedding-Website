"use client";
import { useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  MapPin,
  MessageCircle,
  Phone,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import Link from "@/compat/Link";
import api from "@/api/axios";
import { downloadBookingReceiptPdf } from "@/utils/bookingReceiptPdf";
import {
  executeRazorpayBookingPayment,
  getStudioDisplayName,
  isStudioVerified,
} from "@/utils/razorpayBooking";

function formatIstDateTime(val) {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return (
    d.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }) + " IST"
  );
}

export default function BookingReceiptView({ booking, onBookingUpdated }) {
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfNotice, setPdfNotice] = useState("");
  const [retryBusy, setRetryBusy] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [retryMessage, setRetryMessage] = useState({ type: "", text: "" });

  if (!booking) return null;

  const statusLower = String(booking.status || "").toLowerCase();
  const isConfirmedPaid = statusLower === "paid" || statusLower === "confirmed";
  const isPending = statusLower === "pending";
  const isCancelled = statusLower === "cancelled";

  const item = booking.item || {};
  const vendor = booking.vendor || item.vendor || {};
  const studioName = getStudioDisplayName(item, vendor);
  const studioVerified = isStudioVerified(vendor);
  const studioLocation = [item.city, item.state].filter(Boolean).join(", ") || "India";
  const vendorPhoneRaw = item.contactPhone || vendor.phone || "";
  const cleanVendorPhone = String(vendorPhoneRaw).replace(/\D/g, "").slice(-10);

  const pkgDetails = booking.packageDetails || {};
  const deliverables = Array.isArray(pkgDetails.deliverables) ? pkgDetails.deliverables.filter(Boolean) : [];
  const pricing = booking.pricingBreakdown || {};
  const basePriceInr = Number(pricing.basePrice || booking.amount || 0);
  const discountInr = Number(pricing.discountAmount || 0);
  const paidOrPayableInr =
    Number(booking.payment?.amountPaise) > 0
      ? Math.round(Number(booking.payment.amountPaise) / 100)
      : Number(booking.amount || 0);
  const bookingRef = booking.bookingReference || `#${booking._id}`;

  const handleDownloadPdf = () => {
    if (!isConfirmedPaid) return;
    setPdfBusy(true);
    setPdfNotice("");
    try {
      const filename = downloadBookingReceiptPdf(booking);
      setPdfNotice(`Receipt downloaded: ${filename}`);
    } catch (err) {
      setPdfNotice(err?.message || "Could not generate PDF receipt.");
    } finally {
      setPdfBusy(false);
    }
  };

  const handleRetryPayment = async () => {
    if (!isPending || retryBusy || verifying) return;
    setRetryBusy(true);
    setRetryMessage({ type: "", text: "" });
    try {
      await executeRazorpayBookingPayment({
        booking,
        description: `${studioName} — ${pkgDetails.title || item.title || "Booking"}`,
        onVerifying: (state) => setVerifying(state),
        onSuccess: async (verifiedBooking) => {
          let refreshedBooking = verifiedBooking;
          try {
            const { data: getRes } = await api.get(`/api/bookings/${booking._id}`);
            if (getRes?.ok && getRes?.data?.booking) {
              refreshedBooking = getRes.data.booking;
            }
          } catch {
            // Fall back to verifiedBooking if GET fails transiently
          }
          setRetryBusy(false);
          setRetryMessage({
            type: "success",
            text: "Payment verified! Your booking is now confirmed.",
          });
          if (typeof onBookingUpdated === "function") {
            await onBookingUpdated(refreshedBooking);
          }
        },
        onFailure: (msg) => {
          setRetryBusy(false);
          setRetryMessage({ type: "error", text: msg });
        },
        onCancel: (msg) => {
          setRetryBusy(false);
          setRetryMessage({ type: "warning", text: msg });
        },
      });
    } catch (err) {
      setRetryBusy(false);
      setRetryMessage({
        type: "error",
        text: err?.response?.data?.error || err.message || "Unable to launch Razorpay payment.",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* HERO STATUS CARD (Truthful status separation) */}
      {isConfirmedPaid ? (
        <div className="rounded-3xl overflow-hidden border border-gold/60 bg-alabaster shadow-[0_18px_48px_rgba(42,23,38,0.08)]">
          <div className="bg-gradient-to-r from-wine via-[#9C2348] to-wine px-6 sm:px-8 py-6 text-white">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/25 px-3 py-1 font-royal text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Payment Verified &amp; Confirmed</span>
                </div>
                <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  Your Photographer is Booked
                </h1>
                <p className="text-xs sm:text-sm text-ivory/90">
                  Confirmation receipt issued for{" "}
                  <span className="font-semibold text-white">{studioName}</span>.
                </p>
              </div>

              <div className="rounded-2xl bg-black/20 border border-gold/40 px-4 py-3 text-left sm:text-right shrink-0">
                <span className="text-[10px] font-royal uppercase tracking-[0.18em] text-champagne block">
                  Booking Reference
                </span>
                <span className="font-mono text-base sm:text-lg font-bold tracking-wide text-white">
                  {bookingRef}
                </span>
              </div>
            </div>
          </div>

          <div className="px-6 sm:px-8 py-4 bg-champagne/40 border-t border-gold/30 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink">
              <Sparkles className="w-4 h-4 text-wine" />
              <span>
                Email confirmation sent to <strong>{booking.email || "your email"}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={pdfBusy}
              className="inline-flex items-center gap-2 rounded-xl bg-wine hover:bg-[#731833] text-white px-4 py-2.5 text-xs sm:text-sm font-bold shadow-md transition cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{pdfBusy ? "Generating PDF…" : "Download PDF Receipt"}</span>
            </button>
          </div>
          {pdfNotice && (
            <div className="px-6 sm:px-8 py-2.5 bg-emerald-50 border-t border-emerald-200 text-xs font-medium text-emerald-800 flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 shrink-0" />
              <span>{pdfNotice}</span>
            </div>
          )}
        </div>
      ) : isPending ? (
        <div className="rounded-3xl border border-amber-300 bg-amber-50/90 p-6 sm:p-8 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-7 h-7 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <span className="inline-block rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-950">
                  Payment Pending • Not Confirmed Yet
                </span>
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-amber-950">
                  Complete Your Payment to Confirm Booking
                </h1>
                <p className="text-xs sm:text-sm text-amber-900">
                  Booking reference <strong className="font-mono">{bookingRef}</strong> has been saved,
                  but Razorpay payment has not been verified yet. No confirmation receipt is issued until payment completes.
                </p>
                {booking.payment?.failureReason && (
                  <p className="text-xs font-semibold text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 mt-2">
                    Last attempt status: {booking.payment.failureReason}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleRetryPayment}
              disabled={retryBusy || verifying}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-wine hover:bg-[#731833] px-5 py-3 text-xs sm:text-sm font-bold text-white shadow-md transition cursor-pointer shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${verifying ? "animate-spin" : ""}`} />
              <span>
                {verifying
                  ? "Verifying Payment…"
                  : retryBusy
                    ? "Opening Razorpay…"
                    : `Retry Payment (₹${paidOrPayableInr.toLocaleString("en-IN")})`}
              </span>
            </button>
          </div>

          {retryMessage.text && (
            <div
              className={`rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium ${
                retryMessage.type === "error"
                  ? "bg-rose-50 border-rose-200 text-rose-800"
                  : retryMessage.type === "success"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-white border-amber-300 text-amber-950"
              }`}
            >
              {retryMessage.text}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-2">
          <span className="inline-block rounded-full bg-slate-100 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-slate-700">
            Status: {booking.status}
          </span>
          <h1 className="font-serif text-2xl font-bold text-ink">
            Booking {isCancelled ? "Cancelled" : `(${booking.status})`}
          </h1>
          <p className="text-xs sm:text-sm text-muted">
            Booking Reference: <span className="font-mono font-bold text-ink">{bookingRef}</span>
          </p>
        </div>
      )}

      {/* MAIN RECEIPT & BOOKING GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Studio, Package, Event & Customer Details */}
        <div className="lg:col-span-7 space-y-5">
          {/* Photographer / Studio & Customer Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-gold/40 bg-alabaster p-5 shadow-xs space-y-2.5">
              <div className="text-[11px] font-royal font-bold uppercase tracking-[0.16em] text-wine flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5" />
                <span>Photographer / Studio</span>
              </div>
              <h2 className="font-serif text-lg font-bold text-ink leading-snug">{studioName}</h2>
              <p className="text-xs text-muted flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-wine shrink-0" />
                <span>{studioLocation}</span>
              </p>
              {studioVerified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verified Studio Partner
                </span>
              )}
              {cleanVendorPhone && (
                <div className="pt-2 flex flex-wrap gap-2">
                  <a
                    href={`https://wa.me/91${cleanVendorPhone}?text=${encodeURIComponent(
                      `Hi ${studioName}! Sharing my Beplanr booking reference ${bookingRef} for ${booking.eventDate || "our upcoming event"}.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 transition"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp
                  </a>
                  <a
                    href={`tel:${cleanVendorPhone}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-ivory hover:bg-champagne border border-gold/40 px-2.5 py-1.5 text-xs font-semibold text-ink transition"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call
                  </a>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-gold/40 bg-alabaster p-5 shadow-xs space-y-2">
              <div className="text-[11px] font-royal font-bold uppercase tracking-[0.16em] text-wine flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" />
                <span>Customer Information</span>
              </div>
              <div className="font-serif text-lg font-bold text-ink">{booking.name || "—"}</div>
              <div className="text-xs text-muted space-y-1">
                <div>Phone: <span className="font-medium text-ink">{booking.phone || "—"}</span></div>
                <div className="break-all">Email: <span className="font-medium text-ink">{booking.email || "—"}</span></div>
              </div>
            </div>
          </div>

          {/* Event Schedule & Location */}
          <div className="rounded-2xl border border-gold/40 bg-alabaster p-5 shadow-xs space-y-3">
            <div className="text-[11px] font-royal font-bold uppercase tracking-[0.16em] text-wine flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>Event Schedule &amp; Shoot Location</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <div className="rounded-xl bg-ivory border border-champagne p-3">
                <span className="text-[11px] text-muted block">Event Date</span>
                <span className="font-bold text-ink">{booking.eventDate || "—"}</span>
              </div>
              <div className="rounded-xl bg-ivory border border-champagne p-3">
                <span className="text-[11px] text-muted block">Shoot Time / Slot</span>
                <span className="font-bold text-ink inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-wine" />
                  {booking.eventTime || "Flexible"}
                </span>
              </div>
              <div className="rounded-xl bg-ivory border border-champagne p-3">
                <span className="text-[11px] text-muted block">Occasion</span>
                <span className="font-bold text-ink">{booking.occasionType || "Wedding Photography"}</span>
              </div>
            </div>
            <div className="rounded-xl bg-ivory border border-champagne p-3 text-xs">
              <span className="text-muted block mb-0.5">Shoot Venue / Location</span>
              <span className="font-semibold text-ink">{booking.address || "—"}</span>
            </div>
            {booking.notes && (
              <div className="rounded-xl bg-ivory border border-champagne p-3 text-xs">
                <span className="text-muted block mb-0.5">Customer Notes</span>
                <span className="text-ink">{booking.notes}</span>
              </div>
            )}
          </div>

          {/* Selected Package & Deliverables */}
          <div className="rounded-2xl border border-gold/40 bg-alabaster p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-royal font-bold uppercase tracking-[0.16em] text-wine flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Selected Package &amp; Deliverables</span>
              </div>
              {pkgDetails.packageKey && (
                <span className="rounded-full bg-champagne px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-wine border border-gold/40">
                  {pkgDetails.packageKey} Tier
                </span>
              )}
            </div>
            <h3 className="font-serif text-lg font-bold text-ink">
              {pkgDetails.title || item.title || "Photography Package"}
            </h3>
            {pkgDetails.description && (
              <p className="text-xs text-muted leading-relaxed">{pkgDetails.description}</p>
            )}
            {deliverables.length > 0 && (
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-champagne">
                {deliverables.map((deliv, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-ink">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                    <span>{deliv}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* RIGHT: Official Payment Summary & Next Steps */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl border border-gold/55 bg-alabaster p-6 shadow-[0_12px_32px_rgba(42,23,38,0.06)] space-y-4">
            <div className="flex items-center justify-between border-b border-champagne pb-3">
              <div className="text-xs font-royal font-bold uppercase tracking-[0.16em] text-wine flex items-center gap-1.5">
                <Receipt className="w-4 h-4" />
                <span>Payment Summary</span>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                  isConfirmedPaid
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : isPending
                      ? "bg-amber-50 text-amber-800 border border-amber-200"
                      : "bg-slate-100 text-slate-700"
                }`}
              >
                {booking.status}
              </span>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between text-muted">
                <span>Base Package Amount</span>
                <span className="font-semibold text-ink">
                  ₹{basePriceInr.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="flex justify-between text-xs text-muted">
                <span>GST &amp; Taxes</span>
                <span className="font-semibold text-emerald-700">Included in package</span>
              </div>
              <div className="flex justify-between text-xs text-muted">
                <span>Promo Discount</span>
                <span className="font-semibold text-ink">₹{discountInr.toLocaleString("en-IN")}</span>
              </div>
              <div className="pt-3 border-t border-gold/45 flex items-baseline justify-between">
                <span className="font-serif font-bold text-base text-ink">
                  {isConfirmedPaid ? "Total Paid" : "Amount Payable"}
                </span>
                <span className="font-serif font-bold text-2xl text-wine">
                  ₹{paidOrPayableInr.toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-ivory border border-champagne p-3.5 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-muted">Booking Reference</span>
                <span className="font-mono font-bold text-ink text-right">{bookingRef}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted">Payment Transaction ID</span>
                <span className="font-mono text-ink text-right break-all">
                  {booking.payment?.paymentId || (isPending ? "Awaiting payment" : "—")}
                </span>
              </div>
              {booking.payment?.orderId && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted">Razorpay Order ID</span>
                  <span className="font-mono text-ink text-right break-all">
                    {booking.payment.orderId}
                  </span>
                </div>
              )}
              {booking.payment?.paidAt && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted">Payment Date</span>
                  <span className="font-medium text-ink text-right">
                    {formatIstDateTime(booking.payment.paidAt)}
                  </span>
                </div>
              )}
            </div>

            {isConfirmedPaid && (
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={pdfBusy}
                className="w-full py-3 px-4 rounded-xl bg-wine hover:bg-[#731833] text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>Download PDF Receipt</span>
              </button>
            )}
          </div>

          {/* Clear Next Steps */}
          <div className="rounded-2xl border border-gold/40 bg-ivory p-5 space-y-3">
            <h3 className="font-serif text-base font-bold text-ink">
              {isConfirmedPaid ? "Next Steps for Your Shoot" : "What Happens Next"}
            </h3>
            {isConfirmedPaid ? (
              <ol className="space-y-2.5 text-xs text-muted list-decimal pl-4">
                <li>
                  <strong className="text-ink">Studio Alert Sent:</strong> {studioName} has received your confirmed booking reference and shoot date.
                </li>
                <li>
                  <strong className="text-ink">Pre-Event Coordination:</strong> Your photographer will coordinate shot list, call times, and venue access 48 hours prior to the ceremony.
                </li>
                <li>
                  <strong className="text-ink">Keep Your Receipt Handy:</strong> Download your official PDF receipt or access it anytime from <Link href="/account" className="text-wine font-semibold underline">My Account</Link>.
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs text-muted list-decimal pl-4">
                <li>
                  <strong className="text-ink">Complete Payment:</strong> Use the Retry Payment button above to finish checkout via Razorpay without creating a duplicate booking.
                </li>
                <li>
                  <strong className="text-ink">Automatic Verification:</strong> Your booking reference switches to Confirmed immediately once Razorpay payment capture is verified.
                </li>
              </ol>
            )}

            <div className="pt-2 flex flex-wrap gap-2">
              <Link
                href="/account"
                className="inline-flex items-center gap-1.5 rounded-xl border border-gold/50 bg-white hover:bg-champagne/40 px-3.5 py-2 text-xs font-semibold text-ink transition"
              >
                <span>Go to My Bookings</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              {item?._id && (
                <Link
                  href={`/product/${item._id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-gold/50 bg-white hover:bg-champagne/40 px-3.5 py-2 text-xs font-semibold text-muted hover:text-ink transition"
                >
                  <span>View Studio Listing</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
