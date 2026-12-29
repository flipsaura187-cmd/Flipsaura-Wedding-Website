import React, { useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { useTranslation } from "react-i18next";
import Link from "@/compat/Link";
import {
  Calendar,
  Store,
  Eye,
  Phone,
  XCircle,
  MessageCircle,
  Mail,
  MapPin,
  X,
  Search,
} from "lucide-react";
import api from "@/api/axios";
import { cldUrl } from "@/lib/cloudinary";
import {
  getBookingPaymentSummary,
  getPaymentPlaceLabel,
  isAdvancePaymentCategory,
  isHotelCategory,
  isVenueCategory,
} from "@/lib/hotelPaymentUtils";
import { useToast } from "@/components/ui/ToastProvider";
import { fetchCustomerDashboard } from "@/store/customerSlice";
import ServiceTrackingTimeline from "@/components/customer/ServiceTrackingTimeline";

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export default function CustomerBookingsSection({ bookings = [], loading = false, onRefresh }) {
  const dispatch = useDispatch();
  const { t } = useTranslation("marketplace");
  const { showToast, confirm } = useToast();

  const statusFilters = [
    { id: "all", label: t("customerPortal.bookings.filters.all") },
    { id: "active", label: t("customerPortal.bookings.filters.active") },
    { id: "pending", label: t("customerPortal.bookings.filters.pending") },
    { id: "completed", label: t("customerPortal.bookings.filters.completed") },
    { id: "cancelled", label: t("customerPortal.bookings.filters.cancelled") },
  ];

  const getStatusLabel = (statusValue) => {
    const st = String(statusValue || "pending").toLowerCase();
    if (st === "pending") return t("customerPortal.bookings.status.pending");
    if (st === "paid") return t("customerPortal.bookings.status.paid");
    if (st === "confirmed") return t("customerPortal.bookings.status.confirmed");
    if (st === "scheduled") return t("customerPortal.bookings.status.scheduled");
    if (st === "in_progress") return t("customerPortal.bookings.status.inProgress");
    if (st === "completed") return t("customerPortal.bookings.status.completed");
    if (st === "cancelled") return t("customerPortal.bookings.status.cancelled");
    if (st === "rejected") return t("customerPortal.bookings.status.rejected");
    if (st === "failed") return t("customerPortal.bookings.status.failed");
    return st.replace("_", " ");
  };

  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [contactVendorBooking, setContactVendorBooking] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [payingRemainingId, setPayingRemainingId] = useState(null);
  const [methodSavingId, setMethodSavingId] = useState(null);

  const handlePayRemainingOnline = async (b) => {
    setPayingRemainingId(b._id);
    try {
      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded || !window.Razorpay) {
        showToast("Payment gateway could not be loaded.", "error");
        setPayingRemainingId(null);
        return;
      }

      const { data: orderRes } = await api.post(`/api/payment/bookings/${b._id}/remaining-order`);
      if (!orderRes?.ok) {
        throw new Error(orderRes?.error || "Could not initiate remaining payment.");
      }

      const orderData = orderRes.data;
      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        order_id: orderData.orderId,
        name: "Beplanr (FlipsAura)",
        description: `Remaining Balance — ${b.item?.title || "Hotel Booking"}`,
        prefill: {
          name: b.name || "",
          email: b.email || "",
          contact: b.phone || "",
        },
        theme: { color: "#e63f87" },
        handler: async (resp) => {
          try {
            const { data: verifyRes } = await api.post(
              `/api/payment/bookings/${b._id}/remaining-verify`,
              {
                razorpay_order_id: resp.razorpay_order_id,
                razorpay_payment_id: resp.razorpay_payment_id,
                razorpay_signature: resp.razorpay_signature,
              }
            );
            if (verifyRes?.ok) {
              showToast("Remaining payment settled successfully!", "success");
              await dispatch(fetchCustomerDashboard());
              if (onRefresh) await onRefresh();
              if (selectedBooking?._id === b._id && verifyRes.data?.booking) {
                setSelectedBooking(verifyRes.data.booking);
              }
            } else {
              showToast(verifyRes?.error || "Payment verification failed.", "error");
            }
          } catch (err) {
            showToast(err?.response?.data?.error || err.message || "Payment verification failed.", "error");
          } finally {
            setPayingRemainingId(null);
          }
        },
        modal: {
          ondismiss: () => setPayingRemainingId(null),
        },
      });
      rzp.on("payment.failed", (resp) => {
        showToast(resp?.error?.description || "Remaining payment failed.", "error");
        setPayingRemainingId(null);
      });
      rzp.open();
    } catch (err) {
      showToast(err?.response?.data?.error || err.message || "Could not start payment.", "error");
      setPayingRemainingId(null);
    }
  };

  const handleSelectOfflineMethod = async (b, method) => {
    setMethodSavingId(b._id);
    try {
      const { data } = await api.post(`/api/bookings/${b._id}/remaining-method`, { method });
      if (data?.ok) {
        showToast(
          method === "upi_at_hotel"
            ? "Selected UPI at Hotel. Please pay directly at checkout; vendor will confirm receipt."
            : "Selected Cash at Hotel. Please pay directly at checkout; vendor will confirm receipt.",
          "success"
        );
        await dispatch(fetchCustomerDashboard());
        if (onRefresh) await onRefresh();
      } else {
        showToast(data?.error || "Failed to save payment preference.", "error");
      }
    } catch (err) {
      showToast(err?.response?.data?.error || err.message || "Could not update payment method.", "error");
    } finally {
      setMethodSavingId(null);
    }
  };

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      const st = String(b.status || "pending").toLowerCase();
      if (filter === "active" && !["pending", "paid", "confirmed", "scheduled", "in_progress"].includes(st)) {
        return false;
      }
      if (filter === "pending" && st !== "pending") return false;
      if (filter === "completed" && st !== "completed") return false;
      if (filter === "cancelled" && !["cancelled", "rejected", "failed"].includes(st)) return false;

      if (q) {
        const title = (b.item?.title || "").toLowerCase();
        const vendor = (b.vendor?.vendorProfile?.businessName || b.vendor?.name || "").toLowerCase();
        const bid = String(b._id || "").toLowerCase();
        if (!title.includes(q) && !vendor.includes(q) && !bid.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, filter, search]);

  const handleCancel = async (b) => {
    const result = await confirm({
      title: t("customerPortal.bookings.cancelModal.title"),
      message: t("customerPortal.bookings.cancelModal.message", {
        title: b.item?.title || t("customerPortal.bookings.serviceFallback"),
      }),
      confirmLabel: t("customerPortal.bookings.cancelModal.confirmLabel"),
      danger: true,
      showReasonInput: true,
      reasonPlaceholder: t("customerPortal.bookings.cancelModal.reasonPlaceholder"),
    });

    if (!result?.confirmed) return;

    setCancellingId(b._id);
    try {
      const { data } = await api.post(`/api/bookings/${b._id}/cancel`, {
        reason: result.reason || "Cancelled by customer",
      });
      if (data?.ok) {
        showToast(t("customerPortal.bookings.toasts.cancelSuccess"), "info");
        await dispatch(fetchCustomerDashboard());
        if (onRefresh) await onRefresh();
      } else {
        showToast(data?.error || t("customerPortal.bookings.toasts.cancelError"), "error");
      }
    } catch (err) {
      showToast(err?.response?.data?.error || t("customerPortal.bookings.toasts.cancelFailed"), "error");
    } finally {
      setCancellingId(null);
    }
  };

  const openDetails = async (b) => {
    setSelectedBooking(b);
    try {
      const { data } = await api.get(`/api/bookings/${b._id}`);
      if (data?.ok && data.data?.booking) {
        setSelectedBooking(data.data.booking);
      }
    } catch {
      // keep existing populated object
    }
  };

  if (loading && bookings.length === 0) {
    return (
      <div className="space-y-4">
        {[1, 2].map((n) => (
          <div key={n} className="h-44 rounded-3xl bg-white border border-brand-100 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-brand-100 shadow-2xs">
        <div className="flex flex-wrap gap-1.5">
          {statusFilters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                filter === f.id
                  ? "bg-brand-600 text-white shadow-xs"
                  : "bg-brand-50/50 text-ink/80 hover:bg-brand-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("customerPortal.bookings.searchPlaceholder")}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-brand-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
      </div>

      {filteredBookings.length === 0 ? (
        <div className="bg-white rounded-3xl border border-brand-100 p-10 text-center space-y-3">
          <h3 className="font-serif text-xl font-bold text-ink">
            {t("customerPortal.bookings.empty.title")}
          </h3>
          <p className="text-sm text-muted">
            {bookings.length === 0
              ? t("customerPortal.bookings.empty.noBookings")
              : t("customerPortal.bookings.empty.noMatches")}
          </p>
          <Link
            href="/listings"
            className="inline-block px-5 py-2.5 rounded-xl bg-brand-600 text-white text-xs sm:text-sm font-bold"
          >
            {t("customerPortal.bookings.empty.exploreCta")}
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredBookings.map((b) => {
            const vendorObj = b.vendor || b.item?.vendor;
            const vendorName =
              vendorObj?.vendorProfile?.businessName ||
              vendorObj?.name ||
              t("customerPortal.bookings.verifiedVendor");
            const isPaid =
              b.paymentStatus === "paid" ||
              Boolean(b.payment?.paidAt) ||
              ["paid", "confirmed", "scheduled", "in_progress", "completed"].includes(b.status);
            const canCancel = !["completed", "cancelled", "rejected", "in_progress"].includes(
              String(b.status || "").toLowerCase()
            );
            const statusColor =
              b.status === "completed"
                ? "bg-sky-50 text-sky-700 border-sky-200"
                : ["confirmed", "paid", "scheduled", "in_progress"].includes(b.status)
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : ["cancelled", "rejected", "failed"].includes(b.status)
                ? "bg-rose-50 text-rose-700 border-rose-200"
                : "bg-amber-50 text-amber-700 border-amber-200";

            return (
              <div
                key={b._id}
                className="bg-white rounded-3xl border border-brand-100 shadow-xs p-4 sm:p-6 space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  {/* Left: Photo + Meta */}
                  <div className="flex gap-4 min-w-0">
                    <img
                      src={
                        b.item?.images?.[0]
                          ? cldUrl(b.item.images[0], "f_auto,q_auto,w_320")
                          : "/images/categories/venues.webp"
                      }
                      alt={b.item?.title || t("customerPortal.bookings.serviceFallback")}
                      className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border border-brand-100 shrink-0"
                    />

                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-bold text-muted bg-slate-100 px-2 py-0.5 rounded-md">
                          #{String(b._id).slice(-8).toUpperCase()}
                        </span>
                        {b.item?.category?.name && (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200">
                            {b.item.category.name}
                          </span>
                        )}
                      </div>

                      <h3 className="font-serif text-lg font-bold text-ink truncate">
                        {b.item?.title || t("customerPortal.bookings.weddingServiceFallback")}
                      </h3>

                      <div className="text-xs text-muted flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="inline-flex items-center gap-1 font-semibold text-ink/80">
                          <Store className="w-3.5 h-3.5 text-brand-600" /> {vendorName}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-brand-600" /> {b.eventDate || t("customerPortal.bookings.dateTbd")}
                        </span>
                        {(b.packageName || b.room?.name) && (
                          <span className="text-brand-700 font-semibold">
                            {t("customerPortal.bookings.packageLabel", { name: b.packageName || b.room?.name })}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Price + Badges */}
                  <div className="flex md:flex-col items-center md:items-end justify-between gap-2 shrink-0">
                    {(() => {
                      const pm = getBookingPaymentSummary(b);
                      const showHotelSplit =
                        isAdvancePaymentCategory(b) ||
                        pm.paymentModeApplied === "advance" ||
                        pm.hasRemainingBalance;
                      return (
                        <>
                          <div className="text-right">
                            <div className="text-xl font-extrabold text-brand-700">
                              ₹{pm.totalAmount.toLocaleString("en-IN")}
                            </div>
                            {showHotelSplit && (pm.hasRemainingBalance || pm.paymentModeApplied === "advance") && (
                              <div className="text-[11px] space-y-0.5 mt-0.5">
                                <div className="text-emerald-700 font-semibold">
                                  Paid: ₹{pm.amountPaid.toLocaleString("en-IN")}
                                </div>
                                {pm.remainingAmount > 0 && (
                                  <div className="text-amber-700 font-bold">
                                    Remaining: ₹{pm.remainingAmount.toLocaleString("en-IN")}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap justify-end">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                pm.badgeKey === "paid" || isPaid
                                  ? pm.badgeKey === "remaining_pending"
                                    ? "bg-rose-50 text-rose-700 border-rose-200"
                                    : pm.badgeKey === "partially_paid"
                                    ? "bg-amber-50 text-amber-800 border-amber-200"
                                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : b.status === "failed"
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : "bg-amber-50 text-amber-700 border-amber-200"
                              }`}
                            >
                              {pm.badgeKey === "paid"
                                ? t("customerPortal.bookings.paymentPaid")
                                : pm.badgeKey === "remaining_pending"
                                ? "Remaining Payment Pending"
                                : pm.badgeKey === "partially_paid"
                                ? "Partially Paid"
                                : pm.badgeKey === "cancelled_advance"
                                ? "Cancelled (Advance Refundable)"
                                : isPaid
                                ? t("customerPortal.bookings.paymentPaid")
                                : b.status === "failed"
                                ? t("customerPortal.bookings.paymentFailed")
                                : t("customerPortal.bookings.paymentPending")}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border capitalize ${statusColor}`}
                            >
                              {getStatusLabel(b.status)}
                            </span>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>

                {/* Remaining Payment Banner after Completion / Checkout */}
                {(() => {
                  const pm = getBookingPaymentSummary(b);
                  const placeWord = getPaymentPlaceLabel(b);
                  if (!pm.hasRemainingBalance) return null;
                  if (pm.isRemainingDueNow) {
                    return (
                      <div className="p-3.5 rounded-2xl bg-amber-50/90 border border-amber-300 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-amber-950">
                              Remaining Balance Due: ₹{pm.remainingAmount.toLocaleString("en-IN")}
                            </div>
                            <div className="text-[11px] text-amber-900/80">
                              Pay online now or pay directly at the {placeWord.toLowerCase()} via Cash or UPI.
                              {pm.remainingMethod === "cash_at_hotel" && ` (Currently selected: Cash at ${placeWord})`}
                              {pm.remainingMethod === "upi_at_hotel" && ` (Currently selected: UPI at ${placeWord})`}
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={payingRemainingId === b._id}
                            onClick={() => handlePayRemainingOnline(b)}
                            className="px-3.5 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
                          >
                            {payingRemainingId === b._id
                              ? "Opening Razorpay..."
                              : `Pay ₹${pm.remainingAmount.toLocaleString("en-IN")} Online`}
                          </button>
                          <button
                            type="button"
                            disabled={methodSavingId === b._id}
                            onClick={() => handleSelectOfflineMethod(b, "cash_at_hotel")}
                            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                              pm.remainingMethod === "cash_at_hotel"
                                ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                                : "border-amber-300 bg-white text-ink hover:bg-amber-100/50"
                            }`}
                          >
                            Cash at {placeWord}
                          </button>
                          <button
                            type="button"
                            disabled={methodSavingId === b._id}
                            onClick={() => handleSelectOfflineMethod(b, "upi_at_hotel")}
                            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                              pm.remainingMethod === "upi_at_hotel"
                                ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                                : "border-amber-300 bg-white text-ink hover:bg-amber-100/50"
                            }`}
                          >
                            UPI at {placeWord}
                          </button>
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div className="px-3 py-2 rounded-xl bg-brand-50/50 border border-brand-100 text-[11px] text-ink flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Advance paid: <strong className="text-emerald-700">₹{pm.amountPaid.toLocaleString("en-IN")}</strong>
                      </span>
                      <span>
                        Remaining due{" "}
                        {isHotelCategory(b)
                          ? "before hotel checkout"
                          : isVenueCategory(b)
                          ? "before venue completion"
                          : "upon service completion"}
                        :{" "}
                        <strong className="text-amber-700">₹{pm.remainingAmount.toLocaleString("en-IN")}</strong>
                      </span>
                    </div>
                  );
                })()}

                {/* Compact Service Tracking Timeline */}
                <div className="pt-3 border-t border-brand-50">
                  <ServiceTrackingTimeline booking={b} compact />
                </div>

                {/* Card Actions */}
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-brand-50">
                  <button
                    type="button"
                    onClick={() => openDetails(b)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-brand-200 text-ink text-xs font-bold hover:bg-brand-50 transition cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-brand-600" /> {t("customerPortal.bookings.actions.viewDetails")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setContactVendorBooking(b)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50/70 text-emerald-800 text-xs font-bold hover:bg-emerald-100 transition cursor-pointer"
                  >
                    <Phone className="w-3.5 h-3.5" /> {t("customerPortal.bookings.actions.contactVendor")}
                  </button>
                  {canCancel && (
                    <button
                      type="button"
                      disabled={cancellingId === b._id}
                      onClick={() => handleCancel(b)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50/60 text-rose-700 text-xs font-bold hover:bg-rose-100 transition cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      {cancellingId === b._id
                        ? t("customerPortal.bookings.actions.cancelling")
                        : t("customerPortal.bookings.actions.cancelBooking")}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Booking Details + Full Tracking Modal */}
      {selectedBooking && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedBooking(null)}
        >
          <div
            className="bg-white w-full max-w-2xl rounded-3xl border border-brand-100 shadow-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-brand-100 pb-4">
              <div>
                <span className="font-mono text-xs text-muted">
                  {t("customerPortal.bookings.modal.bookingNumber", {
                    id: String(selectedBooking._id).toUpperCase(),
                  })}
                </span>
                <h3 className="font-serif text-xl sm:text-2xl font-bold text-ink">
                  {selectedBooking.item?.title || t("customerPortal.bookings.modal.serviceBookingFallback")}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="p-2 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ServiceTrackingTimeline booking={selectedBooking} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm bg-surface p-4 rounded-2xl border border-brand-100">
              <div>
                <span className="text-muted block text-[11px] font-bold uppercase">
                  {t("customerPortal.bookings.modal.eventDate")}
                </span>
                <span className="font-semibold text-ink">{selectedBooking.eventDate || "—"}</span>
              </div>
              <div>
                <span className="text-muted block text-[11px] font-bold uppercase">
                  {t("customerPortal.bookings.modal.totalPaid")}
                </span>
                <span className="font-extrabold text-brand-700">
                  ₹{Number(selectedBooking.amount || 0).toLocaleString("en-IN")}
                </span>
              </div>
              <div>
                <span className="text-muted block text-[11px] font-bold uppercase">
                  {t("customerPortal.bookings.modal.package")}
                </span>
                <span className="font-semibold text-ink">
                  {selectedBooking.packageName ||
                    selectedBooking.room?.name ||
                    t("customerPortal.bookings.modal.standardService")}
                </span>
              </div>
              <div>
                <span className="text-muted block text-[11px] font-bold uppercase">
                  {t("customerPortal.bookings.modal.transactionRef")}
                </span>
                <span className="font-mono text-xs text-ink">
                  {selectedBooking.payment?.paymentId || selectedBooking.payment?.orderId || "—"}
                </span>
              </div>
              {selectedBooking.address && (
                <div className="sm:col-span-2">
                  <span className="text-muted block text-[11px] font-bold uppercase">
                    {t("customerPortal.bookings.modal.eventAddress")}
                  </span>
                  <span className="font-medium text-ink">{selectedBooking.address}</span>
                </div>
              )}
              {selectedBooking.notes && (
                <div className="sm:col-span-2">
                  <span className="text-muted block text-[11px] font-bold uppercase">
                    {t("customerPortal.bookings.modal.notes")}
                  </span>
                  <span className="text-ink/80">{selectedBooking.notes}</span>
                </div>
              )}
            </div>

            {(() => {
              const pm = getBookingPaymentSummary(selectedBooking);
              const showBreakdown =
                isAdvancePaymentCategory(selectedBooking) ||
                pm.paymentModeApplied === "advance" ||
                pm.transactions.length > 0;
              if (!showBreakdown) return null;
              return (
                <div className="space-y-3">
                  <div className="p-4 rounded-2xl bg-brand-50/40 border border-brand-100 space-y-2 text-xs sm:text-sm">
                    <div className="font-bold text-ink">
                      {isVenueCategory(selectedBooking)
                        ? "Venue Payment Breakdown"
                        : isHotelCategory(selectedBooking)
                        ? "Hotel Payment Breakdown"
                        : "Service Payment Breakdown"}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <span className="text-muted block text-[11px]">Total Amount</span>
                        <span className="font-bold text-ink">₹{pm.totalAmount.toLocaleString("en-IN")}</span>
                      </div>
                      <div>
                        <span className="text-muted block text-[11px]">Paid So Far</span>
                        <span className="font-bold text-emerald-700">₹{pm.amountPaid.toLocaleString("en-IN")}</span>
                      </div>
                      <div>
                        <span className="text-muted block text-[11px]">Remaining Due</span>
                        <span className="font-bold text-amber-700">₹{pm.remainingAmount.toLocaleString("en-IN")}</span>
                      </div>
                    </div>
                    {pm.isRemainingDueNow && (
                      <div className="pt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={payingRemainingId === selectedBooking._id}
                          onClick={() => handlePayRemainingOnline(selectedBooking)}
                          className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          {payingRemainingId === selectedBooking._id
                            ? "Opening Razorpay..."
                            : `Pay Remaining ₹${pm.remainingAmount.toLocaleString("en-IN")} Online`}
                        </button>
                      </div>
                    )}
                  </div>

                  {pm.transactions.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-bold uppercase tracking-wider text-muted">
                        Transaction History
                      </div>
                      {pm.transactions.map((tx, i) => (
                        <div
                          key={i}
                          className="p-3 rounded-xl border border-brand-100 bg-white text-xs flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <div className="font-bold text-ink capitalize">
                              {tx.type === "advance"
                                ? "Advance Payment"
                                : tx.type === "remaining"
                                ? "Remaining Balance"
                                : "Full Payment"}
                            </div>
                            <div className="text-[11px] text-muted">
                              {tx.method === "cash_at_hotel"
                                ? "Cash at Hotel"
                                : tx.method === "upi_at_hotel"
                                ? "UPI at Hotel"
                                : "Online (Razorpay)"}
                              {tx.paymentId ? ` • Ref: ${tx.paymentId}` : ""}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-emerald-700">
                              ₹{Number(tx.amount || 0).toLocaleString("en-IN")}
                            </div>
                            <div className="text-[10px] text-muted">
                              {tx.paidAt ? new Date(tx.paidAt).toLocaleDateString("en-IN") : ""}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Approved Vendor Contact Modal */}
      {contactVendorBooking && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setContactVendorBooking(null)}
        >
          <div
            className="bg-white w-full max-w-md rounded-3xl border border-brand-100 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const vendorObj = contactVendorBooking.vendor || contactVendorBooking.item?.vendor || {};
              const businessName =
                vendorObj?.vendorProfile?.businessName ||
                vendorObj?.name ||
                contactVendorBooking.item?.title ||
                t("customerPortal.bookings.contactModal.verifiedPartner");
              const approvedPhone =
                vendorObj?.vendorProfile?.whatsapp ||
                vendorObj?.vendorProfile?.ownerPhone ||
                contactVendorBooking.item?.contactPhone ||
                vendorObj?.phone ||
                "";
              const approvedEmail =
                contactVendorBooking.item?.contactEmail ||
                (vendorObj?.email && !vendorObj.email.endsWith(".local") ? vendorObj.email : "");
              const city =
                vendorObj?.vendorProfile?.city || contactVendorBooking.item?.city || "";

              return (
                <>
                  <div className="flex items-start justify-between gap-2 border-b border-brand-100 pb-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                        {t("customerPortal.bookings.contactModal.title")}
                      </span>
                      <h3 className="font-serif text-xl font-bold text-ink">{businessName}</h3>
                      {city && (
                        <p className="text-xs text-muted flex items-center gap-1 mt-0.5 m-0">
                          <MapPin className="w-3.5 h-3.5 text-brand-500" /> {city}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setContactVendorBooking(null)}
                      className="p-2 rounded-full bg-gray-100 hover:bg-gray-200 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-2.5 text-sm">
                    {approvedPhone ? (
                      <div className="flex items-center justify-between p-3 rounded-2xl bg-surface border border-brand-100">
                        <span className="font-semibold text-ink">{approvedPhone}</span>
                        <div className="flex items-center gap-2">
                          <a
                            href={`tel:${approvedPhone}`}
                            className="px-3 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-bold"
                          >
                            {t("customerPortal.bookings.contactModal.call")}
                          </a>
                          <a
                            href={`https://wa.me/${approvedPhone.replace(/\D/g, "")}?text=${encodeURIComponent(
                              t("customerPortal.bookings.contactModal.whatsappPrefill", {
                                businessName,
                                bookingId: String(contactVendorBooking._id).slice(-8).toUpperCase(),
                                serviceTitle:
                                  contactVendorBooking.item?.title ||
                                  t("customerPortal.bookings.contactModal.serviceLower"),
                              })
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1"
                          >
                            <MessageCircle className="w-3.5 h-3.5" /> {t("customerPortal.bookings.contactModal.whatsapp")}
                          </a>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-muted">
                        {t("customerPortal.bookings.contactModal.phoneUnavailable")}
                      </p>
                    )}

                    {approvedEmail && (
                      <a
                        href={`mailto:${approvedEmail}`}
                        className="flex items-center gap-2 p-3 rounded-2xl bg-surface border border-brand-100 text-xs font-semibold text-ink hover:border-brand-300"
                      >
                        <Mail className="w-4 h-4 text-brand-600" />
                        <span>{approvedEmail}</span>
                      </a>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
