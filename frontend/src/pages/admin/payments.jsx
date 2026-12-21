"use client";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Eye,
  RefreshCw,
  Search,
  X,
  XCircle,
} from "lucide-react";
import api from "@/api/axios";

const SOURCE_BADGES = {
  checkout_order: { label: "Service Checkout", cls: "bg-purple-50 text-purple-800 border-purple-200" },
  booking: { label: "Direct Booking", cls: "bg-blue-50 text-blue-800 border-blue-200" },
  invitation: { label: "Digital Invitation", cls: "bg-rose-50 text-rose-800 border-rose-200" },
  vehicle: { label: "Vehicle Booking", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  event: { label: "Event Registration", cls: "bg-teal-50 text-teal-800 border-teal-200" },
};

const STATUS_BADGES = {
  paid: "bg-emerald-100 text-emerald-800 border-emerald-200",
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  failed: "bg-rose-100 text-rose-800 border-rose-200",
  refunded: "bg-slate-100 text-slate-700 border-slate-200",
};

function formatDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function escapeCsvCell(val) {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export default function AdminPaymentsPage() {
  const { t } = useTranslation("dashboard");
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState({
    totalRevenue: 0,
    totalTransactions: 0,
    paidCount: 0,
    pendingCount: 0,
    failedCount: 0,
    refundedCount: 0,
    bySource: {},
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [sourceFilter, setSourceFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedPayment, setSelectedPayment] = useState(null);

  const loadPayments = async () => {
    try {
      setLoading(true);
      setError("");
      const { data } = await api.get("/api/admin/payments");
      if (data?.ok) {
        setPayments(data.data?.payments || []);
        if (data.data?.summary) setSummary(data.data.summary);
      } else {
        setError(data?.error || t("admin.payments.errLoad"));
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message || t("admin.payments.errLoad"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayments();
  }, []);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (sourceFilter !== "all" && p.source !== sourceFilter) return false;
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (q) {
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
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [payments, sourceFilter, statusFilter, search]);

  const handleExportCsv = () => {
    const headers = [
      "Receipt",
      "Transaction ID",
      "Razorpay Order ID",
      "Source",
      "Customer Name",
      "Customer Email",
      "Customer Phone",
      "Service / Item",
      "Vendor",
      "Amount (INR)",
      "Status",
      "Raw Status",
      "Payment Date",
    ];
    const rows = filteredPayments.map((p) => [
      p.receipt,
      p.paymentId || p.transactionId,
      p.orderId,
      p.sourceLabel,
      p.customer?.name,
      p.customer?.email,
      p.customer?.phone,
      p.title,
      (p.vendorNames || []).join("; "),
      p.amount,
      p.status,
      p.rawStatus,
      formatDateTime(p.paymentDate),
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `beplanr-payments-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-brand-100">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-sm">
              <CreditCard className="w-4 h-4" />
            </span>
            <h1 className="font-serif font-bold text-2xl md:text-3xl text-ink">
              {t("admin.payments.title")}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-muted">{t("admin.payments.subtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredPayments.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-brand-200 bg-white hover:bg-brand-50 text-xs sm:text-sm font-semibold text-ink disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{t("admin.payments.exportCsvBtn")}</span>
          </button>
          <button
            type="button"
            onClick={loadPayments}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>{t("admin.payments.refreshBtn")}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-sm flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadPayments}
            className="px-3 py-1 rounded-lg bg-white border border-rose-200 text-xs font-bold"
          >
            Retry
          </button>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-2xl border border-brand-100 p-4 shadow-2xs col-span-2 sm:col-span-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            {t("admin.payments.stats.revenue")}
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            ₹{Number(summary.totalRevenue || 0).toLocaleString("en-IN")}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-brand-100 p-4 shadow-2xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            {t("admin.payments.stats.total")}
          </div>
          <div className="text-2xl font-bold text-ink mt-1">{summary.totalTransactions || 0}</div>
        </div>
        <div className="bg-white rounded-2xl border border-brand-100 p-4 shadow-2xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>{t("admin.payments.stats.paid")}</span>
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">{summary.paidCount || 0}</div>
        </div>
        <div className="bg-white rounded-2xl border border-brand-100 p-4 shadow-2xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>{t("admin.payments.stats.pending")}</span>
          </div>
          <div className="text-2xl font-bold text-amber-700 mt-1">{summary.pendingCount || 0}</div>
        </div>
        <div className="bg-white rounded-2xl border border-brand-100 p-4 shadow-2xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted flex items-center gap-1">
            <XCircle className="w-3.5 h-3.5 text-rose-600" />
            <span>{t("admin.payments.stats.failed")}</span>
          </div>
          <div className="text-2xl font-bold text-rose-700 mt-1">
            {(summary.failedCount || 0) + (summary.refundedCount || 0)}
          </div>
        </div>
      </div>

      {/* Category Breakdown Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "checkout_order", label: "Service Checkout" },
          { key: "booking", label: "Direct Bookings" },
          { key: "invitation", label: "Digital Invitations" },
          { key: "vehicle", label: "Vehicles" },
          { key: "event", label: "Events" },
        ].map((cat) => {
          const item = summary.bySource?.[cat.key] || { count: 0, revenue: 0 };
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => setSourceFilter((prev) => (prev === cat.key ? "all" : cat.key))}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                sourceFilter === cat.key
                  ? "bg-brand-600 text-white border-brand-600"
                  : "bg-white text-ink/80 border-brand-100 hover:bg-brand-50"
              }`}
            >
              {cat.label}: {item.count} (₹{Number(item.revenue || 0).toLocaleString("en-IN")})
            </button>
          );
        })}
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-2xl border border-brand-100 p-3.5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("admin.payments.searchPlaceholder")}
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-brand-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-brand-200 text-sm bg-white"
        >
          <option value="all">All Payment Sources</option>
          <option value="checkout_order">Service Checkout</option>
          <option value="booking">Direct Booking</option>
          <option value="invitation">Digital Invitations</option>
          <option value="vehicle">Vehicle Bookings</option>
          <option value="event">Event Registrations</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-brand-200 text-sm bg-white"
        >
          <option value="all">All Statuses</option>
          <option value="paid">Paid</option>
          <option value="pending">Pending / Attempted</option>
          <option value="failed">Failed</option>
          <option value="refunded">Refunded</option>
        </select>
      </div>

      {/* Transactions Table (Desktop) + Cards (Mobile) */}
      <div className="bg-white rounded-2xl border border-brand-100 shadow-sm overflow-hidden">
        {loading && payments.length === 0 ? (
          <div className="p-12 text-center text-muted text-sm">{t("admin.payments.loading")}</div>
        ) : filteredPayments.length === 0 ? (
          <div className="p-12 text-center text-muted text-sm">{t("admin.payments.empty")}</div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-brand-100">
              {filteredPayments.map((p) => {
                const badge = SOURCE_BADGES[p.source] || SOURCE_BADGES.booking;
                return (
                  <div key={`${p.source}-${p.id}`} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span
                          className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-md border ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        <h3 className="font-semibold text-sm text-ink mt-1 truncate">{p.title}</h3>
                        <p className="text-xs text-muted truncate">
                          {p.customer?.name} {p.customer?.phone ? `• ${p.customer.phone}` : ""}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-bold text-base text-ink">
                          ₹{Number(p.amount || 0).toLocaleString("en-IN")}
                        </div>
                        <span
                          className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase mt-0.5 ${
                            STATUS_BADGES[p.status] || STATUS_BADGES.pending
                          }`}
                        >
                          {p.status}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-muted pt-1">
                      <span className="font-mono truncate max-w-[180px]">{p.transactionId}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedPayment(p)}
                        className="text-brand-700 font-semibold hover:underline cursor-pointer"
                      >
                        View Details →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm text-ink/85">
                <thead className="bg-surface text-xs font-semibold text-muted uppercase tracking-wider border-b border-brand-100">
                  <tr>
                    <th className="px-5 py-3.5">{t("admin.payments.cols.txn")}</th>
                    <th className="px-5 py-3.5">{t("admin.payments.cols.customer")}</th>
                    <th className="px-5 py-3.5">{t("admin.payments.cols.service")}</th>
                    <th className="px-5 py-3.5">{t("admin.payments.cols.amount")}</th>
                    <th className="px-5 py-3.5">{t("admin.payments.cols.status")}</th>
                    <th className="px-5 py-3.5">{t("admin.payments.cols.date")}</th>
                    <th className="px-5 py-3.5 text-right">{t("admin.payments.cols.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-100/70">
                  {filteredPayments.map((p) => {
                    const badge = SOURCE_BADGES[p.source] || SOURCE_BADGES.booking;
                    return (
                      <tr key={`${p.source}-${p.id}`} className="hover:bg-brand-50/30 transition-colors">
                        <td className="px-5 py-4 align-top">
                          <div className="font-mono text-xs font-semibold text-ink">
                            {p.paymentId || p.transactionId}
                          </div>
                          <div className="font-mono text-[11px] text-muted mt-0.5">
                            {p.receipt}
                          </div>
                        </td>
                        <td className="px-5 py-4 align-top">
                          <div className="font-semibold text-ink">{p.customer?.name || "Customer"}</div>
                          <div className="text-xs text-muted truncate max-w-[190px]">
                            {p.customer?.email || "—"}
                          </div>
                          {p.customer?.phone && (
                            <div className="text-[11px] text-ink/70">{p.customer.phone}</div>
                          )}
                        </td>
                        <td className="px-5 py-4 align-top max-w-[260px]">
                          <span
                            className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-md border mb-1 ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                          <div className="font-medium text-ink line-clamp-1">{p.title}</div>
                          {p.subtitle && (
                            <div className="text-xs text-muted line-clamp-1">{p.subtitle}</div>
                          )}
                        </td>
                        <td className="px-5 py-4 align-top whitespace-nowrap">
                          <div className="font-bold text-ink font-sans">
                            ₹{Number(p.amount || 0).toLocaleString("en-IN")}
                          </div>
                          {p.discountAmount > 0 && (
                            <div className="text-[11px] text-emerald-700">
                              -₹{p.discountAmount.toLocaleString("en-IN")} off
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-4 align-top whitespace-nowrap">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border uppercase ${
                              STATUS_BADGES[p.status] || STATUS_BADGES.pending
                            }`}
                          >
                            {p.status}
                          </span>
                          {p.rawStatus &&
                            String(p.rawStatus).toLowerCase() !== p.status && (
                              <div className="text-[10px] text-muted mt-0.5 font-mono">
                                ({p.rawStatus})
                              </div>
                            )}
                        </td>
                        <td className="px-5 py-4 align-top text-xs text-ink/75 whitespace-nowrap">
                          {formatDateTime(p.paymentDate)}
                        </td>
                        <td className="px-5 py-4 align-top text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedPayment(p)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-brand-200 bg-white hover:bg-brand-50 text-xs font-semibold text-ink cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Details</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Payment Detail Modal */}
      {selectedPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white rounded-3xl border border-brand-100 w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-brand-100 flex items-center justify-between">
              <div>
                <h2 className="font-serif font-bold text-lg text-ink">
                  {t("admin.payments.detailTitle")}
                </h2>
                <p className="text-xs text-muted font-mono">{selectedPayment.receipt}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPayment(null)}
                className="p-2 rounded-xl hover:bg-surface cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm">
              <div className="flex items-center justify-between p-4 rounded-2xl bg-surface border border-brand-100">
                <div>
                  <div className="text-xs text-muted">{selectedPayment.sourceLabel}</div>
                  <div className="text-2xl font-bold text-ink">
                    ₹{Number(selectedPayment.amount || 0).toLocaleString("en-IN")}
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold border uppercase ${
                    STATUS_BADGES[selectedPayment.status] || STATUS_BADGES.pending
                  }`}
                >
                  {selectedPayment.status} ({selectedPayment.rawStatus})
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl border border-brand-100">
                  <div className="text-muted font-semibold mb-1">Customer Details</div>
                  <div className="font-bold text-ink">{selectedPayment.customer?.name}</div>
                  <div className="text-ink/80">{selectedPayment.customer?.email || "—"}</div>
                  <div className="text-ink/80">{selectedPayment.customer?.phone || "—"}</div>
                </div>
                <div className="p-3 rounded-xl border border-brand-100">
                  <div className="text-muted font-semibold mb-1">Gateway References</div>
                  <div className="font-mono text-[11px] break-all">
                    Pay ID: {selectedPayment.paymentId || "—"}
                  </div>
                  <div className="font-mono text-[11px] break-all">
                    Order ID: {selectedPayment.orderId || "—"}
                  </div>
                  <div className="text-[11px] text-muted mt-1">
                    {formatDateTime(selectedPayment.paymentDate)}
                  </div>
                </div>
              </div>

              {selectedPayment.vendorNames?.length > 0 && (
                <div className="text-xs text-ink/80">
                  <strong>Vendor(s):</strong> {selectedPayment.vendorNames.join(", ")}
                </div>
              )}

              {selectedPayment.failureReason && (
                <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-800">
                  <strong>Failure / Note:</strong> {selectedPayment.failureReason}
                </div>
              )}

              {Array.isArray(selectedPayment.itemsBreakdown) &&
                selectedPayment.itemsBreakdown.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-muted">
                      Line Items Breakdown
                    </div>
                    <div className="divide-y divide-brand-100 border border-brand-100 rounded-xl">
                      {selectedPayment.itemsBreakdown.map((item, i) => (
                        <div key={i} className="p-3 flex items-center justify-between gap-2 text-xs">
                          <div>
                            <div className="font-semibold text-ink">{item.title}</div>
                            <div className="text-muted">
                              {[item.packageName, item.vendorName, item.serviceDate]
                                .filter(Boolean)
                                .join(" • ")}
                            </div>
                          </div>
                          <div className="font-bold text-ink shrink-0">
                            ₹{Number(item.amount || 0).toLocaleString("en-IN")}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              <div className="p-3 rounded-xl bg-surface/60 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted">Subtotal</span>
                  <span>₹{Number(selectedPayment.subtotal || 0).toLocaleString("en-IN")}</span>
                </div>
                {selectedPayment.platformFee > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted">Platform Fee</span>
                    <span>₹{Number(selectedPayment.platformFee).toLocaleString("en-IN")}</span>
                  </div>
                )}
                {selectedPayment.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span>-₹{Number(selectedPayment.discountAmount).toLocaleString("en-IN")}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-ink border-t border-brand-100 pt-1">
                  <span>Total Amount</span>
                  <span>₹{Number(selectedPayment.amount || 0).toLocaleString("en-IN")}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
