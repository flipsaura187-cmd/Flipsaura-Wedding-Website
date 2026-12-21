"use client";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import Link from "@/compat/Link";
import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  MessageCircle,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  createAdminInvitationRecord,
  createAdminTemplateRecord,
  deleteAdminInvitationRecord,
  getAdminInvitationCatalogData,
  getAdminInvitationDetails,
  getAdminInvitationsList,
  publishAdminInvitationDirect,
  toggleAdminInvitationArchive,
  toggleAdminTemplateRecord,
  updateAdminInvitationRecord,
  updateAdminPackageRecord,
  updateAdminTemplateRecord,
  uploadInvitationMediaFile,
} from "@/api/invitations";
import {
  buildWhatsAppShareUrl,
  normalizePublicInvitationUrl,
} from "@/components/invites/invitationExporter";

const LAYOUT_KEY_OPTIONS = [
  { value: "plum-velvet-envelope", label: "Plum Velvet Envelope (3D Gold Seal)" },
  { value: "royal-palace-gates", label: "Royal Palace Gates" },
  { value: "starlight-seal-gates", label: "Starlight Seal Gates" },
  { value: "floral-ivory-classic", label: "Floral Ivory Classic" },
  { value: "vedic-gold-classic", label: "Vedic Gold Classic" },
  { value: "botanical-envelope", label: "Botanical Envelope" },
  { value: "editorial-monogram", label: "Editorial Monogram" },
];

const TEMPLATE_CATEGORIES = ["Royal", "Vedic", "Floral", "Minimal", "Nikah", "Reception", "Luxury"];
const ANIMATION_STYLES = ["classic", "envelope", "gates"];
const EVENT_TYPES = ["Haldi", "Mehendi", "Sangeet", "Wedding", "Reception", "Custom"];

const STATUS_BADGES = {
  PUBLISHED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  PAYMENT_PENDING: "bg-amber-100 text-amber-800 border-amber-200",
  ARCHIVED_BY_ADMIN: "bg-rose-100 text-rose-800 border-rose-200",
};

function emptyInvitationForm(defaultTemplateSlug = "plum-velvet-couture") {
  return {
    id: "",
    templateSlug: defaultTemplateSlug,
    selectedPackageCode: "luxury",
    slug: "",
    ownerEmail: "",
    publishImmediately: true,
    showInCustomerGallery: true,
    status: "PUBLISHED",
    brideName: "",
    groomName: "",
    monogramInitials: "",
    headerBlessing: "ॐ श्री गणेशाय नमः • शुभ विवाह",
    coverHeadline: "",
    coverTagline: "",
    weddingDate: "",
    weddingTime: "07:00 PM",
    coverImageUrl: "",
    venueName: "",
    manualAddress: "",
    landmark: "",
    mapUrl: "",
    loveStoryTitle: "Our Love Story",
    loveStoryNarrative: "",
    brideParents: "",
    groomParents: "",
    personalMessage: "",
    dressCodeNote: "",
    thankYouNote: "",
    rsvpEnabled: true,
    guestWishesEnabled: true,
    musicEnabled: true,
    trackKey: "shehnai-soft",
    events: [
      {
        id: "ev-wedding-1",
        type: "Wedding",
        title: "Wedding Ceremony",
        date: "",
        time: "07:00 PM",
        venueName: "",
        manualAddress: "",
        dressCode: "Traditional Ethnic",
      },
    ],
  };
}

