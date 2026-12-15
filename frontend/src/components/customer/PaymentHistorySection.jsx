import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { FileText, CreditCard, Download, CheckCircle2, AlertCircle, Clock } from "lucide-react";
import api from "@/api/axios";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/ToastProvider";
import { fetchPaymentHistory, selectCustomerPayments } from "@/store/customerSlice";

export default function PaymentHistorySection() {
  const dispatch = useDispatch();
  const { t, i18n } = useTranslation("marketplace");
  const { user } = useAuth();
  const { showToast } = useToast();
  const payments = useSelector(selectCustomerPayments);
  const loading = useSelector((s) => s.customer.paymentsLoading);
  const [downloadingId, setDownloadingId] = useState(null);

  const dateLocale = i18n.language === "hi" ? "hi-IN" : "en-IN";
  const getPaymentStatusLabel = (statusValue) => {
    const st = String(statusValue || "").toLowerCase();
    if (st === "paid") return t("customerPortal.payments.status.paid");
    if (st === "failed") return t("customerPortal.payments.status.failed");
    if (st === "pending") return t("customerPortal.payments.status.pending");
    if (st === "refunded") return t("customerPortal.payments.status.refunded");
    return statusValue;
  };

  useEffect(() => {
    if (user) {
      dispatch(fetchPaymentHistory());
    }
  }, [user, dispatch]);

  const handleDownloadReceipt = async (payment) => {
    setDownloadingId(payment._id);
    try {
      const { data } = await api.get(`/api/customer/payments/${payment._id}/receipt`);
      if (!data?.ok || !data.data?.receipt) {
        throw new Error(data?.error || t("customerPortal.payments.errors.receiptUnavailable"));
      }
      const r = data.data.receipt;
      const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${t("customerPortal.payments.receiptHtml.title", { receiptNumber: r.receiptNumber })}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; padding: 32px; color: #111827; max-width: 760px; margin: 0 auto; }
    .top { display: flex; justify-content: space-between; border-bottom: 2px solid #f3e8ff; padding-bottom: 16px; margin-bottom: 20px; }
    h1 { color: #8B1E3F; margin: 0; font-size: 24px; }
    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
    th, td { padding: 10px 8px; border-bottom: 1px solid #e5e7eb; text-align: left; font-size: 13px; }
    th { background: #fdf2f8; color: #8B1E3F; text-transform: uppercase; font-size: 11px; }
    .total { margin-top: 20px; text-align: right; font-size: 18px; font-weight: 800; color: #8B1E3F; }
  </style>
</head>
<body>
  <div class="top">
    <div>
      <h1>${t("customerPortal.payments.receiptHtml.heading")}</h1>
      <div>${t("customerPortal.payments.receiptHtml.receiptLabel")} <strong>${r.receiptNumber}</strong></div>
      <div>${t("customerPortal.payments.receiptHtml.transactionIdLabel")} <strong>${r.transactionId}</strong></div>
    </div>
    <div style="text-align:right;font-size:13px;">
      <div>${t("customerPortal.payments.receiptHtml.dateLabel")} ${new Date(r.paidAt).toLocaleDateString(dateLocale)}</div>
      <div>${t("customerPortal.payments.receiptHtml.statusLabel")} ${String(r.status || "").toUpperCase()}</div>
    </div>
  </div>
  <div style="font-size:13px;">
    <strong>${t("customerPortal.payments.receiptHtml.customerLabel")}</strong> ${r.customer?.name || ""} (${r.customer?.phone || ""})<br/>
    ${r.customer?.email || ""}<br/>
    ${r.customer?.address || ""}
  </div>
  <table>
    <thead><tr><th>${t("customerPortal.payments.receiptHtml.colService")}</th><th>${t("customerPortal.payments.receiptHtml.colVendor")}</th><th>${t("customerPortal.payments.receiptHtml.colPackage")}</th><th>${t("customerPortal.payments.receiptHtml.colDate")}</th><th style="text-align:right">${t("customerPortal.payments.receiptHtml.colAmount")}</th></tr></thead>
    <tbody>
      ${(r.items || [])
        .map(
          (i) => `<tr>
            <td>${i.title}</td>
            <td>${i.vendorName || t("customerPortal.payments.receiptHtml.verifiedPartnerFallback")}</td>
            <td>${i.packageName || t("customerPortal.payments.receiptHtml.standardFallback")}</td>
            <td>${i.serviceDate || "—"}</td>
            <td style="text-align:right">₹${Number(i.lineTotal || 0).toLocaleString("en-IN")}</td>
          </tr>`
        )
        .join("")}
    </tbody>
  </table>
  <div class="total">${t("customerPortal.payments.receiptHtml.totalPaid", {
    amount: Number(r.totalAmount || 0).toLocaleString("en-IN"),
  })}</div>
</body>
</html>`;
      const blob = new Blob([html], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Beplanr-Receipt-${r.receiptNumber}.html`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(t("customerPortal.payments.toasts.downloadSuccess"), "success");
    } catch (err) {
      showToast(err?.response?.data?.error || err.message || t("customerPortal.payments.toasts.downloadError"), "error");
    } finally {
      setDownloadingId(null);
    }
  };

  if (loading && payments.length === 0) {
    return (
      <div className="space-y-3">
        {[1, 2].map((n) => (
          <div key={n} className="h-24 rounded-2xl bg-white border border-brand-100 animate-pulse" />
        ))}
      </div>
    );
  }

  if (payments.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-brand-100 p-10 text-center space-y-3">
        <div className="w-14 h-14 mx-auto rounded-full bg-brand-50 text-brand-600 flex items-center justify-center">
          <CreditCard className="w-7 h-7" />
        </div>
        <h3 className="font-serif text-xl font-bold text-ink">
          {t("customerPortal.payments.empty.title")}
        </h3>
        <p className="text-sm text-muted max-w-md mx-auto">
          {t("customerPortal.payments.empty.description")}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {payments.map((p) => {
        const isPaid = p.status === "paid";
        const isFailed = p.status === "failed";
        const bookingCount = p.bookingIds?.length || 1;
        return (
          <div
            key={p._id}
            className="bg-white rounded-2xl border border-brand-100 p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-bold text-brand-700 bg-brand-50 px-2.5 py-0.5 rounded-full border border-brand-200">
                  {p.receipt}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize border ${
                    isPaid
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : isFailed
                      ? "bg-rose-50 text-rose-700 border-rose-200"
                      : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}
                >
                  {isPaid ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : isFailed ? (
                    <AlertCircle className="w-3 h-3" />
                  ) : (
                    <Clock className="w-3 h-3" />
                  )}
                  {getPaymentStatusLabel(p.status)}
                </span>
              </div>

              <div className="font-semibold text-sm text-ink truncate">
                {(p.serviceTitles || []).join(", ") || t("customerPortal.payments.weddingServiceFallback")}
              </div>

              <div className="text-xs text-muted flex flex-wrap items-center gap-2">
                <span>
                  {t("customerPortal.payments.txnIdLabel")} <b className="font-mono text-ink/80">{p.transactionId}</b>
                </span>
                <span>•</span>
                <span>
                  {p.paymentDate
                    ? new Date(p.paymentDate).toLocaleString(dateLocale, {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })
                    : "—"}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
              <div className="text-left sm:text-right">
                <div className="text-lg font-extrabold text-ink">
                  ₹{Number(p.amount || 0).toLocaleString("en-IN")}
                </div>
                <div className="text-[11px] text-muted">
                  {bookingCount === 1
                    ? t("customerPortal.payments.bookingSingle", { count: bookingCount })
                    : t("customerPortal.payments.bookingPlural", { count: bookingCount })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleDownloadReceipt(p)}
                disabled={downloadingId === p._id}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-brand-200 bg-brand-50/50 hover:bg-brand-100 text-brand-800 text-xs font-bold transition cursor-pointer disabled:opacity-50"
              >
                {downloadingId === p._id ? (
                  <FileText className="w-3.5 h-3.5 animate-pulse" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{t("customerPortal.payments.receiptBtn")}</span>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
