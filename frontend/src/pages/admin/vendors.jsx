"use client";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import api from "@/api/axios";

export default function AdminVendors() {
  const { t } = useTranslation("dashboard");
  const [vendors, setVendors] = useState([]);
  const [counts, setCounts] = useState({ total: 0, underReview: 0, approved: 0, incomplete: 0, rejected: 0 });
  const [filterStatus, setFilterStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  // Detail Modal State
  const [selectedVendorId, setSelectedVendorId] = useState(null);
  const [vendorDetail, setVendorDetail] = useState(null);
  const [detailTab, setDetailTab] = useState("profile");
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [sendingLoginId, setSendingLoginId] = useState(null);
  const [showMaskedAccount, setShowMaskedAccount] = useState(true);

  // Rejection modal prompt state
  const [rejectPrompt, setRejectPrompt] = useState({
    open: false,
    type: "", // "vendor", "document", "bank"
    docType: "",
    title: "",
    reason: "",
  });

  const loadVendors = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filterStatus && filterStatus !== "all") params.append("status", filterStatus);
      if (search.trim()) params.append("search", search.trim());

      const { data } = await api.get(`/api/admin/vendors?${params.toString()}`);
      if (data.ok) {
        setVendors(data.data.vendors);
        if (data.data.counts) setCounts(data.data.counts);
      }
    } catch (err) {
      console.error("Failed to load vendors:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVendors();
  }, [filterStatus]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadVendors();
  };

  const openVendorDetail = async (id) => {
    setSelectedVendorId(id);
    setDetailTab("profile");
    setLoadingDetail(true);
    try {
      const { data } = await api.get(`/api/admin/vendors/${id}`);
      if (data.ok) {
        setVendorDetail(data.data);
      }
    } catch (err) {
      alert(t("admin.vendors.errors.loadDetailFailed") + err.message);
    } finally {
      setLoadingDetail(false);
    }
  };

  const closeVendorDetail = () => {
    setSelectedVendorId(null);
    setVendorDetail(null);
    loadVendors();
  };

  // Document verification action
  const handleReviewDocument = async (docType, action, rejectionReason = "") => {
    if (!selectedVendorId) return;
    setActionBusy(true);
    try {
      const { data } = await api.put(`/api/admin/vendors/${selectedVendorId}/documents/${docType}`, {
        action,
        rejectionReason,
      });
      if (!data.ok) throw new Error(data.error);

      // Refresh detail
      const res = await api.get(`/api/admin/vendors/${selectedVendorId}`);
      if (res.data.ok) setVendorDetail(res.data.data);

      setRejectPrompt({ open: false, type: "", docType: "", title: "", reason: "" });
    } catch (err) {
      alert(t("admin.vendors.errors.actionFailed") + err.message);
    } finally {
      setActionBusy(false);
    }
  };

  // Bank verification action
  const handleReviewBank = async (action, rejectionReason = "") => {
    if (!selectedVendorId) return;
    setActionBusy(true);
    try {
      const { data } = await api.put(`/api/admin/vendors/${selectedVendorId}/bank-details`, {
        action,
        rejectionReason,
      });
      if (!data.ok) throw new Error(data.error);

      const res = await api.get(`/api/admin/vendors/${selectedVendorId}`);
      if (res.data.ok) setVendorDetail(res.data.data);

      setRejectPrompt({ open: false, type: "", docType: "", title: "", reason: "" });
    } catch (err) {
      alert(t("admin.vendors.errors.actionFailed") + err.message);
    } finally {
      setActionBusy(false);
    }
  };

  // Final vendor status update
  const handleUpdateVendorStatus = async (status, rejectionReason = "") => {
    const vendorId = selectedVendorId;
    if (!vendorId) return;
    setActionBusy(true);
    try {
      const { data } = await api.put(`/api/admin/vendors/${vendorId}/status`, {
        status,
        rejectionReason,
      });
      if (!data.ok) throw new Error(data.error);

      // Refresh detail & list
      const res = await api.get(`/api/admin/vendors/${vendorId}`);
      if (res.data.ok) setVendorDetail(res.data.data);
      loadVendors();

      setRejectPrompt({ open: false, type: "", docType: "", title: "", reason: "" });
      alert(t("admin.vendors.feedback.statusUpdated", { status: status.toUpperCase() }));
    } catch (err) {
      alert(t("admin.vendors.errors.statusUpdateFailed") + err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleSendLoginMail = async (vendorId, vendor = {}) => {
    if (!vendorId || sendingLoginId) return;
    const emailHint = vendor?.email || "";
    const label = vendor.businessName || vendor.ownerName || vendor.name || t("admin.vendors.thisVendor");
    const confirmed = window.confirm(
      t("admin.vendors.confirmSendLogin", { email: emailHint || t("admin.vendors.thisVendor"), label })
    );
    if (!confirmed) return;

    setSendingLoginId(vendorId);
    setActionBusy(true);
    try {
      const { data } = await api.post(`/api/admin/vendors/${vendorId}/send-login`);
      if (!data.ok) throw new Error(data.error);
      alert(data.message || t("admin.vendors.feedback.loginSent", { email: emailHint }));
      await loadVendors();
      if (selectedVendorId === vendorId) {
        const res = await api.get(`/api/admin/vendors/${vendorId}`);
        if (res.data.ok) setVendorDetail(res.data.data);
      }
    } catch (err) {
      alert(t("admin.vendors.errors.sendLoginFailed") + err.message);
    } finally {
      setSendingLoginId(null);
      setActionBusy(false);
    }
  };

  // Quick 1-click vendor approval from table
  const handleQuickApprove = async (vendorId, businessName = "") => {
    setActionBusy(true);
    try {
      const { data } = await api.put(`/api/admin/vendors/${vendorId}/status`, {
        status: "approved",
      });
      if (!data.ok) throw new Error(data.error);
      await loadVendors();
      alert(t("admin.vendors.feedback.approvedUnlocked", { name: businessName ? `"${businessName}"` : "" }));
    } catch (err) {
      alert(t("admin.vendors.errors.approvalFailed") + err.message);
    } finally {
      setActionBusy(false);
    }
  };

  const formatAccountNumber = (acc) => {
    if (!acc) return "—";
    if (!showMaskedAccount) return acc;
    if (acc.length <= 4) return acc;
    return "••••••••" + acc.slice(-4);
  };

  const getBadgeStyle = (status) => {
    switch (status) {
      case "verified":
      case "approved":
        return "bg-emerald-100 text-emerald-800 border-emerald-200";
      case "rejected":
        return "bg-rose-100 text-rose-800 border-rose-200";
      case "under_review":
        return "bg-blue-100 text-blue-800 border-blue-200";
      default:
        return "bg-amber-100 text-amber-800 border-amber-200";
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink">{t("admin.vendors.title")}</h1>
          <p className="text-sm text-muted mt-0.5">
            {t("admin.vendors.subtitle")}
          </p>
        </div>
        <Link
          to="/admin/hotels"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-700 hover:to-brand-800 text-white font-bold text-xs sm:text-sm shadow-md shadow-brand-500/20 transition self-start sm:self-auto shrink-0"
        >
          <span>🏨 {t("admin.vendors.manageHotelsBtn")}</span>
          <span>→</span>
        </Link>
      </div>

      {/* High-level status cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5 sm:gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-100 shadow-sm flex flex-col justify-between">
          <div className="text-xs text-muted font-semibold uppercase tracking-wider">{t("admin.vendors.stats.total")}</div>
          <b className="text-2xl sm:text-3xl font-extrabold text-ink mt-2 font-sans">{counts.total}</b>
        </div>
        <div className="bg-blue-50/70 p-4 sm:p-5 rounded-2xl border border-blue-200 shadow-sm flex flex-col justify-between">
          <div className="text-xs text-blue-800 font-semibold uppercase tracking-wider">{t("admin.vendors.stats.underReview")}</div>
          <b className="text-2xl sm:text-3xl font-extrabold text-blue-700 mt-2 font-sans">{counts.underReview}</b>
        </div>
        <div className="bg-emerald-50/70 p-4 sm:p-5 rounded-2xl border border-emerald-200 shadow-sm flex flex-col justify-between">
          <div className="text-xs text-emerald-800 font-semibold uppercase tracking-wider">{t("admin.vendors.stats.approved")}</div>
          <b className="text-2xl sm:text-3xl font-extrabold text-emerald-700 mt-2 font-sans">{counts.approved}</b>
        </div>
        <div className="bg-amber-50/70 p-4 sm:p-5 rounded-2xl border border-amber-200 shadow-sm flex flex-col justify-between">
          <div className="text-xs text-amber-800 font-semibold uppercase tracking-wider">{t("admin.vendors.stats.incomplete")}</div>
          <b className="text-2xl sm:text-3xl font-extrabold text-amber-700 mt-2 font-sans">{counts.incomplete}</b>
        </div>
        <div className="bg-rose-50/70 p-4 sm:p-5 rounded-2xl border border-rose-200 shadow-sm flex flex-col justify-between">
          <div className="text-xs text-rose-800 font-semibold uppercase tracking-wider">{t("admin.vendors.stats.rejected")}</div>
          <b className="text-2xl sm:text-3xl font-extrabold text-rose-700 mt-2 font-sans">{counts.rejected}</b>
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-brand-100 shadow-sm flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "all", label: t("admin.vendors.tabs.all") },
            { id: "under_review", label: t("admin.vendors.tabs.underReview", { count: counts.underReview }) },
            { id: "approved", label: t("admin.vendors.tabs.approved", { count: counts.approved }) },
            { id: "profile_incomplete", label: t("admin.vendors.stats.incomplete") },
            { id: "rejected", label: t("admin.vendors.stats.rejected") },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterStatus(tab.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition ${
                filterStatus === tab.id
                  ? "bg-brand-600 text-white shadow-sm"
                  : "bg-surface text-ink/75 hover:bg-brand-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex gap-2 w-full lg:w-auto">
          <input
            placeholder={t("admin.vendors.searchPlaceholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 lg:w-64 px-3.5 py-1.5 rounded-xl border border-brand-200 text-xs text-ink placeholder:text-muted focus:outline-none focus:ring-1 focus:ring-brand-500"
          />
          <button
            type="submit"
            className="px-4 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-sm transition"
          >
            {t("admin.common.search")}
          </button>
        </form>
      </div>

      {/* Vendors Table */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-brand-100 p-12 text-center text-muted">
          <div className="w-8 h-8 border-3 border-brand-200 border-t-brand-600 rounded-full animate-spin mx-auto mb-2" />
          <p className="text-sm">{t("admin.vendors.loading")}</p>
        </div>
      ) : vendors.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-dashed border-brand-200">
          <p className="text-muted text-sm">{t("admin.vendors.empty")}</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-brand-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm text-ink/80">
              <thead className="bg-surface text-[11px] font-bold text-muted uppercase tracking-wider border-b border-brand-100">
                <tr>
                  <th className="px-4 py-3.5">{t("admin.vendors.cols.vendorBusiness")}</th>
                  <th className="px-4 py-3.5">{t("admin.vendors.cols.type")}</th>
                  <th className="px-4 py-3.5">{t("admin.items.cols.city")}</th>
                  <th className="px-4 py-3.5">{t("admin.vendors.cols.categories")}</th>
                  <th className="px-4 py-3.5">{t("admin.vendors.cols.completion")}</th>
                  <th className="px-4 py-3.5">{t("admin.users.modal.kycStatus")}</th>
                  <th className="px-4 py-3.5">{t("admin.vendors.cols.bankStatus")}</th>
                  <th className="px-4 py-3.5">{t("admin.bookings.cols.status")}</th>
                  <th className="px-4 py-3.5 text-right">{t("admin.bookings.cols.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-100/70">
                {vendors.map((v) => (
                  <tr key={v._id} className="hover:bg-brand-50/30 transition-colors">
                    <td className="px-4 py-3.5">
                      <b className="text-ink font-semibold">{v.businessName}</b>
                      <div className="text-[11px] text-muted mt-0.5">
                        {v.ownerName} • {v.phone || v.email}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-block px-2 py-0.5 rounded-full text-xs bg-surface text-ink/80 border border-brand-100">
                        {v.vendorType}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-ink/75">{v.city}</td>
                    <td className="px-4 py-3.5 text-xs text-brand-700 font-medium">
                      {v.categories?.length > 0
                        ? v.categories.slice(0, 2).join(", ") + (v.categories.length > 2 ? ` +${v.categories.length - 2}` : "")
                        : "—"}
                    </td>
                    <td className="px-4 py-3.5 min-w-[120px]">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-ink">{v.completionPercentage}%</span>
                        <div className="flex-1 h-1.5 bg-brand-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-brand-600 rounded-full"
                            style={{ width: `${v.completionPercentage}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold border ${getBadgeStyle(v.kycStatus)}`}>
                        {v.kycStatus === "verified" ? t("admin.vendors.badges.verified") : v.kycStatus === "rejected" ? t("admin.vendors.badges.rejected") : v.kycStatus === "under_review" ? t("admin.vendors.badges.review") : t("admin.vendors.badges.pending")}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold border ${getBadgeStyle(v.bankStatus)}`}>
                        {v.bankStatus === "verified" ? t("admin.vendors.badges.verified") : v.bankStatus === "rejected" ? t("admin.vendors.badges.rejected") : v.bankStatus === "under_review" ? t("admin.vendors.badges.review") : t("admin.vendors.badges.pending")}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold border capitalize ${getBadgeStyle(v.approved ? "approved" : v.verificationStatus)}`}>
                        {v.approved ? t("admin.vendors.badges.approved") : v.verificationStatus?.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSendLoginMail(v._id, v)}
                          disabled={actionBusy || sendingLoginId === v._id}
                          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-brand-50 text-brand-800 border border-brand-200 text-xs font-bold shadow-sm transition disabled:opacity-50 whitespace-nowrap"
                          title={t("admin.vendors.actions.sendLoginTitle")}
                        >
                          {sendingLoginId === v._id ? t("admin.vendors.actions.sending") : t("admin.vendors.actions.sendLoginMail")}
                        </button>
                        <button
                          type="button"
                          onClick={() => openVendorDetail(v._id)}
                          className="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-sm transition"
                        >
                          {t("admin.vendors.actions.review")}
                        </button>
                        {!v.approved && (
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(t("admin.vendors.confirmApproveQuick", { name: v.businessName || v.ownerName }))) {
                                handleQuickApprove(v._id, v.businessName || v.ownerName);
                              }
                            }}
                            disabled={actionBusy}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition disabled:opacity-50 whitespace-nowrap"
                            title={t("admin.vendors.actions.quickApproveTitle")}
                          >
                            ✓ {t("admin.vehicles.actions.approve")}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VENDOR DETAIL & VERIFICATION MODAL */}
      {selectedVendorId && (
        <div
          className="fixed inset-0 bg-ink/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={closeVendorDetail}
        >
          <div
            className="bg-white rounded-3xl max-w-4xl w-full p-6 sm:p-8 shadow-2xl relative max-h-[92vh] overflow-y-auto border border-brand-100 my-8 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            {loadingDetail || !vendorDetail ? (
              <div className="py-16 text-center text-muted">{t("admin.vendors.modal.loadingDetail")}</div>
            ) : (
              <div>
                {/* Modal Header */}
                <div className="flex flex-wrap justify-between items-start gap-4 mb-5 pb-4 border-b border-brand-100">
                  <div>
                    <div className="flex items-center gap-3">
                      <h2 className="font-serif text-xl sm:text-2xl font-bold text-ink">
                        {vendorDetail.vendor.vendorProfile?.businessName || vendorDetail.vendor.name}
                      </h2>
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border uppercase ${getBadgeStyle(
                          vendorDetail.vendor.vendorProfile?.approved ? "approved" : vendorDetail.vendor.vendorProfile?.verificationStatus
                        )}`}
                      >
                        {vendorDetail.vendor.vendorProfile?.approved
                          ? t("admin.vendors.badges.approvedUpper")
                          : vendorDetail.vendor.vendorProfile?.verificationStatus?.replace("_", " ")}
                      </span>
                    </div>
                    <p className="text-xs text-muted mt-1">
                      {t("admin.vendors.modal.contactSummary", {
                        name: vendorDetail.vendor.name,
                        email: vendorDetail.vendor.email,
                        phone: vendorDetail.vendor.phone || t("admin.vehicles.inspectModal.noPhone"),
                        date: new Date(vendorDetail.vendor.createdAt).toLocaleDateString()
                      })}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {!vendorDetail.vendor.vendorProfile?.approved ? (
                      <button
                        type="button"
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-md transition disabled:opacity-50 flex items-center gap-1.5"
                        disabled={actionBusy}
                        onClick={() => {
                          if (confirm(t("admin.vendors.confirmApproveModal", { name: vendorDetail.vendor.vendorProfile?.businessName || vendorDetail.vendor.name }))) {
                            handleUpdateVendorStatus("approved");
                          }
                        }}
                      >
                        <span>✓</span> {t("admin.vendors.modal.approveUnlock")}
                      </button>
                    ) : (
                      <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                        ✓ {t("admin.vendors.modal.dashboardUnlocked")}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={closeVendorDetail}
                      className="w-8 h-8 rounded-full bg-surface hover:bg-brand-50 text-muted hover:text-ink flex items-center justify-center text-sm font-bold transition ml-1"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                {/* Progress bar inside modal */}
                <div className="bg-brand-50/60 p-4 rounded-xl border border-brand-100 mb-6">
                  <div className="flex justify-between text-xs text-ink mb-1.5">
                    <b>{t("admin.vendors.modal.profileCompletion", { pct: vendorDetail.completion?.percentage })}</b>
                    <span className="text-muted">
                      {t("admin.vendors.modal.mandatoryKyc", {
                        uploaded: vendorDetail.completion?.mandatoryUploaded,
                        total: vendorDetail.completion?.mandatoryTotal
                      })}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-brand-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-brand-600 rounded-full"
                      style={{ width: `${vendorDetail.completion?.percentage}%` }}
                    />
                  </div>
                </div>

                {/* Modal Navigation Tabs */}
                <div className="flex flex-wrap gap-1.5 border-b border-brand-100 pb-2 mb-6">
                  {[
                    { id: "profile", label: t("admin.vendors.detailTabs.profile") },
                    { id: "services", label: t("admin.vendors.detailTabs.services", { count: vendorDetail.vendor.vendorProfile?.categories?.length || 0 }) },
                    { id: "documents", label: t("admin.vendors.detailTabs.documents", { count: vendorDetail.vendor.vendorProfile?.documents?.length || 0 }) },
                    { id: "bank", label: t("admin.vendors.detailTabs.bank") },
                    { id: "portfolio", label: t("admin.vendors.detailTabs.portfolio", { count: vendorDetail.vendor.vendorProfile?.portfolio?.length || 0 }) },
                    { id: "activity", label: t("admin.vendors.detailTabs.activity", { count: vendorDetail.items?.length || 0 }) },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDetailTab(tab.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                        detailTab === tab.id
                          ? "bg-brand-600 text-white shadow-sm"
                          : "bg-surface text-ink/75 hover:bg-brand-50"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* DETAIL TAB 1: PROFILE */}
                {detailTab === "profile" && (
                  <div className="space-y-4 text-xs sm:text-sm">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-surface p-4 rounded-2xl border border-brand-100">
                      <div><b>{t("admin.vendors.modal.fields.businessName")}</b> {vendorDetail.vendor.vendorProfile?.businessName || "—"}</div>
                      <div><b>{t("admin.vendors.modal.fields.ownerContact")}</b> {vendorDetail.vendor.vendorProfile?.ownerName || vendorDetail.vendor.name}</div>
                      <div><b>{t("admin.vendors.modal.fields.vendorType")}</b> {vendorDetail.vendor.vendorProfile?.vendorType || t("admin.vendors.modal.individual")}</div>
                      <div><b>{t("admin.vendors.modal.fields.mobilePhone")}</b> {vendorDetail.vendor.phone || "—"}</div>
                      <div><b>{t("admin.vendors.modal.fields.email")}</b> {vendorDetail.vendor.email}</div>
                      <div><b>{t("admin.vendors.modal.fields.address")}</b> {vendorDetail.vendor.vendorProfile?.address || "—"}</div>
                      <div><b>{t("admin.vendors.modal.fields.cityState")}</b> {vendorDetail.vendor.vendorProfile?.city || "—"}, {vendorDetail.vendor.vendorProfile?.state || "—"}</div>
                      <div><b>{t("admin.vendors.modal.fields.pinCode")}</b> {vendorDetail.vendor.vendorProfile?.pincode || "—"}</div>
                    </div>

                    <div>
                      <b className="block text-ink mb-1">{t("admin.vendors.modal.fields.aboutBio")}</b>
                      <p className="text-muted bg-surface p-4 rounded-xl border border-brand-100 leading-relaxed">
                        {vendorDetail.vendor.vendorProfile?.about || t("admin.vendors.modal.noBio")}
                      </p>
                    </div>

                    {(vendorDetail.vendor.vendorProfile?.profilePhoto || vendorDetail.vendor.vendorProfile?.coverPhoto) && (
                      <div className="flex gap-4 pt-2">
                        {vendorDetail.vendor.vendorProfile?.profilePhoto && (
                          <div>
                            <div className="text-xs font-bold text-ink mb-1">{t("admin.vendors.modal.logoProfilePhoto")}</div>
                            <img
                              src={vendorDetail.vendor.vendorProfile.profilePhoto}
                              alt="Logo"
                              className="w-20 h-20 rounded-full object-cover border border-brand-200"
                            />
                          </div>
                        )}
                        {vendorDetail.vendor.vendorProfile?.coverPhoto && (
                          <div>
                            <div className="text-xs font-bold text-ink mb-1">{t("admin.vendors.modal.coverPhoto")}</div>
                            <img
                              src={vendorDetail.vendor.vendorProfile.coverPhoto}
                              alt="Cover"
                              className="w-40 h-20 rounded-xl object-cover border border-brand-200"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* DETAIL TAB 2: SERVICES */}
                {detailTab === "services" && (
                  <div className="space-y-4 text-xs sm:text-sm">
                    <div>
                      <b className="block text-ink mb-2">{t("admin.vendors.modal.selectedCategories")}</b>
                      <div className="flex gap-2 flex-wrap">
                        {(vendorDetail.vendor.vendorProfile?.categories || []).map((cat) => (
                          <span key={cat._id || cat} className="px-3 py-1 rounded-full text-xs font-semibold bg-brand-50 text-brand-700 border border-brand-200">
                            {cat.name || cat}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-surface p-4 rounded-2xl border border-brand-100">
                      <div><b>{t("admin.vendors.modal.fields.startingPrice")}</b> ₹{Number(vendorDetail.vendor.vendorProfile?.startingPrice || 0).toLocaleString("en-IN")}</div>
                      <div><b>{t("admin.vendors.modal.fields.priceRange")}</b> {vendorDetail.vendor.vendorProfile?.priceRange || "—"}</div>
                      <div><b>{t("admin.vendors.modal.fields.serviceLocation")}</b> {vendorDetail.vendor.vendorProfile?.serviceLocation || "—"}</div>
                      <div><b>{t("admin.vendors.modal.fields.experience")}</b> {vendorDetail.vendor.vendorProfile?.experience || "—"}</div>
                    </div>

                    <div>
                      <b className="block text-ink mb-1">{t("admin.vendors.modal.fields.serviceDesc")}</b>
                      <p className="text-muted bg-surface p-4 rounded-xl border border-brand-100 leading-relaxed">
                        {vendorDetail.vendor.vendorProfile?.serviceDescription || "—"}
                      </p>
                    </div>

                    {vendorDetail.vendor.vendorProfile?.additionalServices?.length > 0 && (
                      <div>
                        <b className="block text-ink mb-2">{t("admin.vendors.modal.additionalServices")}</b>
                        <div className="flex gap-2 flex-wrap">
                          {vendorDetail.vendor.vendorProfile.additionalServices.map((s, idx) => (
                            <span key={idx} className="px-2.5 py-1 rounded-lg text-xs bg-surface text-ink border border-brand-100">
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* DETAIL TAB 3: KYC DOCUMENTS */}
                {detailTab === "documents" && (
                  <div className="space-y-4 text-xs sm:text-sm">
                    <div className="bg-emerald-50/70 border border-emerald-200 text-emerald-950 p-3.5 rounded-2xl flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="font-bold text-xs flex items-center gap-1.5">
                          <span>📋</span> {t("admin.vendors.modal.docOverviewTitle")}
                        </p>
                        <p className="text-[12px] text-emerald-800">
                          {t("admin.vendors.modal.docOverviewDesc")}
                        </p>
                      </div>
                      {!vendorDetail.vendor.vendorProfile?.approved && (
                        <button
                          type="button"
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition disabled:opacity-50 shrink-0"
                          disabled={actionBusy}
                          onClick={() => {
                            if (confirm(t("admin.vendors.confirmApproveModal", { name: vendorDetail.vendor.vendorProfile?.businessName || vendorDetail.vendor.name }))) {
                              handleUpdateVendorStatus("approved");
                            }
                          }}
                        >
                          ✓ {t("admin.vendors.modal.approveUnlock")}
                        </button>
                      )}
                    </div>

                    {(!vendorDetail.vendor.vendorProfile?.documents || vendorDetail.vendor.vendorProfile.documents.length === 0) ? (
                      <p className="text-muted py-6 text-center">{t("admin.vendors.modal.noDocs")}</p>
                    ) : (
                      vendorDetail.vendor.vendorProfile.documents.map((doc) => (
                        <div key={doc.docType} className="bg-surface p-4 sm:p-5 rounded-2xl border border-brand-100 space-y-3">
                          <div className="flex justify-between items-start">
                            <div>
                              <h4 className="font-bold text-sm text-ink">{doc.name} ({doc.docType?.toUpperCase()})</h4>
                              <span className="text-[11px] text-muted">
                                {t("admin.vendors.modal.uploadedOn", { date: new Date(doc.uploadedAt).toLocaleDateString() })}
                              </span>
                            </div>
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${getBadgeStyle(doc.status)}`}>
                              {doc.status === "verified" ? t("admin.vendors.badges.verified") : doc.status === "rejected" ? t("admin.vendors.badges.rejected") : t("admin.vendors.badges.underReview")}
                            </span>
                          </div>

                          {doc.rejectionReason && (
                            <div className="bg-rose-50 border border-rose-200 text-rose-800 p-2.5 rounded-xl text-xs">
                              <b>{t("admin.vendors.modal.rejectionReasonLabel")}</b> {doc.rejectionReason}
                            </div>
                          )}

                          <div className="flex justify-between items-center flex-wrap gap-2 pt-2 border-t border-brand-100">
                            <div className="flex gap-2">
                              {doc.fileUrl && (
                                <a
                                  href={doc.fileUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-3 py-1 rounded-lg border border-brand-200 text-ink hover:bg-brand-50 text-xs font-semibold transition"
                                >
                                  👁️ {t("admin.vendors.modal.viewFile")}
                                </a>
                              )}
                              {doc.frontUrl && doc.frontUrl !== doc.fileUrl && (
                                <a
                                  href={doc.frontUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-3 py-1 rounded-lg border border-brand-200 text-ink hover:bg-brand-50 text-xs font-semibold transition"
                                >
                                  {t("admin.vendors.modal.frontImage")}
                                </a>
                              )}
                              {doc.backUrl && (
                                <a
                                  href={doc.backUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-3 py-1 rounded-lg border border-brand-200 text-ink hover:bg-brand-50 text-xs font-semibold transition"
                                >
                                  {t("admin.vendors.modal.backImage")}
                                </a>
                              )}
                            </div>

                            <div className="flex gap-2">
                              {doc.status !== "rejected" && (
                                <button
                                  type="button"
                                  className="px-3 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold transition disabled:opacity-50"
                                  disabled={actionBusy}
                                  onClick={() =>
                                    setRejectPrompt({
                                      open: true,
                                      type: "document",
                                      docType: doc.docType,
                                      title: t("admin.vendors.modal.rejectDocTitle", { name: doc.name }),
                                      reason: "",
                                    })
                                  }
                                >
                                  ✕ {t("admin.vendors.modal.rejectWithReason")}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* DETAIL TAB 4: BANK DETAILS */}
                {detailTab === "bank" && (
                  <div className="bg-surface p-5 rounded-2xl border border-brand-100 space-y-4 text-xs sm:text-sm">
                    <div className="flex justify-between items-center">
                      <h4 className="font-bold text-sm text-ink">{t("admin.vendors.modal.bankHeading")}</h4>
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border capitalize ${getBadgeStyle(vendorDetail.vendor.vendorProfile?.bankDetails?.status)}`}>
                        {vendorDetail.vendor.vendorProfile?.bankDetails?.status || t("admin.bookings.statuses.pending")}
                      </span>
                    </div>

                    {vendorDetail.vendor.vendorProfile?.bankDetails?.rejectionReason && (
                      <div className="bg-rose-50 border border-rose-200 text-rose-800 p-2.5 rounded-xl text-xs">
                        <b>{t("admin.vendors.modal.bankRejectLabel")}</b> {vendorDetail.vendor.vendorProfile.bankDetails.rejectionReason}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white p-4 rounded-xl border border-brand-100">
                      <div><b>{t("admin.vendors.modal.fields.accountHolder")}</b> {vendorDetail.vendor.vendorProfile?.bankDetails?.accountHolderName || "—"}</div>
                      <div><b>{t("admin.vendors.modal.fields.bankName")}</b> {vendorDetail.vendor.vendorProfile?.bankDetails?.bankName || "—"}</div>
                      <div className="flex items-center gap-2">
                        <b>{t("admin.vendors.modal.fields.accountNo")}</b> {formatAccountNumber(vendorDetail.vendor.vendorProfile?.bankDetails?.accountNumber)}
                        <button
                          type="button"
                          className="px-2 py-0.5 rounded border border-brand-200 text-[10px] font-semibold text-muted hover:text-ink"
                          onClick={() => setShowMaskedAccount(!showMaskedAccount)}
                        >
                          {showMaskedAccount ? `👁️ ${t("admin.vendors.modal.reveal")}` : `🔒 ${t("admin.vendors.modal.mask")}`}
                        </button>
                      </div>
                      <div><b>{t("admin.vendors.modal.fields.ifscCode")}</b> {vendorDetail.vendor.vendorProfile?.bankDetails?.ifscCode || "—"}</div>
                    </div>

                    {vendorDetail.vendor.vendorProfile?.bankDetails?.chequeUrl && (
                      <div>
                        <b>{t("admin.vendors.modal.chequeProofLabel")} </b>
                        <a
                          href={vendorDetail.vendor.vendorProfile.bankDetails.chequeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1 rounded-lg border border-brand-200 text-ink hover:bg-brand-50 text-xs font-semibold ml-2 transition"
                        >
                          👁️ {t("admin.vendors.modal.viewCheque")}
                        </a>
                      </div>
                    )}

                    <div className="flex justify-between items-center flex-wrap gap-2 pt-2 border-t border-brand-100">
                      <p className="text-xs text-muted">
                        {t("admin.vendors.modal.bankAutoVerifyNote")}
                      </p>
                      <div className="flex gap-2">
                        {vendorDetail.vendor.vendorProfile?.bankDetails?.status !== "rejected" && (
                          <button
                            type="button"
                            className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold transition disabled:opacity-50"
                            disabled={actionBusy}
                            onClick={() =>
                              setRejectPrompt({
                                open: true,
                                type: "bank",
                                docType: "",
                                title: t("admin.vendors.modal.rejectBankTitle"),
                                reason: "",
                              })
                            }
                          >
                            ✕ {t("admin.vendors.modal.rejectBankBtn")}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* DETAIL TAB 5: PORTFOLIO */}
                {detailTab === "portfolio" && (
                  <div>
                    {(!vendorDetail.vendor.vendorProfile?.portfolio || vendorDetail.vendor.vendorProfile.portfolio.length === 0) ? (
                      <p className="text-muted py-6 text-center text-sm">{t("admin.vendors.modal.noPortfolio")}</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                        {vendorDetail.vendor.vendorProfile.portfolio.map((item) => (
                          <div key={item._id} className="border border-brand-100 rounded-xl overflow-hidden bg-white shadow-sm">
                            {item.images?.[0] ? (
                              <img src={item.images[0]} alt={item.title} className="w-full h-32 object-cover" />
                            ) : (
                              <div className="h-32 bg-surface flex items-center justify-center text-muted text-sm">
                                🎬 {t("admin.vendors.modal.video")}
                              </div>
                            )}
                            <div className="p-3">
                              <b className="text-sm text-ink">{item.title}</b>
                              <div className="text-xs text-brand-600 font-semibold">{item.category}</div>
                              {item.description && <p className="text-xs text-muted mt-1">{item.description}</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* DETAIL TAB 6: ITEMS & BOOKINGS */}
                {detailTab === "activity" && (
                  <div className="space-y-6">
                    <div>
                      <h4 className="font-bold text-sm text-ink mb-2">{t("admin.vendors.modal.listedItemsHeading", { count: vendorDetail.items?.length || 0 })}</h4>
                      {vendorDetail.items?.length === 0 ? (
                        <p className="text-muted text-xs">{t("admin.vendors.modal.noItemsYet")}</p>
                      ) : (
                        <table className="w-full text-left text-xs border border-brand-100 rounded-xl overflow-hidden">
                          <thead className="bg-surface text-muted font-bold border-b border-brand-100">
                            <tr><th className="p-2.5">{t("admin.items.cols.title")}</th><th className="p-2.5">{t("admin.blogs.cols.category")}</th><th className="p-2.5">{t("admin.items.cols.price")}</th><th className="p-2.5">{t("admin.items.cols.city")}</th><th className="p-2.5">{t("admin.items.cols.active")}</th></tr>
                          </thead>
                          <tbody className="divide-y divide-brand-100">
                            {vendorDetail.items.map((it) => (
                              <tr key={it._id}>
                                <td className="p-2.5 font-semibold text-ink">{it.title}</td>
                                <td className="p-2.5">{it.category?.name || "—"}</td>
                                <td className="p-2.5 font-bold">₹{it.price?.toLocaleString("en-IN")}</td>
                                <td className="p-2.5">{it.city}</td>
                                <td className="p-2.5">{it.active ? t("admin.common.yes") : t("admin.common.no")}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>

                    <div>
                      <h4 className="font-bold text-sm text-ink mb-2">{t("admin.vendors.modal.recentBookingsHeading", { count: vendorDetail.bookings?.length || 0 })}</h4>
                      {vendorDetail.bookings?.length === 0 ? (
                        <p className="text-muted text-xs">{t("admin.vendors.modal.noBookingsYet")}</p>
                      ) : (
                        <table className="w-full text-left text-xs border border-brand-100 rounded-xl overflow-hidden">
                          <thead className="bg-surface text-muted font-bold border-b border-brand-100">
                            <tr><th className="p-2.5">{t("admin.bookings.cols.customer")}</th><th className="p-2.5">{t("admin.bookings.cols.eventDate")}</th><th className="p-2.5">{t("admin.bookings.cols.amount")}</th><th className="p-2.5">{t("admin.bookings.cols.status")}</th></tr>
                          </thead>
                          <tbody className="divide-y divide-brand-100">
                            {vendorDetail.bookings.map((b) => (
                              <tr key={b._id}>
                                <td className="p-2.5 font-semibold text-ink">{b.name} ({b.phone})</td>
                                <td className="p-2.5">{b.eventDate}</td>
                                <td className="p-2.5 font-bold">₹{b.amount?.toLocaleString("en-IN")}</td>
                                <td className="p-2.5"><span className="capitalize font-bold">{b.status}</span></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>
                )}

                {/* FINAL ADMIN APPROVAL / DECISION ACTION BAR */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-6 mt-6 border-t border-brand-100 bg-surface/50 p-4 rounded-2xl">
                  <div className="text-xs text-muted">
                    {t("admin.vendors.modal.vendorStatusLabel")} <b className="text-ink capitalize">{vendorDetail.vendor.vendorProfile?.approved ? t("admin.vendors.stats.approved") : vendorDetail.vendor.vendorProfile?.verificationStatus?.replace("_", " ")}</b>
                  </div>

                  <div className="flex items-center gap-2">
                    {!vendorDetail.vendor.vendorProfile?.approved ? (
                      <button
                        type="button"
                        className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-md transition disabled:opacity-50 flex items-center gap-2"
                        disabled={actionBusy}
                        onClick={() => {
                          if (confirm(t("admin.vendors.confirmApproveModal", { name: vendorDetail.vendor.vendorProfile?.businessName || vendorDetail.vendor.name }))) {
                            handleUpdateVendorStatus("approved");
                          }
                        }}
                      >
                        <span>✓</span> {t("admin.vendors.modal.approveUnlock")}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="px-4 py-2 rounded-xl border border-amber-300 text-amber-700 hover:bg-amber-50 font-bold text-xs sm:text-sm transition disabled:opacity-50"
                        disabled={actionBusy}
                        onClick={() => handleUpdateVendorStatus("suspended")}
                      >
                        {t("admin.vendors.modal.suspendVendor")}
                      </button>
                    )}

                    <button
                      type="button"
                      className="px-4 py-2 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 font-bold text-xs sm:text-sm transition disabled:opacity-50"
                      disabled={actionBusy}
                      onClick={() =>
                        setRejectPrompt({
                          open: true,
                          type: "vendor",
                          docType: "",
                          title: t("admin.vendors.modal.rejectAppTitle"),
                          reason: "",
                        })
                      }
                    >
                      ✕ {t("admin.vendors.modal.rejectAppBtn")}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* REJECTION REASON PROMPT MODAL */}
      {rejectPrompt.open && (
        <div
          className="fixed inset-0 bg-ink/75 backdrop-blur-sm z-[60] flex items-center justify-center p-4"
          onClick={() => setRejectPrompt({ open: false, type: "", docType: "", title: "", reason: "" })}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-rose-100 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-serif text-lg font-bold text-rose-700">{rejectPrompt.title}</h3>
            <p className="text-xs text-muted leading-relaxed">
              {t("admin.vendors.modal.rejectPromptDesc")}
            </p>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">{t("admin.vehicles.rejectModal.reasonLabel")}</label>
              <textarea
                required
                rows={3}
                placeholder={t("admin.vendors.modal.rejectPromptPlaceholder")}
                value={rejectPrompt.reason}
                onChange={(e) => setRejectPrompt({ ...rejectPrompt, reason: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                className="px-4 py-2 rounded-xl border border-brand-200 text-ink hover:bg-brand-50 text-xs font-semibold"
                onClick={() => setRejectPrompt({ open: false, type: "", docType: "", title: "", reason: "" })}
              >
                {t("admin.common.cancel")}
              </button>

              <button
                type="button"
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm disabled:opacity-50"
                disabled={!rejectPrompt.reason.trim() || actionBusy}
                onClick={() => {
                  if (rejectPrompt.type === "document") {
                    handleReviewDocument(rejectPrompt.docType, "reject", rejectPrompt.reason);
                  } else if (rejectPrompt.type === "bank") {
                    handleReviewBank("reject", rejectPrompt.reason);
                  } else if (rejectPrompt.type === "vendor") {
                    handleUpdateVendorStatus("rejected", rejectPrompt.reason);
                  }
                }}
              >
                {t("admin.vehicles.rejectModal.confirmBtn")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
