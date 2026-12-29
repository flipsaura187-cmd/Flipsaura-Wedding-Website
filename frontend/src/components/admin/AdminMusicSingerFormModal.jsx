"use client";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import api from "@/api/axios";
import { uploadFile } from "@/lib/uploadHelper";
import CoverPhotoGrid from "@/components/vendor/CoverPhotoGrid";
import CoverImageField from "@/components/vendor/CoverImageField";
import MusicAvailabilityCalendar from "@/components/MusicAvailabilityCalendar";
import BookingPaymentConfigSection from "@/components/admin/BookingPaymentConfigSection";

export const MUSIC_SINGER_GROUPS = [
  {
    key: "live-singing",
    name: "A. Live Singing & Musical Shows",
    icon: "🎤",
    description: "Bollywood vocalists, Sufi/Ghazal nights, regional folk & live orchestra concerts.",
    subcategories: [
      "Live Bollywood Singers (Male & Female Duet)",
      "Musical Orchestra Troupe & Live Band",
      "Playback & Stage Performers",
      "Sufi & Ghazal Evening Singers",
      "Regional & Folk Songs (Bhojpuri / Maithili / Vivah Geet)",
      "Classical & Semi-Classical Vocalists",
      "Track Show / Karaoke Live Singing",
    ],
  },
  {
    key: "devotional",
    name: "B. Religious & Devotional Events",
    icon: "🪔",
    description: "Spiritual programs, Mata Ki Chowki, Jagran & devotional bhajan sandhya.",
    subcategories: [
      "Devi Jagran Musical Group",
      "Bhajan Sandhya Singers",
      "Mata Ki Chowki Troupe",
      "Sundarkand & Ramayan Path Singers",
      "Sai Sandhya & Kirtan Program",
    ],
  },
  {
    key: "band-dhol-dj",
    name: "C. Wedding Band, Dhol, DJ & Hosting",
    icon: "🥁",
    description: "Baraat bands, Punjabi dhol, shehnai players, wedding DJ & sangeet anchor.",
    subcategories: [
      "Royal Wedding Brass Band",
      "Punjabi Dhol & Nagada Team",
      "Welcome Shehnai Vadak",
      "Wedding DJ & Sound Setup",
      "Sangeet Choreography & Dance Troupe",
      "Anchor / Emcee & Stage Host",
    ],
  },
  {
    key: "events-covered",
    name: "D. Occasions & Events Covered",
    icon: "🎉",
    description: "Types of events and functions your troupe performs at.",
    subcategories: [
      "Wedding & Reception Nights",
      "Sangeet, Haldi & Mehndi Functions",
      "Roka & Engagement Ceremonies",
      "Birthday & Anniversary Parties",
      "Corporate & Cultural Stage Shows",
      "Festival & Public Melas",
    ],
  },
  {
    key: "production",
    name: "E. Production, Sound & Instruments",
    icon: "🎸",
    description: "Included sound engineering, lighting, instruments, and stage arrangements.",
    subcategories: [
      "Professional Live Sound & PA System",
      "Wireless Microphones & Stage Monitors",
      "Concert Stage Lighting & LED Effects",
      "Live Musicians (Tabla, Dholak, Guitar, Keyboard, Saxophone)",
      "Custom Song Playlist Requests",
      "Outstation / Destination Shows Available",
    ],
  },
];

const PAYMENT_MODES_OPTIONS = [
  "UPI / GPay / PhonePe",
  "Razorpay Online Booking",
  "Bank Transfer / NEFT",
  "Cash",
];

const COMMON_CITIES = [
  "Patna",
  "Daudnagar",
  "Aurangabad",
  "Gaya",
  "Bhagalpur",
  "Muzaffarpur",
  "Darbhanga",
  "Dehri on Sone",
  "Sasaram",
  "Varanasi",
  "Ranchi",
];

function getSpecValue(specs, key) {
  if (!Array.isArray(specs)) return "";
  const hit = specs.find((s) => String(s?.key || "").toLowerCase() === key.toLowerCase());
  return hit?.value || "";
}