export default function AdminInvitationsPage() {
  const { t } = useTranslation("dashboard");
  const [activeTab, setActiveTab] = useState("invitations");

  const [invitations, setInvitations] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    published: 0,
    drafts: 0,
    paymentPending: 0,
    archived: 0,
    templatesCount: 0,
    activeTemplatesCount: 0,
    packagesCount: 0,
  });
  const [templates, setTemplates] = useState([]);
  const [packages, setPackages] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionBanner, setActionBanner] = useState({ type: "", text: "" });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [packageFilter, setPackageFilter] = useState("all");
  const [copiedId, setCopiedId] = useState("");

  // Invitation Create / Edit Modal
  const [invModalOpen, setInvModalOpen] = useState(false);
  const [invForm, setInvForm] = useState(emptyInvitationForm());
  const [savingInv, setSavingInv] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  // Template Modal
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [tplForm, setTplForm] = useState(null);
  const [savingTpl, setSavingTpl] = useState(false);
  const [uploadingTplImg, setUploadingTplImg] = useState(false);

  // Package Modal
  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [pkgForm, setPkgForm] = useState(null);
  const [savingPkg, setSavingPkg] = useState(false);

  const showBanner = (type, text) => {
    setActionBanner({ type, text });
    if (text) {
      setTimeout(() => {
        setActionBanner((prev) => (prev.text === text ? { type: "", text: "" } : prev));
      }, 4000);
    }
  };

  const loadAll = async () => {
    try {
      setLoading(true);
      setLoadError("");
      const [invData, catData] = await Promise.all([
        getAdminInvitationsList(),
        getAdminInvitationCatalogData(),
      ]);
      setInvitations(invData?.invitations || []);
      if (invData?.stats) setStats(invData.stats);
      setTemplates(catData?.templates || []);
      setPackages(catData?.packages || []);
    } catch (err) {
      setLoadError(err?.message || "Failed to load digital invitations data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filteredInvitations = useMemo(() => {
    return invitations.filter((inv) => {
      if (statusFilter !== "all" && inv.status !== statusFilter) return false;
      const effectivePkg = inv.paidPackageCode || inv.selectedPackageCode;
      if (packageFilter !== "all" && effectivePkg !== packageFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = [
          inv.slug,
          inv.templateSlug,
          inv.content?.brideName,
          inv.content?.groomName,
          inv.content?.primaryVenue?.venueName,
          inv.owner?.email,
          inv.owner?.name,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [invitations, statusFilter, packageFilter, search]);

  const openCreateModal = () => {
    const firstActive = templates.find((tpl) => tpl.active) || templates[0];
    setInvForm(emptyInvitationForm(firstActive?.slug || "plum-velvet-couture"));
    setInvModalOpen(true);
  };

  const openEditModal = async (inv) => {
    try {
      const detail = await getAdminInvitationDetails(inv.id);
      const item = detail?.invitation || inv;
      const c = item.content || {};
      setInvForm({
        id: item.id,
        templateSlug: item.templateSlug || "plum-velvet-couture",
        selectedPackageCode: item.paidPackageCode || item.selectedPackageCode || "luxury",
        slug: item.slug || "",
        ownerEmail: item.owner?.email || "",
        publishImmediately: item.status === "PUBLISHED",
        showInCustomerGallery: Boolean(item.showInCustomerGallery),
        status: item.status || "DRAFT",
        brideName: c.brideName || "",
        groomName: c.groomName || "",
        monogramInitials: c.monogramInitials || "",
        headerBlessing: c.headerBlessing || "",
        coverHeadline: c.coverHeadline || "",
        coverTagline: c.coverTagline || "",
        weddingDate: c.weddingDate || "",
        weddingTime: c.weddingTime || "",
        coverImageUrl: c.coverImageUrl || "",
        venueName: c.primaryVenue?.venueName || "",
        manualAddress: c.primaryVenue?.manualAddress || "",
        landmark: c.primaryVenue?.landmark || "",
        mapUrl: c.primaryVenue?.mapUrl || "",
        loveStoryTitle: c.loveStory?.title || "Our Love Story",
        loveStoryNarrative: c.loveStory?.narrative || "",
        brideParents: c.familyDetails?.brideParents || "",
        groomParents: c.familyDetails?.groomParents || "",
        personalMessage: c.personalMessage || "",
        dressCodeNote: c.dressCodeNote || "",
        thankYouNote: c.thankYouNote || "",
        rsvpEnabled: Boolean(c.rsvpEnabled),
        guestWishesEnabled: Boolean(c.guestWishesEnabled),
        musicEnabled: Boolean(c.music?.enabled),
        trackKey: c.music?.trackKey || "shehnai-soft",
        events:
          Array.isArray(c.events) && c.events.length > 0
            ? c.events
            : emptyInvitationForm().events,
      });
      setInvModalOpen(true);
    } catch (err) {
      showBanner("error", err?.message || "Failed to load invitation for editing.");
    }
  };

  const handleUploadCoverImage = async (file) => {
    if (!file) return;
    setUploadingCover(true);
    try {
      const url = await uploadInvitationMediaFile(file);
      setInvForm((prev) => ({ ...prev, coverImageUrl: url }));
      showBanner("success", "Cover photo uploaded.");
    } catch (err) {
      showBanner("error", err?.message || "Cover upload failed.");
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSaveInvitation = async (e) => {
    e.preventDefault();
    if (!invForm.brideName.trim() || !invForm.groomName.trim()) {
      showBanner("error", "Bride Name and Groom Name are required.");
      return;
    }

    setSavingInv(true);
    try {
      const cleanEvents = (invForm.events || [])
        .filter((ev) => ev?.title?.trim() || ev?.venueName?.trim())
        .map((ev, idx) => ({
          id: ev.id || `ev-${idx + 1}`,
          type: ev.type || "Wedding",
          title: ev.title || ev.type || "Ceremony",
          date: ev.date || invForm.weddingDate || "",
          time: ev.time || "",
          venueName: ev.venueName || invForm.venueName || "",
          manualAddress: ev.manualAddress || "",
          dressCode: ev.dressCode || "",
        }));

      const contentPayload = {
        brideName: invForm.brideName.trim(),
        groomName: invForm.groomName.trim(),
        monogramInitials: invForm.monogramInitials.trim(),
        headerBlessing: invForm.headerBlessing.trim(),
        coverHeadline: invForm.coverHeadline.trim(),
        coverTagline: invForm.coverTagline.trim(),
        weddingDate: invForm.weddingDate.trim(),
        weddingTime: invForm.weddingTime.trim(),
        coverImageUrl: invForm.coverImageUrl.trim(),
        primaryVenue: {
          venueName: invForm.venueName.trim(),
          manualAddress: invForm.manualAddress.trim(),
          landmark: invForm.landmark.trim(),
          mapUrl: invForm.mapUrl.trim(),
        },
        loveStory: {
          title: invForm.loveStoryTitle.trim() || "Our Love Story",
          narrative: invForm.loveStoryNarrative.trim(),
        },
        familyDetails: {
          brideParents: invForm.brideParents.trim(),
          groomParents: invForm.groomParents.trim(),
        },
        personalMessage: invForm.personalMessage.trim(),
        dressCodeNote: invForm.dressCodeNote.trim(),
        thankYouNote: invForm.thankYouNote.trim(),
        rsvpEnabled: Boolean(invForm.rsvpEnabled),
        guestWishesEnabled: Boolean(invForm.guestWishesEnabled),
        music: {
          enabled: Boolean(invForm.musicEnabled),
          trackKey: invForm.trackKey || "shehnai-soft",
        },
        events: cleanEvents,
      };

      if (invForm.id) {
        await updateAdminInvitationRecord(invForm.id, {
          templateSlug: invForm.templateSlug,
          selectedPackageCode: invForm.selectedPackageCode,
          slug: invForm.slug.trim() || undefined,
          status: invForm.status,
          showInCustomerGallery: Boolean(invForm.showInCustomerGallery),
          content: contentPayload,
        });
        showBanner("success", "Digital invitation updated successfully.");
      } else {
        await createAdminInvitationRecord({
          templateSlug: invForm.templateSlug,
          selectedPackageCode: invForm.selectedPackageCode,
          slug: invForm.slug.trim() || undefined,
          ownerEmail: invForm.ownerEmail.trim() || undefined,
          publishImmediately: Boolean(invForm.publishImmediately),
          showInCustomerGallery: Boolean(invForm.showInCustomerGallery),
          content: contentPayload,
        });
        showBanner(
          "success",
          invForm.publishImmediately
            ? "Digital invitation created & published live!"
            : "Digital invitation draft created."
        );
      }
      setInvModalOpen(false);
      await loadAll();
    } catch (err) {
      showBanner("error", err?.message || "Failed to save digital invitation.");
    } finally {
      setSavingInv(false);
    }
  };

  const handlePublishFree = async (inv) => {
    try {
      const res = await publishAdminInvitationDirect(inv.id, {
        packageCode: inv.selectedPackageCode || "basic",
      });
      showBanner(
        "success",
        `Published! Live URL: ${normalizePublicInvitationUrl(res?.publicUrl, res?.slug)}`
      );
      await loadAll();
    } catch (err) {
      showBanner("error", err?.message || "Failed to publish invitation.");
    }
  };

  const handleToggleArchive = async (inv) => {
    try {
      const res = await toggleAdminInvitationArchive(inv.id);
      showBanner(
        "success",
        res?.status === "ARCHIVED_BY_ADMIN" ? "Invitation archived." : "Invitation restored."
      );
      await loadAll();
    } catch (err) {
      showBanner("error", err?.message || "Failed to update invitation status.");
    }
  };

  const handleDeleteInvitation = async (inv) => {
    const couple = `${inv.content?.groomName || ""} & ${inv.content?.brideName || ""}`.trim();
    if (!window.confirm(`Delete digital invitation "${couple || inv.slug || inv.id}" permanently?`)) {
      return;
    }
    try {
      await deleteAdminInvitationRecord(inv.id);
      showBanner("success", "Digital invitation deleted.");
      await loadAll();
    } catch (err) {
      showBanner("error", err?.message || "Failed to delete invitation.");
    }
  };

  const handleCopyUrl = async (inv) => {
    const url = normalizePublicInvitationUrl(inv.publicUrl, inv.slug);
    if (!url) return;
    try {
      await navigator.clipboard?.writeText(url);
      setCopiedId(inv.id);
      setTimeout(() => setCopiedId(""), 2000);
    } catch {
      showBanner("error", "Could not copy link.");
    }
  };

  const openCreateTemplateModal = () => {
    setTplForm({
      id: "",
      name: "",
      slug: "",
      category: "Royal",
      layoutKey: "plum-velvet-envelope",
      animationStyle: "envelope",
      previewImage: "",
      description: "",
      minPackageCode: "basic",
      supportedPackages: ["basic", "premium", "luxury"],
      active: true,
      sortOrder: templates.length + 1,
    });
    setTplModalOpen(true);
  };

  const openEditTemplateModal = (tpl) => {
    setTplForm({
      id: tpl.id,
      name: tpl.name || "",
      slug: tpl.slug || "",
      category: tpl.category || "Royal",
      layoutKey: tpl.layoutKey || "plum-velvet-envelope",
      animationStyle: tpl.animationStyle || "classic",
      previewImage: tpl.previewImage || "",
      description: tpl.description || "",
      minPackageCode: tpl.minPackageCode || "basic",
      supportedPackages: tpl.supportedPackages?.length
        ? tpl.supportedPackages
        : ["basic", "premium", "luxury"],
      active: Boolean(tpl.active),
      sortOrder: tpl.sortOrder || 0,
    });
    setTplModalOpen(true);
  };

  const handleUploadTemplatePreview = async (file) => {
    if (!file) return;
    setUploadingTplImg(true);
    try {
      const url = await uploadInvitationMediaFile(file);
      setTplForm((prev) => ({ ...prev, previewImage: url }));
    } catch (err) {
      showBanner("error", err?.message || "Template preview upload failed.");
    } finally {
      setUploadingTplImg(false);
    }
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    if (!tplForm?.name?.trim() || !tplForm?.previewImage?.trim()) {
      showBanner("error", "Template name and preview image URL are required.");
      return;
    }
    setSavingTpl(true);
    try {
      const payload = {
        name: tplForm.name.trim(),
        ...(tplForm.id ? {} : { slug: tplForm.slug.trim() || undefined }),
        category: tplForm.category,
        layoutKey: tplForm.layoutKey,
        animationStyle: tplForm.animationStyle,
        previewImage: tplForm.previewImage.trim(),
        description: tplForm.description.trim(),
        minPackageCode: tplForm.minPackageCode,
        supportedPackages: tplForm.supportedPackages,
        active: Boolean(tplForm.active),
        sortOrder: Number(tplForm.sortOrder || 0),
      };
      if (tplForm.id) {
        await updateAdminTemplateRecord(tplForm.id, payload);
        showBanner("success", "Template updated.");
      } else {
        await createAdminTemplateRecord(payload);
        showBanner("success", "Template added to catalog.");
      }
      setTplModalOpen(false);
      await loadAll();
    } catch (err) {
      showBanner("error", err?.message || "Failed to save template.");
    } finally {
      setSavingTpl(false);
    }
  };

  const handleToggleTemplate = async (tpl) => {
    try {
      await toggleAdminTemplateRecord(tpl.id);
      await loadAll();
    } catch (err) {
      showBanner("error", err?.message || "Failed to toggle template.");
    }
  };

  const handleSavePackage = async (e) => {
    e.preventDefault();
    if (!pkgForm?.id) return;
    setSavingPkg(true);
    try {
      await updateAdminPackageRecord(pkgForm.id, {
        name: pkgForm.name.trim(),
        priceInr: Number(pkgForm.priceInr),
        tagline: pkgForm.tagline.trim(),
        badgeText: pkgForm.badgeText.trim(),
        featuresList: String(pkgForm.featuresText || "")
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        active: Boolean(pkgForm.active),
      });
      setPkgModalOpen(false);
      showBanner("success", "Package updated.");
      await loadAll();
    } catch (err) {
      showBanner("error", err?.message || "Failed to update package.");
    } finally {
      setSavingPkg(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-brand-100">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-8 h-8 rounded-lg bg-brand-600 text-white flex items-center justify-center text-lg shadow-sm">
              💌
            </span>
            <h1 className="font-serif font-bold text-2xl md:text-3xl text-ink">
              {t("admin.invitations.title")}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-muted">
            {t("admin.invitations.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/invites/builder"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-brand-700 hover:bg-brand-50 text-xs sm:text-sm font-semibold transition"
          >
            <Sparkles className="w-4 h-4" />
            <span>{t("admin.invitations.openVisualBuilder")}</span>
          </Link>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t("admin.invitations.createBtn")}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {actionBanner.text && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 ${actionBanner.type === "error"
            ? "bg-rose-50 border-rose-200 text-rose-800"
            : "bg-emerald-50 border-emerald-200 text-emerald-800"
            }`}
        >
          <span>{actionBanner.text}</span>
          <button type="button" onClick={() => setActionBanner({ type: "", text: "" })}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {loadError && (
        <div className="px-4 py-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-sm flex items-center justify-between gap-2">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={loadAll}
            className="px-3 py-1 rounded-lg bg-white border border-rose-200 text-xs font-bold"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: t("admin.invitations.stats.total"), value: stats.total, color: "text-ink" },
          { label: t("admin.invitations.stats.published"), value: stats.published, color: "text-emerald-700" },
          { label: t("admin.invitations.stats.drafts"), value: stats.drafts + stats.paymentPending, color: "text-amber-700" },
          { label: t("admin.invitations.stats.templates"), value: `${stats.activeTemplatesCount}/${stats.templatesCount}`, color: "text-brand-700" },
          { label: t("admin.invitations.stats.packages"), value: stats.packagesCount, color: "text-purple-700" },
        ].map((card) => (
          <div key={card.label} className="bg-white rounded-2xl border border-brand-100 p-4 shadow-2xs">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              {card.label}
            </div>
            <div className={`text-2xl font-bold mt-1 ${card.color}`}>{card.value}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-100 pb-3">
        <div className="flex items-center gap-2">
          {[
            { id: "invitations", label: `${t("admin.invitations.tabs.invitations")} (${invitations.length})` },
            { id: "templates", label: `${t("admin.invitations.tabs.templates")} (${templates.length})` },
            { id: "packages", label: `${t("admin.invitations.tabs.packages")} (${packages.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${activeTab === tab.id
                ? "bg-brand-600 text-white shadow-xs"
                : "bg-white border border-brand-100 text-ink/80 hover:bg-brand-50"
                }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={loadAll}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-brand-200 bg-white text-xs font-semibold text-ink/80 hover:bg-brand-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>{t("admin.invitations.refreshBtn")}</span>
        </button>
      </div>

      {/* TAB 1: ALL INVITATIONS */}
      {activeTab === "invitations" && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-white rounded-2xl border border-brand-100 p-3.5 flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("admin.invitations.searchPlaceholder")}
              className="flex-1 px-3.5 py-2 rounded-xl border border-brand-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-brand-200 text-sm bg-white"
            >
              <option value="all">All Status</option>
              <option value="PUBLISHED">Published Live</option>
              <option value="DRAFT">Draft</option>
              <option value="PAYMENT_PENDING">Payment Pending</option>
              <option value="ARCHIVED_BY_ADMIN">Archived</option>
            </select>
            <select
              value={packageFilter}
              onChange={(e) => setPackageFilter(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-brand-200 text-sm bg-white"
            >
              <option value="all">All Packages</option>
              <option value="basic">Basic</option>
              <option value="premium">Premium</option>
              <option value="luxury">Luxury</option>
            </select>
          </div>

          {loading && invitations.length === 0 ? (
            <div className="bg-white rounded-2xl border border-brand-100 p-12 text-center text-muted text-sm">
              Loading digital invitations...
            </div>
          ) : filteredInvitations.length === 0 ? (
            <div className="bg-white rounded-2xl border border-brand-100 p-12 text-center space-y-3">
              <p className="text-muted text-sm">{t("admin.invitations.emptyList")}</p>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t("admin.invitations.createBtn")}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {filteredInvitations.map((inv) => {
                const groom = inv.content?.groomName || "Groom";
                const bride = inv.content?.brideName || "Bride";
                const coupleTitle = `${groom} & ${bride}`;
                const canonicalUrl = normalizePublicInvitationUrl(inv.publicUrl, inv.slug);
                const whatsappHref = buildWhatsAppShareUrl({
                  coupleTitle,
                  weddingDate: inv.content?.weddingDate || "",
                  venueName: inv.content?.primaryVenue?.venueName || "",
                  publicUrl: canonicalUrl,
                });
                const pkgLabel = (inv.paidPackageCode || inv.selectedPackageCode || "basic").toUpperCase();

                return (
                  <div
                    key={inv.id}
                    className="bg-white rounded-2xl border border-brand-100 p-4 sm:p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      {inv.content?.coverImageUrl || inv.template?.previewImage ? (
                        <img
                          src={inv.content?.coverImageUrl || inv.template?.previewImage}
                          alt={coupleTitle}
                          className="w-16 h-16 rounded-xl object-cover border border-brand-100 shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center text-2xl shrink-0">
                          💌
                        </div>
                      )}
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-serif font-bold text-base sm:text-lg text-ink truncate">
                            {coupleTitle}
                          </h3>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${STATUS_BADGES[inv.status] || STATUS_BADGES.DRAFT
                              }`}
                          >
                            {inv.status}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200">
                            {pkgLabel}
                          </span>
                          {(inv.showInCustomerGallery || inv.createdByAdmin) && inv.status === "PUBLISHED" && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200">
                              Visible on Customer Page
                            </span>
                          )}
                          {inv.status !== "PUBLISHED" && inv.status !== "ARCHIVED_BY_ADMIN" && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                              Draft — Click Publish Free to show customers
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted truncate">
                          Template: <strong>{inv.template?.name || inv.templateSlug}</strong>
                          {inv.content?.weddingDate ? ` • Date: ${inv.content.weddingDate}` : ""}
                          {inv.content?.primaryVenue?.venueName
                            ? ` • ${inv.content.primaryVenue.venueName}`
                            : ""}
                        </p>
                        <p className="text-[11px] text-ink/70 truncate">
                          Owner: {inv.owner?.name || "Admin"}{" "}
                          {inv.owner?.email ? `(${inv.owner.email})` : ""} • Views:{" "}
                          {inv.viewCount || 0}
                        </p>
                        {inv.slug && (
                          <p className="text-[11px] font-mono text-brand-700 truncate">
                            {canonicalUrl || `https://beplanr.com/i/${inv.slug}`}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {inv.status === "PUBLISHED" && inv.slug ? (
                        <>
                          <Link
                            href={`/i/${encodeURIComponent(inv.slug)}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Live</span>
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleCopyUrl(inv)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-brand-200 bg-white hover:bg-brand-50 text-xs font-semibold text-ink cursor-pointer"
                          >
                            {copiedId === inv.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-700" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedId === inv.id ? "Copied" : "Copy"}</span>
                          </button>
                          {whatsappHref && (
                            <a
                              href={whatsappHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 text-xs font-semibold"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </a>
                          )}
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handlePublishFree(inv)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Publish Free</span>
                        </button>
                      )}

                      <Link
                        href={`/invites/builder/${encodeURIComponent(inv.templateSlug)}?adminId=${encodeURIComponent(inv.id)}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-purple-200 bg-purple-50 text-purple-800 hover:bg-purple-100 text-xs font-semibold"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Visual Builder</span>
                      </Link>

                      <button
                        type="button"
                        onClick={() => openEditModal(inv)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-brand-200 bg-white hover:bg-brand-50 text-xs font-semibold text-ink cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleArchive(inv)}
                        className="px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold cursor-pointer"
                      >
                        {inv.status === "ARCHIVED_BY_ADMIN" ? "Restore" : "Archive"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteInvitation(inv)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TEMPLATES CATALOG */}
      {activeTab === "templates" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openCreateTemplateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t("admin.invitations.addTemplateBtn")}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="bg-white rounded-2xl border border-brand-100 overflow-hidden shadow-2xs flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[16/10] bg-surface relative overflow-hidden">
                    <img
                      src={tpl.previewImage}
                      alt={tpl.name}
                      className="w-full h-full object-cover"
                    />
                    <span
                      className={`absolute top-3 right-3 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${tpl.active
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-800/80 text-white"
                        }`}
                    >
                      {tpl.active ? "ACTIVE" : "INACTIVE"}
                    </span>
                  </div>
                  <div className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-serif font-bold text-base text-ink">{tpl.name}</h3>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-brand-50 text-brand-700">
                        {tpl.category}
                      </span>
                    </div>
                    <p className="text-xs text-muted line-clamp-2">{tpl.description || tpl.slug}</p>
                    <p className="text-[11px] text-ink/70">
                      Layout: <code className="bg-surface px-1 rounded">{tpl.layoutKey}</code> •{" "}
                      Animation: <strong>{tpl.animationStyle}</strong> • Min:{" "}
                      <strong className="uppercase">{tpl.minPackageCode}</strong>
                    </p>
                  </div>
                </div>
                <div className="p-4 pt-0 flex items-center justify-between gap-2">
                  <Link
                    href={`/invites/builder/${encodeURIComponent(tpl.slug)}`}
                    className="text-xs font-semibold text-brand-700 hover:underline"
                  >
                    Use in Builder →
                  </Link>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditTemplateModal(tpl)}
                      className="px-3 py-1.5 rounded-lg border border-brand-200 text-xs font-semibold hover:bg-brand-50 cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleTemplate(tpl)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${tpl.active
                        ? "bg-amber-50 text-amber-800 border border-amber-200"
                        : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        }`}
                    >
                      {tpl.active ? "Disable" : "Enable"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: PACKAGES */}
      {activeTab === "packages" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {packages.map((pkg) => (
            <div
              key={pkg.id}
              className="bg-white rounded-2xl border border-brand-100 p-5 shadow-2xs flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700">
                    {pkg.code}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${pkg.active ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"
                      }`}
                  >
                    {pkg.active ? "ACTIVE" : "INACTIVE"}
                  </span>
                </div>
                <h3 className="font-serif font-bold text-xl text-ink">{pkg.name}</h3>
                <div className="text-2xl font-bold text-brand-700">
                  ₹{Number(pkg.priceInr || 0).toLocaleString("en-IN")}
                </div>
                <p className="text-xs text-muted">{pkg.tagline}</p>
                <div className="text-[11px] bg-surface rounded-xl p-2.5 text-ink/80 space-y-0.5">
                  <div>Events limit: <strong>{pkg.limits?.maxEvents ?? 2}</strong></div>
                  <div>Gallery photos limit: <strong>{pkg.limits?.maxGalleryPhotos ?? 0}</strong></div>
                  <div>
                    Custom Slug: <strong>{pkg.limits?.allowCustomSlug ? "Yes" : "No"}</strong> • QR:{" "}
                    <strong>{pkg.limits?.allowQrExport ? "Yes" : "No"}</strong> • RSVP:{" "}
                    <strong>{pkg.limits?.allowRsvp ? "Yes" : "No"}</strong>
                  </div>
                </div>
                {Array.isArray(pkg.featuresList) && pkg.featuresList.length > 0 && (
                  <ul className="space-y-1 text-xs text-ink/80 pt-1">
                    {pkg.featuresList.map((f) => (
                      <li key={f}>• {f}</li>
                    ))}
                  </ul>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setPkgForm({
                    id: pkg.id,
                    code: pkg.code,
                    name: pkg.name,
                    priceInr: pkg.priceInr,
                    tagline: pkg.tagline || "",
                    badgeText: pkg.badgeText || "",
                    featuresText: (pkg.featuresList || []).join("\n"),
                    active: Boolean(pkg.active),
                  });
                  setPkgModalOpen(true);
                }}
                className="w-full py-2 rounded-xl border border-brand-200 text-xs font-semibold text-brand-700 hover:bg-brand-50 cursor-pointer"
              >
                Edit Package
              </button>
            </div>
          ))}
        </div>
      )}

      {/* MODAL 1: ADMIN CREATE / EDIT DIGITAL INVITATION */}
      {invModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white rounded-3xl border border-brand-100 w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="sticky top-0 bg-white border-b border-brand-100 px-6 py-4 flex items-center justify-between z-10">
              <div>
                <h2 className="font-serif font-bold text-xl text-ink">
                  {invForm.id
                    ? t("admin.invitations.editModalTitle")
                    : t("admin.invitations.createModalTitle")}
                </h2>
                <p className="text-xs text-muted">
                  Admin direct digital invitation creator & editor — publishes directly to beplanr.com/i/slug.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInvModalOpen(false)}
                className="p-2 rounded-xl hover:bg-surface cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveInvitation} className="p-6 space-y-5">
              {/* Template, Package, Slug, Owner */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Invitation Template *
                  </label>
                  <select
                    value={invForm.templateSlug}
                    onChange={(e) =>
                      setInvForm((p) => ({ ...p, templateSlug: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm bg-white"
                  >
                    {templates.map((tpl) => (
                      <option key={tpl.slug} value={tpl.slug}>
                        {tpl.name} ({tpl.category})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Package Tier
                  </label>
                  <select
                    value={invForm.selectedPackageCode}
                    onChange={(e) =>
                      setInvForm((p) => ({ ...p, selectedPackageCode: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm bg-white"
                  >
                    <option value="basic">Basic (Classic)</option>
                    <option value="premium">Premium</option>
                    <option value="luxury">Luxury (Full Suite + RSVP + Wishes)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Custom URL Slug (e.g. rohan-weds-ananya)
                  </label>
                  <div className="flex items-center rounded-xl border border-brand-200 px-3 bg-surface/40">
                    <span className="text-xs text-muted mr-1">beplanr.com/i/</span>
                    <input
                      type="text"
                      value={invForm.slug}
                      onChange={(e) =>
                        setInvForm((p) => ({
                          ...p,
                          slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                        }))
                      }
                      placeholder="auto-generated-if-empty"
                      className="w-full py-2 text-sm bg-transparent focus:outline-none"
                    />
                  </div>
                </div>

                {!invForm.id ? (
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">
                      Assign Owner Email (Optional)
                    </label>
                    <input
                      type="email"
                      value={invForm.ownerEmail}
                      onChange={(e) =>
                        setInvForm((p) => ({ ...p, ownerEmail: e.target.value }))
                      }
                      placeholder="Leave empty to assign to Admin"
                      className="w-full px-3.5 py-2 rounded-xl border border-brand-200 text-sm"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">Status</label>
                    <select
                      value={invForm.status}
                      onChange={(e) => setInvForm((p) => ({ ...p, status: e.target.value }))}
                      className="w-full px-3.5 py-2 rounded-xl border border-brand-200 text-sm bg-white"
                    >
                      <option value="PUBLISHED">PUBLISHED</option>
                      <option value="DRAFT">DRAFT</option>
                      <option value="ARCHIVED_BY_ADMIN">ARCHIVED</option>
                    </select>
                  </div>
                )}
              </div>

              {/* Couple Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-brand-100">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Groom Name *</label>
                  <input
                    type="text"
                    required
                    value={invForm.groomName}
                    onChange={(e) => setInvForm((p) => ({ ...p, groomName: e.target.value }))}
                    placeholder="e.g. Raushan"
                    className="w-full px-3.5 py-2 rounded-xl border border-brand-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Bride Name *</label>
                  <input
                    type="text"
                    required
                    value={invForm.brideName}
                    onChange={(e) => setInvForm((p) => ({ ...p, brideName: e.target.value }))}
                    placeholder="e.g. Rumi"
                    className="w-full px-3.5 py-2 rounded-xl border border-brand-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Wedding Date
                  </label>
                  <input
                    type="date"
                    value={invForm.weddingDate}
                    onChange={(e) =>
                      setInvForm((p) => ({ ...p, weddingDate: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-brand-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Wedding Time
                  </label>
                  <input
                    type="text"
                    value={invForm.weddingTime}
                    onChange={(e) =>
                      setInvForm((p) => ({ ...p, weddingTime: e.target.value }))
                    }
                    placeholder="e.g. 07:00 PM"
                    className="w-full px-3.5 py-2 rounded-xl border border-brand-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Header Blessing
                  </label>
                  <input
                    type="text"
                    value={invForm.headerBlessing}
                    onChange={(e) =>
                      setInvForm((p) => ({ ...p, headerBlessing: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-brand-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Monogram Initials (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={12}
                    value={invForm.monogramInitials}
                    onChange={(e) =>
                      setInvForm((p) => ({ ...p, monogramInitials: e.target.value }))
                    }
                    placeholder="e.g. R & R"
                    className="w-full px-3.5 py-2 rounded-xl border border-brand-200 text-sm"
                  />
                </div>
              </div>

              {/* Cover Photo */}
              <div className="space-y-2 pt-2 border-t border-brand-100">
                <label className="block text-xs font-semibold text-ink">
                  Couple Cover Photo (Cloudinary Upload or URL)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={invForm.coverImageUrl}
                    onChange={(e) =>
                      setInvForm((p) => ({ ...p, coverImageUrl: e.target.value }))
                    }
                    placeholder="https://res.cloudinary.com/..."
                    className="flex-1 px-3.5 py-2 rounded-xl border border-brand-200 text-sm"
                  />
                  <label className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-brand-50 border border-brand-200 text-brand-700 text-xs font-semibold cursor-pointer hover:bg-brand-100 shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingCover ? "Uploading..." : "Upload Photo"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      disabled={uploadingCover}
                      onChange={(e) => handleUploadCoverImage(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>

              {/* Venue Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-brand-100">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Venue Name</label>
                  <input
                    type="text"
                    value={invForm.venueName}
                    onChange={(e) => setInvForm((p) => ({ ...p, venueName: e.target.value }))}
                    placeholder="e.g. The Velvet Heritage Courtyard"
                    className="w-full px-3.5 py-2 rounded-xl border border-brand-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Google Maps Link (Optional)
                  </label>
                  <input
                    type="url"
                    value={invForm.mapUrl}
                    onChange={(e) => setInvForm((p) => ({ ...p, mapUrl: e.target.value }))}
                    placeholder="https://maps.google.com/..."
                    className="w-full px-3.5 py-2 rounded-xl border border-brand-200 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Venue Address
                  </label>
                  <input
                    type="text"
                    value={invForm.manualAddress}
                    onChange={(e) =>
                      setInvForm((p) => ({ ...p, manualAddress: e.target.value }))
                    }
                    placeholder="Full street address & city"
                    className="w-full px-3.5 py-2 rounded-xl border border-brand-200 text-sm"
                  />
                </div>
              </div>

              {/* Events Schedule */}
              <div className="space-y-3 pt-2 border-t border-brand-100">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-ink">
                    Ceremonies & Events ({invForm.events.length})
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setInvForm((p) => ({
                        ...p,
                        events: [
                          ...p.events,
                          {
                            id: `ev-${Date.now()}`,
                            type: "Haldi",
                            title: "",
                            date: p.weddingDate || "",
                            time: "",
                            venueName: p.venueName || "",
                            manualAddress: "",
                            dressCode: "",
                          },
                        ],
                      }))
                    }
                    className="px-3 py-1 rounded-lg bg-brand-50 border border-brand-200 text-brand-700 text-xs font-semibold cursor-pointer"
                  >
                    + Add Ceremony
                  </button>
                </div>

                {invForm.events.map((ev, idx) => (
                  <div
                    key={ev.id || idx}
                    className="p-3 rounded-xl border border-brand-100 bg-surface/40 grid grid-cols-1 sm:grid-cols-4 gap-2"
                  >
                    <select
                      value={ev.type || "Wedding"}
                      onChange={(e) => {
                        const next = [...invForm.events];
                        next[idx] = { ...next[idx], type: e.target.value };
                        setInvForm((p) => ({ ...p, events: next }));
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-brand-200 bg-white text-xs"
                    >
                      {EVENT_TYPES.map((et) => (
                        <option key={et} value={et}>
                          {et}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={ev.title || ""}
                      onChange={(e) => {
                        const next = [...invForm.events];
                        next[idx] = { ...next[idx], title: e.target.value };
                        setInvForm((p) => ({ ...p, events: next }));
                      }}
                      placeholder="Ceremony title"
                      className="px-2.5 py-1.5 rounded-lg border border-brand-200 bg-white text-xs"
                    />
                    <input
                      type="text"
                      value={ev.date || ""}
                      onChange={(e) => {
                        const next = [...invForm.events];
                        next[idx] = { ...next[idx], date: e.target.value };
                        setInvForm((p) => ({ ...p, events: next }));
                      }}
                      placeholder="YYYY-MM-DD"
                      className="px-2.5 py-1.5 rounded-lg border border-brand-200 bg-white text-xs"
                    />
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={ev.time || ""}
                        onChange={(e) => {
                          const next = [...invForm.events];
                          next[idx] = { ...next[idx], time: e.target.value };
                          setInvForm((p) => ({ ...p, events: next }));
                        }}
                        placeholder="07:00 PM"
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-brand-200 bg-white text-xs"
                      />
                      {invForm.events.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setInvForm((p) => ({
                              ...p,
                              events: p.events.filter((_, i) => i !== idx),
                            }))
                          }
                          className="px-2 rounded-lg text-rose-600 hover:bg-rose-50 text-xs font-bold"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Family & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-brand-100">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Groom&apos;s Parents
                  </label>
                  <input
                    type="text"
                    value={invForm.groomParents}
                    onChange={(e) =>
                      setInvForm((p) => ({ ...p, groomParents: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-brand-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Bride&apos;s Parents
                  </label>
                  <input
                    type="text"
                    value={invForm.brideParents}
                    onChange={(e) =>
                      setInvForm((p) => ({ ...p, brideParents: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-brand-200 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Personal Invite Message / Story
                  </label>
                  <textarea
                    rows={2}
                    value={invForm.personalMessage}
                    onChange={(e) =>
                      setInvForm((p) => ({ ...p, personalMessage: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-brand-200 text-sm"
                  />
                </div>
              </div>

              {/* Toggles */}
              <div className="flex flex-wrap items-center gap-5 pt-2 border-t border-brand-100 text-xs font-medium text-ink">
                {!invForm.id && (
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={invForm.publishImmediately}
                      onChange={(e) =>
                        setInvForm((p) => ({ ...p, publishImmediately: e.target.checked }))
                      }
                      className="accent-brand-600 w-4 h-4"
                    />
                    <span className="font-bold text-emerald-700">
                      Publish Live Immediately (Free Admin Publish)
                    </span>
                  </label>
                )}
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(invForm.showInCustomerGallery)}
                    onChange={(e) =>
                      setInvForm((p) => ({ ...p, showInCustomerGallery: e.target.checked }))
                    }
                    className="accent-brand-600 w-4 h-4"
                  />
                  <span className="font-semibold text-sky-800">
                    Show on Customer Page (/invites &amp; Invites &amp; Gifts)
                  </span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={invForm.rsvpEnabled}
                    onChange={(e) =>
                      setInvForm((p) => ({ ...p, rsvpEnabled: e.target.checked }))
                    }
                    className="accent-brand-600 w-4 h-4"
                  />
                  <span>Enable Guest RSVP</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={invForm.guestWishesEnabled}
                    onChange={(e) =>
                      setInvForm((p) => ({ ...p, guestWishesEnabled: e.target.checked }))
                    }
                    className="accent-brand-600 w-4 h-4"
                  />
                  <span>Enable Guest Wishes Wall</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={invForm.musicEnabled}
                    onChange={(e) =>
                      setInvForm((p) => ({ ...p, musicEnabled: e.target.checked }))
                    }
                    className="accent-brand-600 w-4 h-4"
                  />
                  <span>Background Music</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-brand-100">
                <button
                  type="button"
                  onClick={() => setInvModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-brand-200 text-xs font-semibold text-ink cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingInv}
                  className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {savingInv
                    ? "Saving..."
                    : invForm.id
                      ? "Save Changes"
                      : invForm.publishImmediately
                        ? "Create & Publish Live"
                        : "Save as Draft"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: TEMPLATE CREATE / EDIT */}
      {tplModalOpen && tplForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white rounded-3xl border border-brand-100 w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-brand-100 flex items-center justify-between">
              <h2 className="font-serif font-bold text-lg text-ink">
                {tplForm.id ? "Edit Invitation Template" : "Add New Invitation Template"}
              </h2>
              <button type="button" onClick={() => setTplModalOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveTemplate} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Name *</label>
                  <input
                    type="text"
                    required
                    value={tplForm.name}
                    onChange={(e) => setTplForm((p) => ({ ...p, name: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-brand-200 text-sm"
                  />
                </div>
                {!tplForm.id && (
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">Slug</label>
                    <input
                      type="text"
                      value={tplForm.slug}
                      onChange={(e) =>
                        setTplForm((p) => ({
                          ...p,
                          slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                        }))
                      }
                      placeholder="auto-from-name"
                      className="w-full px-3 py-2 rounded-xl border border-brand-200 text-sm"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Category</label>
                  <select
                    value={tplForm.category}
                    onChange={(e) => setTplForm((p) => ({ ...p, category: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-brand-200 text-sm bg-white"
                  >
                    {TEMPLATE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Layout Theme</label>
                  <select
                    value={tplForm.layoutKey}
                    onChange={(e) => setTplForm((p) => ({ ...p, layoutKey: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-brand-200 text-sm bg-white"
                  >
                    {LAYOUT_KEY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Animation Style</label>
                  <select
                    value={tplForm.animationStyle}
                    onChange={(e) => setTplForm((p) => ({ ...p, animationStyle: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-brand-200 text-sm bg-white"
                  >
                    {ANIMATION_STYLES.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Min Package</label>
                  <select
                    value={tplForm.minPackageCode}
                    onChange={(e) => setTplForm((p) => ({ ...p, minPackageCode: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-brand-200 text-sm bg-white"
                  >
                    <option value="basic">basic</option>
                    <option value="premium">premium</option>
                    <option value="luxury">luxury</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Preview Image URL *</label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    required
                    value={tplForm.previewImage}
                    onChange={(e) => setTplForm((p) => ({ ...p, previewImage: e.target.value }))}
                    className="flex-1 px-3 py-2 rounded-xl border border-brand-200 text-sm"
                  />
                  <label className="px-3 py-2 rounded-xl bg-brand-50 border border-brand-200 text-brand-700 text-xs font-semibold cursor-pointer">
                    {uploadingTplImg ? "..." : "Upload"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => handleUploadTemplatePreview(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Description</label>
                <textarea
                  rows={2}
                  value={tplForm.description}
                  onChange={(e) => setTplForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-brand-200 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTplModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-brand-200 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTpl}
                  className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold"
                >
                  {savingTpl ? "Saving..." : "Save Template"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: PACKAGE EDIT */}
      {pkgModalOpen && pkgForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-4">
          <div className="bg-white rounded-3xl border border-brand-100 w-full max-w-lg shadow-2xl">
            <div className="px-6 py-4 border-b border-brand-100 flex items-center justify-between">
              <h2 className="font-serif font-bold text-lg text-ink">
                Edit {pkgForm.code?.toUpperCase()} Package
              </h2>
              <button type="button" onClick={() => setPkgModalOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSavePackage} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Display Name</label>
                  <input
                    type="text"
                    required
                    value={pkgForm.name}
                    onChange={(e) => setPkgForm((p) => ({ ...p, name: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-brand-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Price (INR ₹)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={pkgForm.priceInr}
                    onChange={(e) => setPkgForm((p) => ({ ...p, priceInr: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-brand-200 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Tagline</label>
                <input
                  type="text"
                  value={pkgForm.tagline}
                  onChange={(e) => setPkgForm((p) => ({ ...p, tagline: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-brand-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Features List (One per line)
                </label>
                <textarea
                  rows={4}
                  value={pkgForm.featuresText}
                  onChange={(e) => setPkgForm((p) => ({ ...p, featuresText: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-brand-200 text-sm"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={pkgForm.active}
                  onChange={(e) => setPkgForm((p) => ({ ...p, active: e.target.checked }))}
                  className="accent-brand-600"
                />
                <span>Package Active</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPkgModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-brand-200 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPkg}
                  className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold"
                >
                  {savingPkg ? "Saving..." : "Update Package"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
