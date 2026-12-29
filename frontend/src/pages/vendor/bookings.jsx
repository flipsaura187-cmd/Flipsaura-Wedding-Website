"use client";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Link from "@/compat/Link";
import api from "@/api/axios";
import { useDispatch, useSelector } from "react-redux";
import { useAuth } from "@/context/AuthContext";
import {
  fetchVendorData,
  hasFreshVendorKeys,
  invalidateVendorBookings,
  selectVendorSlice,
} from "@/store/vendorSlice";
import { getBookingPaymentSummary, isAdvancePaymentCategory, isVenueCategory } from "@/lib/hotelPaymentUtils";
import { useTranslation } from "react-i18next";

const BOOKINGS_PAGE_KEYS = ["bookings", "status"];

export default function VendorBookings() {
  const { t } = useTranslation("dashboard");
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useAuth();
  const userId = user?.id || user?._id || null;
  const vendorState = useSelector(selectVendorSlice);

  const list = vendorState.bookings?.data || [];
  const vendorStatus = vendorState.status?.data || null;
  const [loading, setLoading] = useState(
    () => !hasFreshVendorKeys(vendorState, BOOKINGS_PAGE_KEYS)
  );

  const load = (force = true) => {
    if (force) dispatch(invalidateVendorBookings());
    return dispatch(fetchVendorData({ keys: BOOKINGS_PAGE_KEYS, force, userId }));
  };

  useEffect(() => {
    if (hasFreshVendorKeys(vendorState, BOOKINGS_PAGE_KEYS)) {
      setLoading(false);
      return;
    }
    load(false).finally(() => setLoading(false));
  }, [userId]);

  const isApproved = Boolean(vendorStatus?.isApproved);
  const [offlineModalBooking, setOfflineModalBooking] = useState(null);
  const [offlineMethod, setOfflineMethod] = useState("cash_at_hotel");
  const [offlineNotes, setOfflineNotes] = useState("");
  const [offlineSaving, setOfflineSaving] = useState(false);
  const [txHistoryBooking, setTxHistoryBooking] = useState(null);

  const setStatus = async (id, status) => {
    if (!isApproved) {
      alert(t("vendor.bookings.lockedAlert"));
      return;
    }
    await api.put(`/api/bookings/${id}`, { status });
    load();
  };

  const handleMarkOfflinePaid = async (e) => {
    e.preventDefault();
    if (!offlineModalBooking) return;
    if (!isApproved) {
      alert(t("vendor.bookings.lockedAlert"));
      return;
    }
    setOfflineSaving(true);
    try {
      const res = await api.post(`/api/bookings/${offlineModalBooking._id}/remaining-offline`, {
        method: offlineMethod,
        notes: offlineNotes.trim(),
      });
      if (res.data?.ok) {
        setOfflineModalBooking(null);
        setOfflineNotes("");
        load(true);
      } else {
        alert(res.data?.error || "Failed to mark remaining payment received.");
      }
    } catch (err) {
      alert(err?.response?.data?.error || err.message || "Failed to record payment.");
    } finally {
      setOfflineSaving(false);
    }
  };

  const renderPaymentBadge = (pm) => {
    if (pm.badgeKey === "paid") {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          Paid
        </span>
      );
    }
    if (pm.badgeKey === "remaining_pending") {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          Remaining Payment Pending
        </span>
      );
    }
    if (pm.badgeKey === "partially_paid") {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
          Partially Paid
        </span>
      );
    }
    if (pm.badgeKey === "cancelled_advance") {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-700 border border-gray-200">
          Cancelled (Advance Refundable)
        </span>
      );
    }
    return null;
  };

  if (loading) {
    return (
      <div className="py-24 text-center">
        <div className="inline-block w-8 h-8 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin mb-4" />
        <p className="text-muted text-base font-medium">{t("vendor.bookings.loading")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-line">
        <div>
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/vendor/items"))}
            className="text-xs font-medium text-brand-700 hover:text-brand-900 mb-1.5 inline-flex items-center gap-1 cursor-pointer"
          >
            {t("common.back")}
          </button>
          <h1 className="font-serif text-2xl md:text-3xl font-bold text-wine tracking-tight">
            {t("vendor.bookings.title")}
          </h1>
          <p className="mt-1 text-xs md:text-sm text-muted">
            {t("vendor.bookings.subtitle")}
          </p>
        </div>
      </div>

      {/* Locked Notice Banner */}
      {!isApproved && (
        <div className="p-5 rounded-2xl bg-amber-50/80 border border-amber-200 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="text-2xl mt-0.5">🔒</span>
            <div>
              <h4 className="font-bold text-amber-950 text-sm">{t("vendor.bookings.lockedTitle")}</h4>
              <p className="mt-0.5 text-xs sm:text-sm text-amber-900/80 max-w-xl">
                {t("vendor.bookings.lockedDesc")}
              </p>
            </div>
          </div>
          <Link
            href="/vendor/onboarding"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-medium text-xs transition-colors shadow-2xs flex-shrink-0"
          >
            {t("vendor.layout.completeVerificationBtn")}
          </Link>
        </div>
      )}

      {/* Bookings Content */}
      {list.length === 0 ? (
        <div className="bg-white p-8 sm:p-12 text-center rounded-2xl border border-dashed border-line shadow-2xs">
          <div className="w-14 h-14 mx-auto rounded-full bg-brand-50 text-brand-600 flex items-center justify-center text-2xl mb-4">
            📅
          </div>
          <h3 className="font-serif text-lg font-bold text-ink mb-1">{t("vendor.bookings.emptyTitle")}</h3>
          <p className="text-muted text-xs sm:text-sm max-w-md mx-auto">
            {isApproved
              ? t("vendor.bookings.emptyDescApproved")
              : t("vendor.bookings.emptyDescPending")}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Mobile Card View (shown on screens < 768px) */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {list.map((b) => (
              <div key={b._id} className="bg-white p-3.5 rounded-xl border border-line shadow-2xs space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-bold text-sm text-ink truncate">{b.item?.title || t("vendor.bookings.defaultServiceTitle")}</h4>
                    <p className="text-xs text-muted mt-0.5 truncate">
                      {t("vendor.bookings.customerLabel")} <b className="text-ink font-semibold">{b.name}</b> <span className="font-mono">({b.phone})</span>
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold capitalize shrink-0 ${
                      b.status === "confirmed"
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : b.status === "completed"
                        ? "bg-sky-50 text-sky-700 border border-sky-200"
                        : b.status === "cancelled"
                        ? "bg-rose-50 text-rose-700 border border-rose-200"
                        : "bg-amber-50 text-amber-700 border border-amber-200"
                    }`}
                  >
                    {t(`common.statusMap.${b.status}`, { defaultValue: b.status })}
                  </span>
                </div>

                <div className="pt-2 border-t border-line/70 flex items-center justify-between text-xs gap-2">
                  <div>
                    <span className="text-[10px] text-muted block leading-none mb-0.5">{t("vendor.bookings.colEventDate")}</span>
                    <span className="font-semibold text-ink text-xs">{b.eventDate || "—"}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted block leading-none mb-0.5">{t("vendor.bookings.colAmount")}</span>
                    <span className="font-bold text-brand-700 text-xs sm:text-sm">₹{b.amount?.toLocaleString("en-IN")}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted block leading-none mb-0.5">{t("vendor.bookings.colAction")}</span>
                    <select
                      disabled={!isApproved}
                      value={b.status}
                      onChange={(e) => setStatus(b._id, e.target.value)}
                      className="px-2 py-1 rounded-lg border border-line bg-white text-xs font-medium text-ink focus:outline-none focus:border-brand-600 disabled:opacity-50 cursor-pointer"
                    >
                      <option value="pending">{t("common.pending")}</option>
                      <option value="paid">{t("common.paid", { defaultValue: "Paid" })}</option>
                      <option value="confirmed">{t("common.confirmed")}</option>
                      <option value="scheduled">{t("common.scheduled", { defaultValue: "Scheduled" })}</option>
                      <option value="in_progress">{t("common.inProgress", { defaultValue: "In Progress" })}</option>
                      <option value="completed">{t("common.completed")}</option>
                      <option value="cancelled">{t("common.cancelled")}</option>
                      <option value="rejected">{t("common.rejected")}</option>
                    </select>
                  </div>
                </div>
                {(isAdvancePaymentCategory(b) || b.paymentModeApplied === "advance" || Number(b.remainingAmount || 0) > 0) &&
                  (() => {
                    const pm = getBookingPaymentSummary(b);
                    const placeWord = isVenueCategory(b) ? "Venue" : "Hotel";
                    return (
                      <div className="pt-2 border-t border-line/60 space-y-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {renderPaymentBadge(pm)}
                            {pm.remainingMethod === "cash_at_hotel" && pm.hasRemainingBalance && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-brand-50 text-brand-700 border border-brand-200">
                                Guest Opted: Cash at {placeWord}
                              </span>
                            )}
                            {pm.remainingMethod === "upi_at_hotel" && pm.hasRemainingBalance && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-brand-50 text-brand-700 border border-brand-200">
                                Guest Opted: UPI at {placeWord}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-2 bg-surface/60 rounded-xl p-2 text-[11px]">
                          <div>
                            <span className="text-muted block">Total</span>
                            <span className="font-bold text-ink">₹{pm.totalAmount.toLocaleString("en-IN")}</span>
                          </div>
                          <div>
                            <span className="text-muted block">Received</span>
                            <span className="font-bold text-emerald-700">₹{pm.amountPaid.toLocaleString("en-IN")}</span>
                          </div>
                          <div>
                            <span className="text-muted block">Remaining</span>
                            <span className={`font-bold ${pm.remainingAmount > 0 ? "text-amber-700" : "text-muted"}`}>
                              ₹{pm.remainingAmount.toLocaleString("en-IN")}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {isApproved && pm.hasRemainingBalance && (
                            <button
                              type="button"
                              onClick={() => {
                                setOfflineModalBooking(b);
                                setOfflineMethod(pm.remainingMethod === "upi_at_hotel" ? "upi_at_hotel" : "cash_at_hotel");
                              }}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] cursor-pointer"
                            >
                              Mark Cash / UPI Received
                            </button>
                          )}
                          {pm.transactions.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setTxHistoryBooking(b)}
                              className="px-3 py-1.5 rounded-lg border border-line bg-white hover:bg-surface text-ink font-semibold text-[11px] cursor-pointer"
                            >
                              Transactions ({pm.transactions.length})
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()}
              </div>
            ))}
          </div>

          {/* Desktop Table View (shown on md: and above) */}
          <div className="hidden md:block bg-white rounded-2xl border border-line shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line bg-surface/60 text-xs font-semibold text-muted uppercase tracking-wider">
                    <th className="py-3.5 px-4 md:px-6">{t("vendor.bookings.colServiceItem")}</th>
                    <th className="py-3.5 px-4 md:px-6">{t("vendor.bookings.colCustomer")}</th>
                    <th className="py-3.5 px-4 md:px-6">{t("vendor.bookings.colEventDate")}</th>
                    <th className="py-3.5 px-4 md:px-6">Payment Breakdown</th>
                    <th className="py-3.5 px-4 md:px-6">{t("common.status")}</th>
                    <th className="py-3.5 px-4 md:px-6 text-right">{t("vendor.bookings.colUpdateStatus")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-sm text-ink">
                  {list.map((b) => {
                    const isHotel = isAdvancePaymentCategory(b) || b.paymentModeApplied === "advance" || Number(b.remainingAmount || 0) > 0;
                    const placeWord = isVenueCategory(b) ? "Venue" : "Hotel";
                    const pm = getBookingPaymentSummary(b);
                    return (
                    <tr key={b._id} className="hover:bg-brand-50/30 transition-colors">
                      <td className="py-3.5 px-4 md:px-6 font-semibold text-ink">
                        <div>{b.item?.title || "—"}</div>
                        {b.packageName && (
                          <div className="text-xs font-normal text-muted mt-0.5">{b.packageName}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 md:px-6">
                        <div className="font-medium text-ink">{b.name}</div>
                        <div className="text-xs text-muted font-mono">{b.phone}</div>
                      </td>
                      <td className="py-3.5 px-4 md:px-6 text-muted">
                        <div>{b.eventDate || "—"}</div>
                        {b.endDate && <div className="text-[11px] text-muted">to {b.endDate}</div>}
                      </td>
                      <td className="py-3.5 px-4 md:px-6">
                        {isHotel ? (
                          <div className="space-y-1">
                            <div className="font-bold text-ink text-xs">
                              Total: ₹{pm.totalAmount.toLocaleString("en-IN")}
                            </div>
                            <div className="text-xs text-emerald-700 font-semibold">
                              Advance / Paid: ₹{pm.amountPaid.toLocaleString("en-IN")}
                            </div>
                            {pm.remainingAmount > 0 && (
                              <div className="text-xs text-amber-700 font-semibold">
                                Remaining: ₹{pm.remainingAmount.toLocaleString("en-IN")}
                              </div>
                            )}
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              {renderPaymentBadge(pm)}
                              {pm.remainingMethod === "cash_at_hotel" && pm.hasRemainingBalance && (
                                <span className="px-1.5 py-0.5 rounded bg-brand-50 text-brand-700 text-[10px] font-medium">
                                  Cash at {placeWord}
                                </span>
                              )}
                              {pm.remainingMethod === "upi_at_hotel" && pm.hasRemainingBalance && (
                                <span className="px-1.5 py-0.5 rounded bg-brand-50 text-brand-700 text-[10px] font-medium">
                                  UPI at {placeWord}
                                </span>
                              )}
                            </div>
                            {pm.transactions.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setTxHistoryBooking(b)}
                                className="text-[11px] font-semibold text-brand-700 hover:underline cursor-pointer"
                              >
                                View Payment History ({pm.transactions.length})
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="font-semibold text-brand-700">
                            ₹{b.amount?.toLocaleString("en-IN")}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 md:px-6">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${
                            b.status === "confirmed"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : b.status === "completed"
                              ? "bg-sky-50 text-sky-700 border border-sky-200"
                              : b.status === "cancelled"
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}
                        >
                          {t(`common.statusMap.${b.status}`, { defaultValue: b.status })}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 md:px-6 text-right">
                        <div className="flex flex-col items-end gap-1.5">
                          <select
                            disabled={!isApproved}
                            value={b.status}
                            onChange={(e) => setStatus(b._id, e.target.value)}
                            className="px-3 py-1.5 rounded-lg border border-line bg-white text-xs font-medium text-ink focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                          >
                            <option value="pending">{t("common.pending")}</option>
                            <option value="paid">{t("common.paid", { defaultValue: "Paid" })}</option>
                            <option value="confirmed">{t("common.confirmed")}</option>
                            <option value="scheduled">{t("common.scheduled", { defaultValue: "Scheduled" })}</option>
                            <option value="in_progress">{t("common.inProgress", { defaultValue: "In Progress" })}</option>
                            <option value="completed">{t("common.completed")}</option>
                            <option value="cancelled">{t("common.cancelled")}</option>
                            <option value="rejected">{t("common.rejected")}</option>
                          </select>
                          {isHotel && isApproved && pm.hasRemainingBalance && (
                            <button
                              type="button"
                              onClick={() => {
                                setOfflineModalBooking(b);
                                setOfflineMethod(pm.remainingMethod === "upi_at_hotel" ? "upi_at_hotel" : "cash_at_hotel");
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition cursor-pointer"
                            >
                              Mark Cash / UPI Received
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Mark Offline Cash / UPI Remaining Payment Received */}
      {offlineModalBooking && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleMarkOfflinePaid}
            className="w-full max-w-md bg-white rounded-2xl border border-line shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-line bg-surface/60 flex items-center justify-between">
              <h3 className="font-serif font-bold text-lg text-ink">
                Record Remaining Payment
              </h3>
              <button
                type="button"
                onClick={() => setOfflineModalBooking(null)}
                className="text-muted hover:text-ink text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-1 text-xs">
                <div className="font-bold text-ink">{offlineModalBooking.item?.title}</div>
                <div className="text-muted">Guest: {offlineModalBooking.name}</div>
                <div className="font-bold text-emerald-800 pt-1">
                  Remaining Balance to Mark Received: ₹
                  {Number(offlineModalBooking.remainingAmount || 0).toLocaleString("en-IN")}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5">
                  Payment Mode Received *
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setOfflineMethod("cash_at_hotel")}
                    className={`p-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                      offlineMethod === "cash_at_hotel"
                        ? "border-brand-600 bg-brand-50 text-brand-800"
                        : "border-line bg-white text-ink"
                    }`}
                  >
                    Cash at Property
                  </button>
                  <button
                    type="button"
                    onClick={() => setOfflineMethod("upi_at_hotel")}
                    className={`p-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                      offlineMethod === "upi_at_hotel"
                        ? "border-brand-600 bg-brand-50 text-brand-800"
                        : "border-line bg-white text-ink"
                    }`}
                  >
                    UPI at Property
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Receipt / UPI Ref Note (Optional)
                </label>
                <input
                  type="text"
                  value={offlineNotes}
                  onChange={(e) => setOfflineNotes(e.target.value)}
                  placeholder="e.g. Received via PhonePe at front desk"
                  className="w-full px-3 py-2 rounded-xl border border-line text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-line bg-surface/40 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOfflineModalBooking(null)}
                className="px-4 py-2 rounded-xl border border-line bg-white text-xs font-semibold text-ink cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={offlineSaving}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {offlineSaving ? "Recording..." : "Confirm Payment Received"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Transaction History */}
      {txHistoryBooking && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-line shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-line bg-surface/60 flex items-center justify-between">
              <h3 className="font-serif font-bold text-lg text-ink">Payment Transaction History</h3>
              <button
                type="button"
                onClick={() => setTxHistoryBooking(null)}
                className="text-muted hover:text-ink text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-5 space-y-3 max-h-[65vh] overflow-y-auto">
              {(txHistoryBooking.paymentTransactions || []).map((tx, idx) => (
                <div key={idx} className="p-3 rounded-xl border border-line bg-surface/40 text-xs space-y-1">
                  <div className="flex items-center justify-between font-bold text-ink">
                    <span className="capitalize">
                      {tx.type === "advance"
                        ? "Advance Payment"
                        : tx.type === "remaining"
                        ? "Remaining Balance"
                        : "Full Payment"}
                    </span>
                    <span className="text-emerald-700">₹{Number(tx.amount || 0).toLocaleString("en-IN")}</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-muted text-[11px]">
                    <span>
                      Method:{" "}
                      <strong className="text-ink uppercase">
                        {tx.method === "cash_at_hotel"
                          ? "Cash at Hotel"
                          : tx.method === "upi_at_hotel"
                          ? "UPI at Hotel"
                          : `Online (${tx.provider || "razorpay"})`}
                      </strong>
                    </span>
                    <span>
                      {tx.paidAt ? new Date(tx.paidAt).toLocaleString("en-IN") : ""}
                    </span>
                  </div>
                  {tx.paymentId && (
                    <div className="text-[11px] font-mono text-muted">Ref/ID: {tx.paymentId}</div>
                  )}
                  {tx.notes && <div className="text-[11px] text-ink/80">{tx.notes}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
