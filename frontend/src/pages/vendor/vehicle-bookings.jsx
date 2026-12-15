"use client";
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "@/api/axios";
import { useDispatch, useSelector } from "react-redux";
import { useAuth } from "@/context/AuthContext";
import {
  fetchVendorData,
  hasFreshVendorKeys,
  invalidateVendorBookings,
  selectVendorSlice,
} from "@/store/vendorSlice";
import { useTranslation } from "react-i18next";

export default function VendorVehicleBookingsPage() {
  const { t } = useTranslation("dashboard");
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useAuth();
  const userId = user?.id || user?._id || null;
  const vendorState = useSelector(selectVendorSlice);

  const bookings = vendorState.vehicleBookings?.data?.bookings || [];
  const stats = vendorState.vehicleBookings?.data?.stats || null;
  const [loading, setLoading] = useState(
    () => !hasFreshVendorKeys(vendorState, ["vehicleBookings"])
  );
  const [filterStatus, setFilterStatus] = useState("all");

  // Modal response state
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [actionType, setActionType] = useState(""); // "CONFIRM" | "REJECT" | "QUOTE" | "COMPLETE"
  const [responseNotes, setResponseNotes] = useState("");
  const [quotedAmount, setQuotedAmount] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const loadBookings = async (force = true) => {
    try {
      if (!force && hasFreshVendorKeys(vendorState, ["vehicleBookings"])) {
        setLoading(false);
        return;
      }
      if (force) dispatch(invalidateVendorBookings());
      else setLoading(true);
      await dispatch(fetchVendorData({ keys: ["vehicleBookings"], force, userId }));
    } catch (err) {
      console.error("Failed to load owner vehicle bookings:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBookings(false);
  }, [userId]);

  const openRespondModal = (b, action) => {
    setSelectedBooking(b);
    setActionType(action);
    setResponseNotes("");
    setQuotedAmount(b.priceBreakdown?.quotedAmount || b.priceBreakdown?.totalAmount || "");
    setActionError("");
  };

  const closeRespondModal = () => {
    setSelectedBooking(null);
    setActionType("");
    setActionError("");
  };

  const handleActionSubmit = async (e) => {
    e.preventDefault();
    if (!selectedBooking) return;

    try {
      setActionBusy(true);
      setActionError("");

      const payload = {
        action: actionType,
        notes: responseNotes,
        quotedAmount: actionType === "QUOTE" ? Number(quotedAmount) : undefined,
      };

      const res = await api.patch(
        `/api/vehicles/bookings/${selectedBooking._id}/respond`,
        payload
      );

      if (res.data?.ok) {
        closeRespondModal();
        loadBookings();
      } else {
        setActionError(res.data?.error || t("vendor.vehicleBookings.actionFailed"));
      }
    } catch (err) {
      setActionError(err.response?.data?.error || err.message || t("vendor.vehicleBookings.actionFailed"));
    } finally {
      setActionBusy(false);
    }
  };

  const filteredBookings = bookings.filter((b) => {
    if (filterStatus === "all") return true;
    return b.status?.toLowerCase() === filterStatus.toLowerCase();
  });

  const getStatusBadge = (status) => {
    const s = String(status).toUpperCase();
    if (s === "CONFIRMED") return { bg: "#ECFDF5", text: "#065F46", label: `🟢 ${t("common.confirmed")}` };
    if (s === "QUOTED") return { bg: "#EFF6FF", text: "#1E40AF", label: `💬 ${t("vendor.vehicleBookings.statusQuoted")}` };
    if (s === "IN_PROGRESS") return { bg: "#FEF3C7", text: "#92400E", label: `🟡 ${t("vendor.vehicleBookings.statusInProgress")}` };
    if (s === "COMPLETED") return { bg: "#F3F4F6", text: "#374151", label: `✓ ${t("common.completed")}` };
    if (s === "CANCELLED") return { bg: "#FEE2E2", text: "#991B1B", label: `🔴 ${t("common.cancelled")}` };
    if (s === "REJECTED") return { bg: "#FEE2E2", text: "#991B1B", label: `✕ ${t("common.rejected")}` };
    return { bg: "#FFFBEB", text: "#854D0E", label: `⏳ ${t("common.pending")}` };
  };

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24, flexWrap: "wrap", gap: 12 }}>
        <div>
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/vendor/items"))}
            className="text-xs font-medium text-brand-700 hover:text-brand-900 mb-1.5 inline-flex items-center gap-1 cursor-pointer"
          >
            {t("common.back")}
          </button>
          <h1 style={{ margin: "0 0 4px", fontSize: 24, color: "#111827" }}>
            {t("vendor.vehicleBookings.title")}
          </h1>
          <p style={{ margin: 0, color: "#6B7280", fontSize: 14 }}>
            {t("vendor.vehicleBookings.subtitle")}
          </p>
        </div>
      </div>

      {/* KPI Stats Cards */}
      {stats && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 24 }}>
          <div style={{ background: "#fff", padding: "18px 20px", borderRadius: 12, border: "1px solid #E5E7EB" }}>
            <div style={{ fontSize: 12, color: "#6B7280", fontWeight: 700, textTransform: "uppercase" }}>{t("vendor.vehicleBookings.kpiTotalRequests")}</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: "#111827", marginTop: 4 }}>{stats.totalBookings}</div>
          </div>

          <div style={{ background: "#fff", padding: "18px 20px", borderRadius: 12, border: "1px solid #E5E7EB" }}>
            <div style={{ fontSize: 12, color: "#854D0E", fontWeight: 700, textTransform: "uppercase" }}>{t("vendor.vehicleBookings.kpiPendingActions")}</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: "#D97706", marginTop: 4 }}>{stats.pendingCount}</div>
          </div>

          <div style={{ background: "#fff", padding: "18px 20px", borderRadius: 12, border: "1px solid #E5E7EB" }}>
            <div style={{ fontSize: 12, color: "#065F46", fontWeight: 700, textTransform: "uppercase" }}>{t("vendor.vehicleBookings.kpiConfirmedTrips")}</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: "#059669", marginTop: 4 }}>{stats.confirmedCount}</div>
          </div>

          <div style={{ background: "#fff", padding: "18px 20px", borderRadius: 12, border: "1px solid #E5E7EB" }}>
            <div style={{ fontSize: 12, color: "#6B7280", fontWeight: 700, textTransform: "uppercase" }}>{t("vendor.vehicleBookings.kpiTotalEarnings")}</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: "var(--pink-700, #8B1E3F)", marginTop: 4 }}>
              ₹{stats.totalEarnings?.toLocaleString("en-IN") || 0}
            </div>
          </div>
        </div>
      )}

      {/* Status Filter Tabs */}
      <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
        {[
          { id: "all", label: t("vendor.vehicleBookings.tabAll") },
          { id: "pending", label: t("common.pending") },
          { id: "confirmed", label: t("common.confirmed") },
          { id: "completed", label: t("common.completed") },
          { id: "cancelled", label: t("vendor.vehicleBookings.tabCancelledRejected") },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterStatus(tab.id)}
            style={{
              padding: "6px 16px",
              borderRadius: 20,
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
              border: filterStatus === tab.id ? "1px solid var(--pink-700, #8B1E3F)" : "1px solid #D1D5DB",
              background: filterStatus === tab.id ? "var(--pink-50, #FDF2F4)" : "#fff",
              color: filterStatus === tab.id ? "var(--pink-700, #8B1E3F)" : "#4B5563",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Bookings List */}
      {loading ? (
        <div style={{ padding: "60px 0", textAlign: "center", color: "#666" }}>
          {t("vendor.vehicleBookings.loading")}
        </div>
      ) : filteredBookings.length === 0 ? (
        <div
          style={{
            background: "#fff",
            padding: "60px 20px",
            borderRadius: 16,
            textAlign: "center",
            border: "1px dashed #D1D5DB",
          }}
        >
          <div style={{ fontSize: 44, marginBottom: 12 }}>📋</div>
          <h3 style={{ margin: "0 0 6px", color: "#374151" }}>{t("vendor.vehicleBookings.emptyTitle")}</h3>
          <p style={{ color: "#6B7280", margin: 0, fontSize: 14 }}>
            {t("vendor.vehicleBookings.emptyDesc")}
          </p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          {filteredBookings.map((b) => {
            const badge = getStatusBadge(b.status);
            const isRental = b.serviceType === "RENTAL";
            const v = b.vehicle || {};

            return (
              <div
                key={b._id}
                style={{
                  background: "#fff",
                  borderRadius: 14,
                  border: "1px solid #E5E7EB",
                  padding: "20px 24px",
                  boxShadow: "0 2px 6px rgba(0,0,0,0.02)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    marginBottom: 14,
                    flexWrap: "wrap",
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                      <span
                        style={{
                          background: isRental ? "#EEF2FF" : "#FEF3C7",
                          color: isRental ? "#3730A3" : "#92400E",
                          padding: "2px 8px",
                          borderRadius: 6,
                          fontSize: 11,
                          fontWeight: 700,
                        }}
                      >
                        {isRental ? t("vendor.vehicleBookings.badgeRental") : t("vendor.vehicleBookings.badgeTransport")}
                      </span>
                      <span style={{ fontSize: 13, fontWeight: 700, color: "#111827" }}>
                        {t("vendor.vehicleBookings.refLabel")} {b.bookingRef}
                      </span>
                      <span style={{ fontSize: 12, color: "#6B7280" }}>
                        {new Date(b.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <h3 style={{ margin: "2px 0 0", fontSize: 18, color: "#111827" }}>
                      {v.name} ({v.registrationNumber})
                    </h3>
                  </div>

                  <span
                    style={{
                      background: badge.bg,
                      color: badge.text,
                      padding: "4px 12px",
                      borderRadius: 20,
                      fontSize: 13,
                      fontWeight: 700,
                    }}
                  >
                    {badge.label}
                  </span>
                </div>

                {/* Details Breakdown */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 16 }}>
                  <div>
                    <span style={{ fontSize: 11, color: "#9CA3AF", textTransform: "uppercase", display: "block" }}>
                      {t("vendor.vehicleBookings.customerContactLabel")}
                    </span>
                    <span style={{ fontSize: 14, fontWeight: 700, color: "#111827", display: "block" }}>
                      {b.customerName}
                    </span>
                    <span style={{ fontSize: 13, color: "#4B5563" }}>
                      📞 {b.customerPhone} · {b.customerEmail}
                    </span>
                  </div>

                  {isRental ? (
                    <div>
                      <span style={{ fontSize: 11, color: "#9CA3AF", textTransform: "uppercase", display: "block" }}>
                        {t("vendor.vehicleBookings.rentalTimingLabel")}
                      </span>
                      <span style={{ fontSize: 13, fontWeight: 600, color: "#111827", display: "block" }}>
                        {b.rentalDetails?.startDate ? new Date(b.rentalDetails.startDate).toLocaleString() : "—"} {t("vendor.vehicleBookings.toConnector")}{" "}
                        {b.rentalDetails?.endDate ? new Date(b.rentalDetails.endDate).toLocaleString() : "—"}
                      </span>
                      <span style={{ fontSize: 12, color: "#6B7280" }}>
                        {t("vendor.vehicleBookings.pickupLabel")} {b.rentalDetails?.pickupLocation || t("vendor.vehicleBookings.pickupBase")} · {b.rentalDetails?.selfDrive ? t("vendor.vehicleBookings.selfDrive") : t("vendor.vehicleBookings.withChauffeur")}
                      </span>
                    </div>
                  ) : (
                    <div>
                      <span style={{ fontSize: 11, color: "#9CA3AF", textTransform: "uppercase", display: "block" }}>
                        {t("vendor.vehicleBookings.tripRouteLabel")}
                      </span>
                      <span style={{ fontSize: 13, fontWeight: 600, color: "#111827", display: "block" }}>
                        {b.transportDetails?.travelDate ? new Date(b.transportDetails.travelDate).toLocaleDateString() : "—"} @ {b.transportDetails?.pickupTime}
                      </span>
                      <span style={{ fontSize: 12, color: "#4B5563" }}>
                        {b.transportDetails?.pickupAddress} → {b.transportDetails?.destinationAddress}
                      </span>
                      <span style={{ fontSize: 11, color: "#6B7280", display: "block" }}>
                        ({t("vendor.vehicleBookings.passengersCount", { count: b.transportDetails?.passengers })} · {b.transportDetails?.tripType})
                      </span>
                    </div>
                  )}

                  <div>
                    <span style={{ fontSize: 11, color: "#9CA3AF", textTransform: "uppercase", display: "block" }}>
                      {t("vendor.vehicleBookings.priceEstimateLabel")}
                    </span>
                    <span style={{ fontSize: 18, fontWeight: 800, color: "var(--pink-700, #8B1E3F)" }}>
                      ₹{b.priceBreakdown?.totalAmount?.toLocaleString("en-IN") || t("vendor.vehicleBookings.quotePending")}
                    </span>
                    {b.priceBreakdown?.quotedAmount && (
                      <div style={{ fontSize: 12, color: "#1E40AF" }}>
                        {t("vendor.vehicleBookings.quoteLabel")} ₹{b.priceBreakdown.quotedAmount.toLocaleString("en-IN")}
                      </div>
                    )}
                  </div>
                </div>

                {/* Special Notes if any */}
                {(b.transportDetails?.specialNotes || b.ownerResponseNotes) && (
                  <div style={{ background: "#F9FAFB", padding: "10px 14px", borderRadius: 8, fontSize: 12, color: "#4B5563", marginBottom: 14 }}>
                    {b.transportDetails?.specialNotes && (
                      <div>
                        <b>{t("vendor.vehicleBookings.clientInstructionsLabel")}</b> {b.transportDetails.specialNotes}
                      </div>
                    )}
                    {b.ownerResponseNotes && (
                      <div>
                        <b>{t("vendor.vehicleBookings.providerResponseLabel")}</b> {b.ownerResponseNotes}
                      </div>
                    )}
                  </div>
                )}

                {/* Response Action Buttons */}
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, flexWrap: "wrap", borderTop: "1px solid #F3F4F6", paddingTop: 12 }}>
                  {b.status === "PENDING" && (
                    <>
                      <button
                        type="button"
                        onClick={() => openRespondModal(b, "CONFIRM")}
                        className="btn btn-primary"
                        style={{ fontSize: 12, padding: "6px 14px" }}
                      >
                        ✓ {t("vendor.vehicleBookings.acceptConfirmBtn")}
                      </button>

                      <button
                        type="button"
                        onClick={() => openRespondModal(b, "QUOTE")}
                        style={{
                          fontSize: 12,
                          padding: "6px 14px",
                          borderRadius: 6,
                          border: "1px solid #3B82F6",
                          background: "#EFF6FF",
                          color: "#1D4ED8",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        💬 {t("vendor.vehicleBookings.submitQuoteBtn")}
                      </button>

                      <button
                        type="button"
                        onClick={() => openRespondModal(b, "REJECT")}
                        style={{
                          fontSize: 12,
                          padding: "6px 12px",
                          borderRadius: 6,
                          border: "1px solid #FCA5A5",
                          background: "#fff",
                          color: "#DC2626",
                          cursor: "pointer",
                        }}
                      >
                        ✕ {t("vendor.vehicleBookings.declineBtn")}
                      </button>
                    </>
                  )}

                  {b.status === "CONFIRMED" && (
                    <>
                      <button
                        type="button"
                        onClick={() => openRespondModal(b, "COMPLETE")}
                        style={{
                          fontSize: 12,
                          padding: "6px 14px",
                          borderRadius: 6,
                          border: "1px solid #10B981",
                          background: "#ECFDF5",
                          color: "#065F46",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        ✓ {t("vendor.vehicleBookings.markCompletedBtn")}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ============================================================ */}
      {/* ACTION MODAL (CONFIRM / QUOTE / REJECT / COMPLETE) */}
      {/* ============================================================ */}
      {selectedBooking && actionType && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.6)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: 16,
          }}
        >
          <div
            style={{
              background: "#fff",
              borderRadius: 16,
              width: "100%",
              maxWidth: 500,
              padding: "24px",
              boxShadow: "0 20px 40px rgba(0,0,0,0.2)",
            }}
          >
            <h3 style={{ margin: "0 0 8px", fontSize: 18, color: "#111827" }}>
              {actionType === "CONFIRM" && t("vendor.vehicleBookings.modalConfirmTitle")}
              {actionType === "QUOTE" && t("vendor.vehicleBookings.modalQuoteTitle")}
              {actionType === "REJECT" && t("vendor.vehicleBookings.modalRejectTitle")}
              {actionType === "COMPLETE" && t("vendor.vehicleBookings.modalCompleteTitle")}
            </h3>
            <p style={{ margin: "0 0 16px", fontSize: 13, color: "#6B7280" }}>
              {t("vendor.vehicleBookings.bookingRefLabel")} <b>{selectedBooking.bookingRef}</b> · {selectedBooking.vehicle?.name}
            </p>

            {actionError && (
              <div style={{ background: "#FEE2E2", color: "#991B1B", padding: "8px 12px", borderRadius: 6, fontSize: 13, marginBottom: 14 }}>
                {actionError}
              </div>
            )}

            <form onSubmit={handleActionSubmit}>
              {actionType === "QUOTE" && (
                <div style={{ marginBottom: 14 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                    {t("vendor.vehicleBookings.quoteAmountLabel")}
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={quotedAmount}
                    onChange={(e) => setQuotedAmount(e.target.value)}
                    placeholder={t("vendor.vehicleBookings.quoteAmountPlaceholder")}
                    style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB" }}
                  />
                </div>
              )}

              <div style={{ marginBottom: 18 }}>
                <label style={{ fontSize: 12, fontWeight: 700, display: "block", marginBottom: 4 }}>
                  {actionType === "REJECT" ? t("vendor.vehicleBookings.declineReasonLabel") : t("vendor.vehicleBookings.messageCustomerLabel")}
                </label>
                <textarea
                  rows={3}
                  required={actionType === "REJECT"}
                  value={responseNotes}
                  onChange={(e) => setResponseNotes(e.target.value)}
                  placeholder={
                    actionType === "REJECT"
                      ? t("vendor.vehicleBookings.declineReasonPlaceholder")
                      : t("vendor.vehicleBookings.messageCustomerPlaceholder")
                  }
                  style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #D1D5DB", resize: "none" }}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button type="button" onClick={closeRespondModal} className="btn btn-ghost" style={{ padding: "8px 16px" }}>
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="btn btn-primary"
                  style={{
                    padding: "8px 20px",
                    background: actionType === "REJECT" ? "#DC2626" : undefined,
                  }}
                >
                  {actionBusy ? t("common.processing") : t("vendor.vehicleBookings.submitResponseBtn")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