export default function AdminMusicSingerFormModal({
  isOpen,
  onClose,
  onSaved,
  initialData = null,
  isVendor = false,
  initialLocation = null,
}) {
  const { t } = useTranslation("dashboard");
  const isEdit = Boolean(initialData?._id);

  const [activeTab, setActiveTab] = useState("basic");
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [customInputs, setCustomInputs] = useState({});
  const [customSubcategoriesMap, setCustomSubcategoriesMap] = useState({});
  const [directImageUrl, setDirectImageUrl] = useState("");
  const [newVideoTitle, setNewVideoTitle] = useState("");
  const [newVideoUrl, setNewVideoUrl] = useState("");

  const [form, setForm] = useState({
    title: "",
    categoryTypeSlug: "orchestra-live-band", // "orchestra-live-band" | "music-dance"
    establishedYear: "",
    experienceYears: "",
    teamSize: "",
    languages: "Hindi, Bollywood, Bhojpuri, Sufi",
    timings: "09:00 AM - 11:00 PM",
    paymentModes: ["UPI / GPay / PhonePe", "Razorpay Online Booking"],
    contactPerson: "",
    contactPhone: "",
    city: "Patna",
    state: "Bihar",
    locality: "",
    address: "",
    pincode: "",
    price: "",
    active: true,
    featured: false,
    hotelPaymentConfig: {
      mode: "full",
      advanceType: "percentage",
      advanceValue: 30,
    },
    mainCategories: [],
    subcategories: [],
    images: [],
    videos: [],
    packages: {
      basic: {
        title: "Solo / Acoustic Performance",
        price: "",
        description: "Ideal for intimate Roka, Haldi, or Mehndi afternoon gatherings.",
        deliverables: "2-3 Hours Live Performance, 1 Lead Singer + Keyboard/Track, Basic Sound Setup",
      },
      standard: {
        title: "Standard Live Band & Singers",
        price: "",
        description: "Complete Sangeet & Wedding Reception musical evening with live duo & musicians.",
        deliverables: "3-4 Hours Show, Male & Female Singers, 4 Live Musicians, Professional PA Sound",
      },
      premium: {
        title: "Grand Musical Orchestra Show",
        price: "",
        description: "Full stage concert production with orchestra troupe, anchor & lighting.",
        deliverables: "4-5 Hours Grand Show, 6-8 Musicians & Chorus, Anchor/Emcee, Concert Lights & Sound",
      },
      luxury: {
        title: "Royal Celebrity & Baraat Gala",
        price: "",
        description: "End-to-end wedding music suite across Baraat, Sangeet & Reception.",
        deliverables: "Full Multi-Event Musical Team, Brass Band + Punjabi Dhol, Grand Orchestra & Stage FX",
      },
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    setSuccessMsg("");
    setActiveTab("basic");

    if (initialData) {
      const specs = Array.isArray(initialData.specifications) ? initialData.specifications : [];
      const catSlugRaw = String(initialData.category?.slug || "").toLowerCase();
      const detectedSlug = catSlugRaw.includes("music-dance")
        ? "music-dance"
        : "orchestra-live-band";

      const p = initialData.photographyPackages || {};
      const paymentModesRaw = getSpecValue(specs, "Payment Modes");
      const parsedPayments = paymentModesRaw
        ? paymentModesRaw.split(",").map((s) => s.trim()).filter(Boolean)
        : ["UPI / GPay / PhonePe", "Razorpay Online Booking"];

      setForm({
        title: initialData.title || "",
        categoryTypeSlug: detectedSlug,
        establishedYear: getSpecValue(specs, "Established"),
        experienceYears: getSpecValue(specs, "Experience"),
        teamSize: getSpecValue(specs, "Team Size"),
        languages: getSpecValue(specs, "Languages") || "Hindi, Bollywood, Bhojpuri, Sufi",
        timings: getSpecValue(specs, "Timings") || "09:00 AM - 11:00 PM",
        paymentModes: parsedPayments,
        contactPerson: initialData.contactPerson || "",
        contactPhone: initialData.contactPhone || "",
        city: initialData.city || "Patna",
        state: initialData.state || "Bihar",
        locality: initialData.locality || "",
        address: initialData.address || "",
        pincode: initialData.pincode || "",
        price: initialData.price ?? "",
        active: initialData.active !== undefined ? Boolean(initialData.active) : true,
        featured: Boolean(initialData.featured),
        hotelPaymentConfig: {
          mode: initialData.hotelPaymentConfig?.mode === "advance" ? "advance" : "full",
          advanceType: initialData.hotelPaymentConfig?.advanceType === "fixed" ? "fixed" : "percentage",
          advanceValue:
            initialData.hotelPaymentConfig?.advanceValue !== undefined
              ? initialData.hotelPaymentConfig.advanceValue
              : initialData.hotelPaymentConfig?.advanceType === "fixed"
              ? 3000
              : 30,
        },
        mainCategories: Array.isArray(initialData.mainCategories) ? initialData.mainCategories : [],
        subcategories: Array.isArray(initialData.subcategories) ? initialData.subcategories : [],
        images: Array.isArray(initialData.images) ? initialData.images : [],
        videos: Array.isArray(initialData.videos) ? initialData.videos : [],
        packages: {
          basic: {
            title: p.basic?.title || "Solo / Acoustic Performance",
            price: p.basic?.price || "",
            description: p.basic?.description || "Ideal for intimate Roka, Haldi, or Mehndi afternoon gatherings.",
            deliverables: Array.isArray(p.basic?.deliverables) ? p.basic.deliverables.join(", ") : "",
          },
          standard: {
            title: p.standard?.title || "Standard Live Band & Singers",
            price: p.standard?.price || "",
            description: p.standard?.description || "Complete Sangeet & Wedding Reception musical evening with live duo & musicians.",
            deliverables: Array.isArray(p.standard?.deliverables) ? p.standard.deliverables.join(", ") : "",
          },
          premium: {
            title: p.premium?.title || "Grand Musical Orchestra Show",
            price: p.premium?.price || "",
            description: p.premium?.description || "Full stage concert production with orchestra troupe, anchor & lighting.",
            deliverables: Array.isArray(p.premium?.deliverables) ? p.premium.deliverables.join(", ") : "",
          },
          luxury: {
            title: p.luxury?.title || "Royal Celebrity & Baraat Gala",
            price: p.luxury?.price || "",
            description: p.luxury?.description || "End-to-end wedding music suite across Baraat, Sangeet & Reception.",
            deliverables: Array.isArray(p.luxury?.deliverables) ? p.luxury.deliverables.join(", ") : "",
          },
        },
      });
      setCustomSubcategoriesMap(initialData.customSubcategoriesMap || {});
    } else {
      setForm((prev) => ({
        ...prev,
        title: "",
        city: initialLocation?.city || "Patna",
        state: initialLocation?.state || "Bihar",
        locality: initialLocation?.locality || "",
        pincode: initialLocation?.pincode || "",
        price: "",
        mainCategories: [MUSIC_SINGER_GROUPS[0].name, MUSIC_SINGER_GROUPS[3].name],
        subcategories: [
          "Live Bollywood Singers (Male & Female Duet)",
          "Musical Orchestra Troupe & Live Band",
          "Wedding & Reception Nights",
          "Sangeet, Haldi & Mehndi Functions",
        ],
        images: [],
        videos: [],
      }));
      setCustomSubcategoriesMap({});
    }
  }, [isOpen, initialData, initialLocation]);

  if (!isOpen) return null;

  const setField = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const toggleSubcategory = (groupName, sub) => {
    setForm((prev) => {
      const exists = prev.subcategories.includes(sub);
      const nextSubs = exists
        ? prev.subcategories.filter((s) => s !== sub)
        : [...prev.subcategories, sub];
      const nextMain =
        !exists && !prev.mainCategories.includes(groupName)
          ? [...prev.mainCategories, groupName]
          : prev.mainCategories;
      return { ...prev, subcategories: nextSubs, mainCategories: nextMain };
    });
  };

  const selectAllInGroup = (group) => {
    const customList = Array.isArray(customSubcategoriesMap[group.name])
      ? customSubcategoriesMap[group.name]
      : [];
    const allGroupSubs = Array.from(new Set([...group.subcategories, ...customList]));
    const allSelected = allGroupSubs.every((s) => form.subcategories.includes(s));

    setForm((prev) => {
      if (allSelected) {
        return {
          ...prev,
          subcategories: prev.subcategories.filter((s) => !allGroupSubs.includes(s)),
          mainCategories: prev.mainCategories.filter((m) => m !== group.name),
        };
      }
      return {
        ...prev,
        subcategories: Array.from(new Set([...prev.subcategories, ...allGroupSubs])),
        mainCategories: Array.from(new Set([...prev.mainCategories, group.name])),
      };
    });
  };

  const handleAddCustomOption = (groupName) => {
    const val = (customInputs[groupName] || "").trim();
    if (!val) return;
    setCustomSubcategoriesMap((prev) => {
      const existing = Array.isArray(prev[groupName]) ? prev[groupName] : [];
      if (existing.includes(val)) return prev;
      return { ...prev, [groupName]: [...existing, val] };
    });
    setForm((prev) => ({
      ...prev,
      subcategories: prev.subcategories.includes(val) ? prev.subcategories : [...prev.subcategories, val],
      mainCategories: prev.mainCategories.includes(groupName)
        ? prev.mainCategories
        : [...prev.mainCategories, groupName],
    }));
    setCustomInputs((prev) => ({ ...prev, [groupName]: "" }));
  };

  const togglePaymentMode = (mode) => {
    setForm((prev) => {
      const exists = prev.paymentModes.includes(mode);
      return {
        ...prev,
        paymentModes: exists
          ? prev.paymentModes.filter((m) => m !== mode)
          : [...prev.paymentModes, mode],
      };
    });
  };

  const updatePkgField = (tier, field, val) => {
    setForm((prev) => ({
      ...prev,
      packages: {
        ...prev.packages,
        [tier]: { ...prev.packages[tier], [field]: val },
      },
    }));
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploadingImage(true);
    setError("");
    const uploadedUrls = [];
    try {
      for (let i = 0; i < files.length; i++) {
        setUploadProgress(t("adminComponents.musicSingerForm.uploadingPhotoProgress", { current: i + 1, total: files.length }));
        const url = await uploadFile(files[i]);
        if (url) uploadedUrls.push(url);
      }
      if (uploadedUrls.length > 0) {
        setForm((prev) => ({ ...prev, images: [...prev.images, ...uploadedUrls] }));
      }
    } catch (err) {
      setError(t("adminComponents.musicSingerForm.errUploadPhoto", { message: err.message || t("adminComponents.musicSingerForm.uploadErrorFallback") }));
    } finally {
      setUploadingImage(false);
      setUploadProgress("");
      e.target.value = "";
    }
  };

  const handleAddDirectImageUrl = () => {
    const url = directImageUrl.trim();
    if (!url) return;
    setForm((prev) => ({
      ...prev,
      images: prev.images.includes(url) ? prev.images : [...prev.images, url],
    }));
    setDirectImageUrl("");
  };

  const removeImage = (idx) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== idx),
    }));
  };

  const addVideo = () => {
    const title = newVideoTitle.trim() || t("adminComponents.musicSingerForm.defaultVideoTitle");
    const url = newVideoUrl.trim();
    if (!url) return;
    setForm((prev) => ({
      ...prev,
      videos: [...prev.videos, { title, url }],
    }));
    setNewVideoTitle("");
    setNewVideoUrl("");
  };

  const removeVideo = (idx) => {
    setForm((prev) => ({
      ...prev,
      videos: prev.videos.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!form.title.trim()) {
      setError(t("adminComponents.musicSingerForm.errTitleRequired"));
      setActiveTab("basic");
      return;
    }
    if (!form.city.trim()) {
      setError(t("adminComponents.musicSingerForm.errCityRequired"));
      setActiveTab("basic");
      return;
    }
    if (form.subcategories.length === 0) {
      setError(t("adminComponents.musicSingerForm.errServicesRequired"));
      setActiveTab("services");
      return;
    }

    setSubmitting(true);
    try {
      // Resolve MongoDB Category ID cleanly for orchestra-live-band / music-dance
      let categoryId = initialData?.category?._id || initialData?.category || "";
      try {
        const catRes = await api.get("/api/categories");
        const cats = catRes.data?.data?.categories || [];
        const matched =
          cats.find((c) => c.slug === form.categoryTypeSlug) ||
          cats.find((c) => c.slug === "orchestra-live-band" || c.slug === "music-dance") ||
          cats.find((c) => {
            const n = (c.name || "").toLowerCase();
            return n.includes("music") || n.includes("orchestra") || n.includes("singer");
          });
        if (matched?._id) categoryId = matched._id;
      } catch (catErr) {
        console.warn("Category lookup fallback:", catErr);
      }

      if (!categoryId) {
        throw new Error(t("adminComponents.musicSingerForm.errCategoryNotFound"));
      }

      const pkgPrices = ["basic", "standard", "premium", "luxury"]
        .map((k) => Number(form.packages[k]?.price) || 0)
        .filter((v) => v > 0);
      const lowestPkgPrice = pkgPrices.length > 0 ? Math.min(...pkgPrices) : 0;
      const startingPrice = Number(form.price) || lowestPkgPrice || 0;

      const specifications = [
        form.establishedYear.trim() && { key: "Established", value: form.establishedYear.trim() },
        form.experienceYears.trim() && { key: "Experience", value: form.experienceYears.trim() },
        form.teamSize.trim() && { key: "Team Size", value: form.teamSize.trim() },
        form.languages.trim() && { key: "Languages", value: form.languages.trim() },
        form.timings.trim() && { key: "Timings", value: form.timings.trim() },
        form.paymentModes.length > 0 && { key: "Payment Modes", value: form.paymentModes.join(", ") },
      ].filter(Boolean);

      const defaultFallbackImg =
        form.categoryTypeSlug === "music-dance"
          ? "https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226361/flipsaura/categories/category_music-dance.png"
          : "https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226368/flipsaura/categories/category_orchestra-live-band.png";

      const photographyPackages = {};
      for (const k of ["basic", "standard", "premium", "luxury"]) {
        const pkg = form.packages[k];
        photographyPackages[k] = {
          title: pkg.title || `${k} Show`,
          price: Number(pkg.price) || 0,
          description: pkg.description || "",
          deliverables: String(pkg.deliverables || "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        };
      }

      const payload = {
        title: form.title.trim(),
        category: categoryId,
        contactPerson: form.contactPerson.trim(),
        contactPhone: form.contactPhone.trim(),
        city: form.city.trim(),
        state: form.state.trim() || "Bihar",
        locality: form.locality.trim(),
        address: form.address.trim(),
        pincode: form.pincode.trim(),
        price: startingPrice,
        // Intentionally do NOT set rentalPrice so venue classifiers never hijack this listing
        mainCategories: form.mainCategories,
        subcategories: form.subcategories,
        customSubcategoriesMap,
        specifications,
        photographyPackages,
        images: form.images.length > 0 ? form.images : [defaultFallbackImg],
        videos: form.videos,
        active: Boolean(form.active),
        featured: Boolean(form.featured),
        hotelPaymentConfig: {
          mode: form.hotelPaymentConfig?.mode === "advance" ? "advance" : "full",
          advanceType: form.hotelPaymentConfig?.advanceType === "fixed" ? "fixed" : "percentage",
          advanceValue: Number(form.hotelPaymentConfig?.advanceValue || 0),
        },
      };

      const res = isEdit
        ? await api.put(`/api/items/${initialData._id}`, payload)
        : await api.post("/api/items", payload);

      if (res.data?.ok) {
        setSuccessMsg(
          isEdit
            ? t("adminComponents.musicSingerForm.updatedSuccess")
            : t("adminComponents.musicSingerForm.publishedSuccess")
        );
        setTimeout(() => {
          if (onSaved) onSaved(res.data.data?.item || res.data.data);
          onClose();
        }, 650);
      } else {
        throw new Error(res.data?.error || t("adminComponents.musicSingerForm.errSaveFailed"));
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message || t("adminComponents.musicSingerForm.errSaveShort"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-ink/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-brand-100 flex flex-col max-h-[95vh] sm:max-h-[92vh] overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-start sm:items-center justify-between px-4 py-3 sm:px-6 sm:py-4 bg-gradient-to-r from-indigo-700 via-purple-700 to-brand-600 text-white shrink-0 gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xl sm:text-2xl">🎵</span>
              <h2 className="font-serif text-lg sm:text-2xl font-bold tracking-tight truncate">
                {isEdit ? t("adminComponents.musicSingerForm.editTitle") : t("adminComponents.musicSingerForm.addTitle")}
              </h2>
            </div>
            <p className="text-[11px] sm:text-xs text-purple-100 mt-0.5 line-clamp-1">
              {t("adminComponents.musicSingerForm.subtitle")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center text-sm font-bold transition cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-brand-100 bg-brand-50/40 px-3 sm:px-6 gap-1 sm:gap-2 overflow-x-auto shrink-0">
          {[
            { id: "basic", label: t("adminComponents.musicSingerForm.tabBasic"), icon: "🎤" },
            { id: "services", label: t("adminComponents.musicSingerForm.tabServices", { count: form.subcategories.length }), icon: "🎶" },
            { id: "packages", label: t("adminComponents.musicSingerForm.tabPackages"), icon: "💰" },
            { id: "media", label: t("adminComponents.musicSingerForm.tabMedia", { count: form.images.length }), icon: "📸" },
            { id: "schedule", label: t("adminComponents.musicSingerForm.tabSchedule"), icon: "📅" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-3 text-xs sm:text-sm font-bold whitespace-nowrap border-b-2 transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === tab.id
                  ? "border-purple-600 text-purple-800 bg-white/70"
                  : "border-transparent text-muted hover:text-ink"
              }`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <form id="music-singer-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-semibold">
              ⚠️ {error}
            </div>
          )}
          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs sm:text-sm font-semibold">
              ✅ {successMsg}
            </div>
          )}

          {/* TAB 1: TROUPE & PROFILE */}
          {activeTab === "basic" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
                    {t("adminComponents.musicSingerForm.titleLabel")}
                  </label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setField("title", e.target.value)}
                    placeholder={t("adminComponents.musicSingerForm.titlePlaceholder")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
                    {t("adminComponents.musicSingerForm.categoryTypeLabel")}
                  </label>
                  <select
                    value={form.categoryTypeSlug}
                    onChange={(e) => setField("categoryTypeSlug", e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                  >
                    <option value="orchestra-live-band">{t("adminComponents.musicSingerForm.catOptOrchestra")}</option>
                    <option value="music-dance">{t("adminComponents.musicSingerForm.catOptMusicDance")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
                    {t("adminComponents.musicSingerForm.establishedLabel")}
                  </label>
                  <input
                    value={form.establishedYear}
                    onChange={(e) => setField("establishedYear", e.target.value)}
                    placeholder={t("adminComponents.musicSingerForm.establishedPlaceholder")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
                    {t("adminComponents.musicSingerForm.teamExperienceLabel")}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={form.experienceYears}
                      onChange={(e) => setField("experienceYears", e.target.value)}
                      placeholder={t("adminComponents.musicSingerForm.experiencePlaceholder")}
                      className="w-full px-3 py-2.5 rounded-xl border border-brand-200 text-sm"
                    />
                    <input
                      value={form.teamSize}
                      onChange={(e) => setField("teamSize", e.target.value)}
                      placeholder={t("adminComponents.musicSingerForm.teamSizePlaceholder")}
                      className="w-full px-3 py-2.5 rounded-xl border border-brand-200 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
                    {t("adminComponents.musicSingerForm.languagesLabel")}
                  </label>
                  <input
                    value={form.languages}
                    onChange={(e) => setField("languages", e.target.value)}
                    placeholder={t("adminComponents.musicSingerForm.languagesPlaceholder")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">
                    {t("adminComponents.musicSingerForm.timingsLabel")}
                  </label>
                  <input
                    value={form.timings}
                    onChange={(e) => setField("timings", e.target.value)}
                    placeholder={t("adminComponents.musicSingerForm.timingsPlaceholder")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm"
                  />
                </div>
              </div>

              {/* Location Details */}
              <div className="p-4 rounded-2xl bg-surface border border-brand-100 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-ink">
                  📍 {t("adminComponents.musicSingerForm.locationHeading")}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-muted mb-1">{t("adminComponents.musicSingerForm.cityLabel")}</label>
                    <input
                      list="music-common-cities"
                      required
                      value={form.city}
                      onChange={(e) => setField("city", e.target.value)}
                      placeholder={t("adminComponents.musicSingerForm.cityPlaceholder")}
                      className="w-full px-3 py-2 rounded-xl border border-brand-200 bg-white text-sm"
                    />
                    <datalist id="music-common-cities">
                      {COMMON_CITIES.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-muted mb-1">{t("adminComponents.musicSingerForm.localityLabel")}</label>
                    <input
                      value={form.locality}
                      onChange={(e) => setField("locality", e.target.value)}
                      placeholder={t("adminComponents.musicSingerForm.localityPlaceholder")}
                      className="w-full px-3 py-2 rounded-xl border border-brand-200 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-muted mb-1">{t("adminComponents.musicSingerForm.stateLabel")}</label>
                    <input
                      value={form.state}
                      onChange={(e) => setField("state", e.target.value)}
                      placeholder={t("adminComponents.musicSingerForm.statePlaceholder")}
                      className="w-full px-3 py-2 rounded-xl border border-brand-200 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-muted mb-1">{t("adminComponents.musicSingerForm.pincodeLabel")}</label>
                    <input
                      value={form.pincode}
                      onChange={(e) => setField("pincode", e.target.value)}
                      placeholder="800008"
                      className="w-full px-3 py-2 rounded-xl border border-brand-200 bg-white text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                    {t("adminComponents.musicSingerForm.addressLabel")}
                  </label>
                  <input
                    value={form.address}
                    onChange={(e) => setField("address", e.target.value)}
                    placeholder={t("adminComponents.musicSingerForm.addressPlaceholder")}
                    className="w-full px-3 py-2 rounded-xl border border-brand-200 bg-white text-sm"
                  />
                </div>
              </div>

              {/* Payment Modes & Internal Coordinator */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-purple-50/40 border border-purple-100 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-purple-900">
                    💳 {t("adminComponents.musicSingerForm.paymentModesHeading")}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PAYMENT_MODES_OPTIONS.map((mode) => {
                      const active = form.paymentModes.includes(mode);
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => togglePaymentMode(mode)}
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                            active
                              ? "bg-purple-600 text-white border-purple-600"
                              : "bg-white text-ink/80 border-purple-200 hover:border-purple-400"
                          }`}
                        >
                          {active ? "✓ " : "+ "}
                          {mode}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-surface border border-brand-100 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      🔒 {t("adminComponents.musicSingerForm.internalContactHeading")}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={form.contactPerson}
                      onChange={(e) => setField("contactPerson", e.target.value)}
                      placeholder={t("adminComponents.musicSingerForm.organizerNamePlaceholder")}
                      className="w-full px-3 py-2 rounded-xl border border-brand-200 bg-white text-xs"
                    />
                    <input
                      type="tel"
                      value={form.contactPhone}
                      onChange={(e) => setField("contactPhone", e.target.value)}
                      placeholder={t("adminComponents.musicSingerForm.internalMobilePlaceholder")}
                      className="w-full px-3 py-2 rounded-xl border border-brand-200 bg-white text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 items-center pt-1">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-muted mb-1">
                        {t("adminComponents.musicSingerForm.startingTariffLabel")}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={form.price}
                        onChange={(e) => setField("price", e.target.value)}
                        placeholder={t("adminComponents.musicSingerForm.startingTariffPlaceholder")}
                        className="w-full px-3 py-2 rounded-xl border border-brand-200 bg-white text-sm font-bold"
                      />
                    </div>
                    <div className="flex items-center gap-4 pt-4">
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.active}
                          onChange={(e) => setField("active", e.target.checked)}
                          className="rounded accent-purple-600"
                        />
                        <span>{t("adminComponents.musicSingerForm.activeLabel")}</span>
                      </label>
                      {!isVendor && (
                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={form.featured}
                            onChange={(e) => setField("featured", e.target.checked)}
                            className="rounded accent-purple-600"
                          />
                          <span>{t("adminComponents.musicSingerForm.featuredLabel")}</span>
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <BookingPaymentConfigSection
                value={form.hotelPaymentConfig}
                onChange={(nextCfg) => setField("hotelPaymentConfig", nextCfg)}
                sampleAmount={
                  Number(form.price || 0) ||
                  Number(form.packages?.basic?.price || 0) ||
                  Number(form.packages?.standard?.price || 0) ||
                  18000
                }
                title="Music & Singer Booking Payment Configuration"
                accent="purple"
              />
            </div>
          )}

          {/* TAB 2: SERVICES & PERFORMANCES OFFERED */}
          {activeTab === "services" && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-purple-50 border border-purple-200 text-xs text-purple-900">
                {t("adminComponents.musicSingerForm.servicesBanner")}
              </div>

              {MUSIC_SINGER_GROUPS.map((group) => {
                const customList = Array.isArray(customSubcategoriesMap[group.name])
                  ? customSubcategoriesMap[group.name]
                  : [];
                const combined = Array.from(new Set([...group.subcategories, ...customList]));
                const selectedCount = combined.filter((s) => form.subcategories.includes(s)).length;

                return (
                  <div
                    key={group.key}
                    className="p-4 sm:p-5 rounded-2xl border border-brand-100 bg-white shadow-2xs space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-brand-50">
                      <div className="flex items-center gap-2.5">
                        <span className="text-xl p-1.5 rounded-xl bg-purple-50 border border-purple-100">
                          {group.icon}
                        </span>
                        <div>
                          <h4 className="font-bold text-sm sm:text-base text-ink">{group.name}</h4>
                          <p className="text-[11px] text-muted">{group.description}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectAllInGroup(group)}
                        className="self-start sm:self-center text-xs font-bold px-3 py-1.5 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 cursor-pointer shrink-0"
                      >
                        {selectedCount === combined.length
                          ? t("adminComponents.musicSingerForm.unselectAll")
                          : t("adminComponents.musicSingerForm.selectAllCount", { selected: selectedCount, total: combined.length })}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {combined.map((sub) => {
                        const checked = form.subcategories.includes(sub);
                        return (
                          <button
                            key={sub}
                            type="button"
                            onClick={() => toggleSubcategory(group.name, sub)}
                            className={`text-left px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                              checked
                                ? "bg-purple-600 text-white border-purple-600 shadow-2xs"
                                : "bg-surface text-ink/85 border-brand-100 hover:border-purple-300"
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0 ${
                                checked ? "bg-white text-purple-700" : "bg-white border border-gray-300"
                              }`}
                            >
                              {checked ? "✓" : ""}
                            </span>
                            <span className="truncate">{sub}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Add Custom Option */}
                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={customInputs[group.name] || ""}
                        onChange={(e) =>
                          setCustomInputs((p) => ({ ...p, [group.name]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddCustomOption(group.name);
                          }
                        }}
                        placeholder={t("adminComponents.musicSingerForm.addCustomPlaceholder", {
                          group: group.name.split(".")[1] || group.name,
                        })}
                        className="flex-1 px-3 py-1.5 rounded-xl border border-brand-200 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddCustomOption(group.name)}
                        className="px-3.5 py-1.5 rounded-xl bg-ink text-white text-xs font-bold hover:bg-purple-700 cursor-pointer"
                      >
                        {t("adminComponents.musicSingerForm.addBtn")}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: SHOW PACKAGES */}
          {activeTab === "packages" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { key: "basic", badge: t("adminComponents.musicSingerForm.badgeBasic"), accent: "border-sky-200 bg-sky-50/30" },
                { key: "standard", badge: t("adminComponents.musicSingerForm.badgeStandard"), accent: "border-emerald-200 bg-emerald-50/30" },
                { key: "premium", badge: t("adminComponents.musicSingerForm.badgePremium"), accent: "border-purple-200 bg-purple-50/30" },
                { key: "luxury", badge: t("adminComponents.musicSingerForm.badgeLuxury"), accent: "border-amber-200 bg-amber-50/30" },
              ].map((tier) => {
                const pkg = form.packages[tier.key];
                return (
                  <div
                    key={tier.key}
                    className={`p-4 rounded-2xl border space-y-3 ${tier.accent}`}
                  >
                    <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white border border-gray-200 text-ink">
                      {tier.badge}
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2">
                        <label className="text-[10px] font-bold text-muted block mb-1">{t("adminComponents.musicSingerForm.pkgTitleLabel")}</label>
                        <input
                          value={pkg.title}
                          onChange={(e) => updatePkgField(tier.key, "title", e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-brand-200 bg-white text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-muted block mb-1">{t("adminComponents.musicSingerForm.pkgPriceLabel")}</label>
                        <input
                          type="number"
                          min={0}
                          value={pkg.price}
                          onChange={(e) => updatePkgField(tier.key, "price", e.target.value)}
                          placeholder="0"
                          className="w-full px-3 py-2 rounded-xl border border-brand-200 bg-white text-xs font-bold"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-muted block mb-1">
                        {t("adminComponents.musicSingerForm.pkgDeliverablesLabel")}
                      </label>
                      <input
                        value={pkg.deliverables}
                        onChange={(e) => updatePkgField(tier.key, "deliverables", e.target.value)}
                        placeholder={t("adminComponents.musicSingerForm.pkgDeliverablesPlaceholder")}
                        className="w-full px-3 py-2 rounded-xl border border-brand-200 bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-muted block mb-1">{t("adminComponents.musicSingerForm.pkgBriefNoteLabel")}</label>
                      <input
                        value={pkg.description}
                        onChange={(e) => updatePkgField(tier.key, "description", e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-brand-200 bg-white text-xs"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 4: PHOTOS & PERFORMANCE VIDEOS */}
          {activeTab === "media" && (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl border border-brand-100 bg-surface space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-sm text-ink">{t("adminComponents.musicSingerForm.photosHeading")}</h4>
                    <p className="text-xs text-muted">{t("adminComponents.musicSingerForm.photosSubtitle")}</p>
                  </div>
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold cursor-pointer">
                    <span>
                      {uploadingImage
                        ? uploadProgress || t("adminComponents.musicSingerForm.uploadingFallback")
                        : `📤 ${t("adminComponents.musicSingerForm.uploadPhotosBtn")}`}
                    </span>
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      onChange={handleFileUpload}
                      disabled={uploadingImage}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex gap-2">
                  <input
                    type="url"
                    value={directImageUrl}
                    onChange={(e) => setDirectImageUrl(e.target.value)}
                    placeholder={t("adminComponents.musicSingerForm.pastePhotoUrlPlaceholder")}
                    className="flex-1 px-3 py-2 rounded-xl border border-brand-200 bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddDirectImageUrl}
                    className="px-4 py-2 rounded-xl bg-ink text-white text-xs font-bold cursor-pointer"
                  >
                    {t("adminComponents.musicSingerForm.addUrlBtn")}
                  </button>
                </div>

                <CoverImageField
                  images={form.images}
                  onChange={(nextImgs) => setField("images", nextImgs)}
                />
                <CoverPhotoGrid
                  images={form.images}
                  onRemove={removeImage}
                  onSetCover={(idx) => {
                    const next = [...form.images];
                    const [picked] = next.splice(idx, 1);
                    setField("images", [picked, ...next]);
                  }}
                />
              </div>

              {/* Video Links */}
              <div className="p-4 rounded-2xl border border-brand-100 bg-white space-y-3">
                <h4 className="font-bold text-sm text-ink">{t("adminComponents.musicSingerForm.videosHeading")}</h4>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    value={newVideoTitle}
                    onChange={(e) => setNewVideoTitle(e.target.value)}
                    placeholder={t("adminComponents.musicSingerForm.videoTitlePlaceholder")}
                    className="sm:col-span-4 px-3 py-2 rounded-xl border border-brand-200 text-xs"
                  />
                  <input
                    type="url"
                    value={newVideoUrl}
                    onChange={(e) => setNewVideoUrl(e.target.value)}
                    placeholder={t("adminComponents.musicSingerForm.videoUrlPlaceholder")}
                    className="sm:col-span-6 px-3 py-2 rounded-xl border border-brand-200 text-xs"
                  />
                  <button
                    type="button"
                    onClick={addVideo}
                    className="sm:col-span-2 px-3 py-2 rounded-xl bg-purple-600 text-white text-xs font-bold cursor-pointer"
                  >
                    {t("adminComponents.musicSingerForm.addVideoBtn")}
                  </button>
                </div>

                {form.videos.length > 0 && (
                  <div className="space-y-1.5">
                    {form.videos.map((v, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface border border-brand-100 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-ink">{v.title}</span>
                          <span className="text-muted ml-2 truncate">{v.url}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeVideo(idx)}
                          className="text-rose-600 font-bold px-2 cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: AVAILABILITY CALENDAR */}
          {activeTab === "schedule" && (
            <div className="space-y-4">
              {isEdit && initialData?._id ? (
                <MusicAvailabilityCalendar
                  itemId={initialData._id}
                  mode="vendor"
                  initialAvailability={{
                    busyDates: initialData.unavailableDates || [],
                    bookedDates: initialData.bookedDates || [],
                  }}
                />
              ) : (
                <div className="p-6 rounded-2xl border border-dashed border-purple-200 bg-purple-50/40 text-center space-y-2">
                  <div className="text-3xl">📅</div>
                  <h4 className="font-serif text-base font-bold text-ink">
                    {t("adminComponents.musicSingerForm.scheduleUnlocksTitle")}
                  </h4>
                  <p className="text-xs text-muted max-w-md mx-auto">
                    {t("adminComponents.musicSingerForm.scheduleUnlocksDescBefore")}{" "}
                    <b>{t("adminComponents.musicSingerForm.scheduleUnlocksHighlight")}</b>{" "}
                    {t("adminComponents.musicSingerForm.scheduleUnlocksDescAfter")}
                  </p>
                </div>
              )}
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="px-4 py-3 sm:px-6 sm:py-4 border-t border-brand-100 bg-white flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-brand-200 text-ink text-xs sm:text-sm font-semibold hover:bg-gray-50 cursor-pointer"
          >
            {t("adminComponents.musicSingerForm.cancelBtn")}
          </button>

          <button
            type="submit"
            form="music-singer-form"
            disabled={submitting || uploadingImage}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-brand-600 hover:from-purple-700 hover:to-brand-700 text-white text-xs sm:text-sm font-bold shadow-md disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? t("adminComponents.musicSingerForm.savingBtn")
              : isEdit
              ? t("adminComponents.musicSingerForm.updateListingBtn")
              : t("adminComponents.musicSingerForm.publishListingBtn")}
          </button>
        </div>
      </div>
    </div>
  );
}
