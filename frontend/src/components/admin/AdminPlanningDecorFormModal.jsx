"use client";
import { useState, useEffect } from "react";
import { useDispatch } from "react-redux";
import { useTranslation } from "react-i18next";
import api from "@/api/axios";
import { uploadFile } from "@/lib/uploadHelper";
import CoverPhotoGrid from "@/components/vendor/CoverPhotoGrid";
import CoverImageField from "@/components/vendor/CoverImageField";
import VideoLinksField from "@/components/admin/VideoLinksField";
import { invalidateAll, invalidateItem } from "@/store/listingsSlice";

export const PLANNING_DECOR_GROUPS = [
  {
    key: "themes",
    name: "A. Decor Themes & Concepts",
    icon: "🎨",
    description: "Signature wedding visual themes, color palettes, and stylistic concepts.",
    subcategories: [
      "Royal Palace & Heritage Theme",
      "Floral Fairytale Theme",
      "Traditional Marwari & Bihari Setup",
      "Bohemian & Rustic Chic",
      "Minimalist Modern Pastel Theme",
      "Bollywood Glamour & Sparkle",
      "Eco-Friendly & Organic Botanical Theme",
    ],
  },
  {
    key: "mandap-stage",
    name: "B. Mandap & Stage Styling",
    icon: "🌸",
    description: "Grand wedding mandap architecture, reception stage backdrops, and floral canopies.",
    subcategories: [
      "Traditional Temple Floral Mandap",
      "Modern Geometric / Dome Mandap",
      "Floating Water Mandap Setup",
      "Shahi Glass Stage & Floral Chandeliers",
      "LED Screen & Red Carpet Stage",
      "Hanging Floral Wisteria Canopy",
    ],
  },
  {
    key: "entrance-pathway",
    name: "C. Entrance & Pathway Decor",
    icon: "✨",
    description: "Grand gate arches, illuminated walkways, and guest welcoming areas.",
    subcategories: [
      "Shahi Floral Arch Entrance Gate",
      "Fairy Lights & Crystal Bulb Tunnel",
      "Candle, Diya & Lantern Pathway",
      "Vintage Photobooth & 360 Selfie Booth",
      "Mirror Welcome Board & Calligraphy Easel",
    ],
  },
  {
    key: "pre-wedding",
    name: "D. Pre-Wedding Functions Decor",
    icon: "🎉",
    description: "Themed setups for Haldi, Mehndi, Sangeet, and Cocktail nights.",
    subcategories: [
      "Haldi Yellow Marigold & Urli Tub Setup",
      "Mehndi Bohemian Floor Seating & Canopy",
      "Sangeet Neon Signs & Disco Bar Lounge",
      "Cocktail Terrace & Cabana Setup",
      "Roka & Engagement Floral Backdrop",
    ],
  },
  {
    key: "coordination",
    name: "E. Planning & Coordination Services",
    icon: "📋",
    description: "Professional wedding management, budget planning, and day-of execution.",
    subcategories: [
      "Full Wedding Planning (End-to-End)",
      "Day-of Event Management & Coordination",
      "Vendor Sourcing, Negotiations & Logistics",
      "Guest Hospitality, Welcome Desk & RSVPs",
      "Bride & Groom Styling & Entry Coordination",
    ],
  },
];

const COMMON_CITIES = [
  "Daudnagar",
  "Aurangabad",
  "Patna",
  "Gaya",
  "Dehri on Sone",
  "Sasaram",
  "Muzaffarpur",
  "Bhagalpur",
  "Darbhanga",
  "Varanasi",
  "Ranchi",
];

export default function AdminPlanningDecorFormModal({
  isOpen,
  onClose,
  onSaved,
  initialData = null,
  isVendor = false,
  initialLocation = null,
}) {
  const { t } = useTranslation("dashboard");
  const isEdit = Boolean(initialData?._id);
  const dispatch = useDispatch();
  const [activeTab, setActiveTab] = useState("catalogue"); // 'catalogue' | 'basic' | 'photos'

  const [form, setForm] = useState({
    title: "",
    ownerName: "",
    contactPhone: "",
    contactEmail: "",
    address: "",
    locality: "",
    city: "Daudnagar",
    state: "Bihar",
    pincode: "",
    price: "",
    about: "",
    description: "",
    images: [],
    videos: [],
    mainCategories: [],
    subcategories: [],
    active: true,
    featured: false,
  });

  const [customSubcategoriesMap, setCustomSubcategoriesMap] = useState({});
  const [customInputs, setCustomInputs] = useState({});
  const [directImageUrl, setDirectImageUrl] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    setSuccessMsg("");
    setActiveTab("catalogue");

    if (initialData) {
      setForm({
        title: initialData.title || initialData.name || "",
        ownerName: initialData.ownerName || initialData.contactPerson || "",
        contactPhone: initialData.contactPhone || "",
        contactEmail: initialData.contactEmail || "",
        address: initialData.address || "",
        locality: initialData.locality || "",
        city: initialData.city || "Daudnagar",
        state: initialData.state || "Bihar",
        pincode: initialData.pincode || "",
        price: initialData.price !== undefined ? String(initialData.price) : "",
        about: initialData.about || "",
        description: initialData.description || "",
        images: Array.isArray(initialData.images) ? initialData.images : (Array.isArray(initialData.photos) ? initialData.photos : []),
        videos: Array.isArray(initialData.videos) ? initialData.videos : [],
        mainCategories: Array.isArray(initialData.mainCategories) ? initialData.mainCategories : [],
        subcategories: Array.isArray(initialData.subcategories) ? initialData.subcategories : [],
        active: initialData.active !== undefined ? initialData.active : true,
        featured: Boolean(initialData.featured),
      });

      const initialCustomMap =
        initialData.customSubcategoriesMap && typeof initialData.customSubcategoriesMap === "object"
          ? { ...initialData.customSubcategoriesMap }
          : {};

      const allDefaultSubs = new Set(PLANNING_DECOR_GROUPS.flatMap((g) => g.subcategories));
      const unmappedSubs = (initialData.subcategories || []).filter((s) => !allDefaultSubs.has(s));
      if (unmappedSubs.length > 0) {
        unmappedSubs.forEach((unmapped) => {
          let found = false;
          for (const k of Object.keys(initialCustomMap)) {
            if (Array.isArray(initialCustomMap[k]) && initialCustomMap[k].includes(unmapped)) {
              found = true;
              break;
            }
          }
          if (!found) {
            const fallbackGroup = (initialData.mainCategories && initialData.mainCategories[0]) || "A. Decor Themes & Concepts";
            initialCustomMap[fallbackGroup] = [...(initialCustomMap[fallbackGroup] || []), unmapped];
          }
        });
      }
      setCustomSubcategoriesMap(initialCustomMap);
    } else {
      setCustomSubcategoriesMap({});
      setForm({
        title: "",
        ownerName: "",
        contactPhone: "",
        contactEmail: "",
        address: "",
        locality: initialLocation?.localities || "",
        city: initialLocation?.city || "Daudnagar",
        state: initialLocation?.state || "Bihar",
        pincode: "",
        price: "45000",
        about: "",
        description: "",
        images: [],
        videos: [],
        mainCategories: [
          "A. Decor Themes & Concepts",
          "B. Mandap & Stage Styling",
          "C. Entrance & Pathway Decor",
        ],
        subcategories: [
          "Royal Palace & Heritage Theme",
          "Floral Fairytale Theme",
          "Traditional Temple Floral Mandap",
          "Shahi Glass Stage & Floral Chandeliers",
          "Shahi Floral Arch Entrance Gate",
          "Haldi Yellow Marigold & Urli Tub Setup",
        ],
        active: true,
        featured: false,
      });
    }
  }, [isOpen, initialData, initialLocation]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const toggleSubcategory = (catName, subName) => {
    setForm((prev) => {
      const isSubSelected = prev.subcategories.includes(subName);
      const nextSubcategories = isSubSelected
        ? prev.subcategories.filter((s) => s !== subName)
        : [...prev.subcategories, subName];

      const group = PLANNING_DECOR_GROUPS.find((g) => g.name === catName);
      const customItems = customSubcategoriesMap[catName] || [];
      const allKnownGroupSubs = [...(group?.subcategories || []), ...customItems];
      const anySelectedInGroup = allKnownGroupSubs.some((s) => nextSubcategories.includes(s));

      let nextMainCategories = [...prev.mainCategories];
      if (anySelectedInGroup && !nextMainCategories.includes(catName)) {
        nextMainCategories.push(catName);
      } else if (!anySelectedInGroup && nextMainCategories.includes(catName)) {
        nextMainCategories = nextMainCategories.filter((c) => c !== catName);
      }

      return {
        ...prev,
        subcategories: nextSubcategories,
        mainCategories: nextMainCategories,
      };
    });
  };

  const selectAllInGroup = (catName) => {
    const group = PLANNING_DECOR_GROUPS.find((g) => g.name === catName);
    if (!group) return;
    const customItems = customSubcategoriesMap[catName] || [];
    const allInGroup = [...group.subcategories, ...customItems];

    setForm((prev) => {
      const merged = Array.from(new Set([...prev.subcategories, ...allInGroup]));
      const nextMain = prev.mainCategories.includes(catName)
        ? prev.mainCategories
        : [...prev.mainCategories, catName];
      return {
        ...prev,
        subcategories: merged,
        mainCategories: nextMain,
      };
    });
  };

  const clearAllInGroup = (catName) => {
    const group = PLANNING_DECOR_GROUPS.find((g) => g.name === catName);
    if (!group) return;
    const customItems = customSubcategoriesMap[catName] || [];
    const allInGroup = [...group.subcategories, ...customItems];

    setForm((prev) => {
      const filtered = prev.subcategories.filter((s) => !allInGroup.includes(s));
      const nextMain = prev.mainCategories.filter((c) => c !== catName);
      return {
        ...prev,
        subcategories: filtered,
        mainCategories: nextMain,
      };
    });
  };

  const selectAllCatalogueServices = () => {
    const allSubs = PLANNING_DECOR_GROUPS.flatMap((g) => g.subcategories);
    const allCustomSubs = Object.values(customSubcategoriesMap).flat();
    const allCats = PLANNING_DECOR_GROUPS.map((g) => g.name);
    setForm((prev) => ({
      ...prev,
      subcategories: Array.from(new Set([...prev.subcategories, ...allSubs, ...allCustomSubs])),
      mainCategories: Array.from(new Set([...prev.mainCategories, ...allCats])),
    }));
  };

  const clearAllCatalogueServices = () => {
    setForm((prev) => ({
      ...prev,
      subcategories: [],
      mainCategories: [],
    }));
  };

  const handleAddCustomToGroup = (catName, catKey) => {
    const val = (customInputs[catKey] || "").trim();
    if (!val) return;

    setCustomSubcategoriesMap((prev) => {
      const existing = prev[catName] || [];
      if (existing.includes(val)) return prev;
      return { ...prev, [catName]: [...existing, val] };
    });

    setForm((prev) => {
      const nextSubs = prev.subcategories.includes(val) ? prev.subcategories : [...prev.subcategories, val];
      const nextMain = prev.mainCategories.includes(catName) ? prev.mainCategories : [...prev.mainCategories, catName];
      return {
        ...prev,
        subcategories: nextSubs,
        mainCategories: nextMain,
      };
    });

    setCustomInputs((prev) => ({ ...prev, [catKey]: "" }));
  };

  const handleRemoveCustomFromGroup = (catName, itemName) => {
    setCustomSubcategoriesMap((prev) => {
      const existing = prev[catName] || [];
      return { ...prev, [catName]: existing.filter((item) => item !== itemName) };
    });

    setForm((prev) => ({
      ...prev,
      subcategories: prev.subcategories.filter((s) => s !== itemName),
    }));
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    setUploadingImage(true);
    setUploadProgress(t("adminComponents.shared.uploadingIndex", { current: 1, total: files.length }));
    setError("");

    try {
      const uploadedUrls = [];
      for (let i = 0; i < files.length; i++) {
        setUploadProgress(t("adminComponents.shared.uploadingIndex", { current: i + 1, total: files.length }));
        const file = files[i];
        const url = await uploadFile(file, "flipsaura/planningdecor");
        if (url) uploadedUrls.push(url);
      }

      setForm((prev) => ({
        ...prev,
        images: [...prev.images, ...uploadedUrls],
      }));
    } catch (err) {
      console.error("Upload error:", err);
      setError(t("adminComponents.shared.errProcessImages"));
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!form.title.trim()) {
      setError(t("adminComponents.planningDecorForm.errNameRequired"));
      setActiveTab("basic");
      return;
    }
    if (!form.city.trim()) {
      setError(t("adminComponents.shared.errCityReq"));
      setActiveTab("basic");
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        title: form.title.trim(),
        name: form.title.trim(),
        ownerName: form.ownerName.trim(),
        contactPerson: form.ownerName.trim(),
        contactPhone: form.contactPhone.trim(),
        contactEmail: form.contactEmail.trim(),
        address: form.address.trim(),
        locality: form.locality.trim(),
        city: form.city.trim(),
        state: form.state.trim() || "Bihar",
        pincode: form.pincode.trim(),
        price: Number(form.price) || 0,
        rentalPrice: Number(form.price) || 0,
        about: form.about.trim(),
        description: form.description.trim() || form.about.trim(),
        images: form.images.length > 0 ? form.images : ["https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226356/flipsaura/categories/category_planning-decor.png"],
        videos: Array.isArray(form.videos) ? form.videos : [],
        mainCategories: form.mainCategories,
        subcategories: form.subcategories,
        customSubcategoriesMap: customSubcategoriesMap,
        active: Boolean(form.active),
        featured: Boolean(form.featured),
      };

      const endpoint = isVendor ? "/api/vendor/planning-decor" : "/api/admin/planning-decor";
      let res;
      if (isEdit) {
        res = await api.put(`${endpoint}/${initialData._id}`, payload);
      } else {
        res = await api.post(endpoint, payload);
      }

      if (res.data?.ok) {
        const savedId = res.data.data?.item?._id || initialData?._id;
        dispatch(invalidateAll());
        if (savedId) dispatch(invalidateItem(savedId));
        setSuccessMsg(
          isEdit
            ? t("adminComponents.planningDecorForm.updatedSuccess")
            : t("adminComponents.planningDecorForm.createdSuccess")
        );
        setTimeout(() => {
          if (onSaved) onSaved(res.data.data?.item);
          onClose();
        }, 700);
      } else {
        throw new Error(res.data?.error || t("adminComponents.shared.errSaveListing"));
      }
    } catch (err) {
      console.error("Save error:", err);
      setError(err.response?.data?.error || err.message || t("adminComponents.shared.errSaveListing"));
    } finally {
      setSubmitting(false);
    }
  };

  const totalSelectedCatalogueCount = form.subcategories.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-ink/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-brand-100 flex flex-col max-h-[95vh] sm:max-h-[92vh] overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-start sm:items-center justify-between px-4 py-3 sm:px-6 sm:py-4 bg-gradient-to-r from-rose-600 via-pink-600 to-rose-700 text-white shrink-0 gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xl sm:text-2xl">🎨</span>
              <h2 className="font-serif text-lg sm:text-2xl font-bold tracking-tight truncate">
                {isEdit ? t("adminComponents.planningDecorForm.editTitle") : t("adminComponents.planningDecorForm.createTitle")}
              </h2>
            </div>
            <p className="text-[11px] sm:text-xs text-rose-100/90 mt-0.5 line-clamp-1">
              {t("adminComponents.planningDecorForm.subtitle")}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label={t("admin.users.modal.closeBtn")}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer text-sm font-bold shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center border-b border-line bg-surface/50 px-2 sm:px-6 shrink-0 overflow-x-auto gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("catalogue")}
            className={`py-2.5 sm:py-3 px-2.5 sm:px-4 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === "catalogue"
                ? "border-rose-600 text-rose-900 bg-rose-50/50"
                : "border-transparent text-muted hover:text-ink"
            }`}
          >
            <span>🌸</span>
            <span>{t("adminComponents.planningDecorForm.tabCatalogue")}</span>
            <span className="ml-0.5 sm:ml-1 text-[10px] sm:text-[11px] px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold">
              {totalSelectedCatalogueCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("basic")}
            className={`py-2.5 sm:py-3 px-2.5 sm:px-4 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === "basic"
                ? "border-rose-600 text-rose-900 bg-rose-50/50"
                : "border-transparent text-muted hover:text-ink"
            }`}
          >
            <span>📋</span>
            <span>{t("adminComponents.planningDecorForm.tabBasic")}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("photos")}
            className={`py-2.5 sm:py-3 px-2.5 sm:px-4 text-xs font-semibold border-b-2 transition flex items-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === "photos"
                ? "border-rose-600 text-rose-900 bg-rose-50/50"
                : "border-transparent text-muted hover:text-ink"
            }`}
          >
            <span>🎬</span>
            <span>{t("adminComponents.planningDecorForm.v2.tabPhotosVideos")}</span>
            <span className="ml-0.5 sm:ml-1 text-[10px] sm:text-[11px] px-1.5 py-0.2 rounded-full bg-gray-100 text-gray-700">
              {form.images.length + form.videos.length}
            </span>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-4 sm:space-y-6">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium flex items-center gap-2">
              <span>⚠️</span>
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-medium flex items-center gap-2">
              <span>✅</span>
              <span>{successMsg}</span>
            </div>
          )}

          {/* TAB 1: CATALOGUE */}
          {activeTab === "catalogue" && (
            <div className="space-y-6">
              <div className="bg-gradient-to-r from-rose-50 via-pink-50 to-rose-50 p-4 sm:p-5 rounded-2xl border border-rose-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xl sm:text-2xl">🌸</span>
                    <h3 className="font-serif text-base sm:text-lg font-bold text-rose-950">
                      {t("adminComponents.planningDecorForm.catalogueHeading")}
                    </h3>
                  </div>
                  <p className="text-xs text-rose-900/80 mt-1">
                    {t("adminComponents.planningDecorForm.catalogueSubtitle")}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-start shrink-0">
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    {t("adminComponents.shared.selectedCount", { count: totalSelectedCatalogueCount })}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={selectAllCatalogueServices}
                      className="px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold bg-brand-600 hover:bg-brand-700 text-white transition shadow-2xs cursor-pointer"
                    >
                      {t("adminComponents.shared.selectAll")}
                    </button>
                    <button
                      type="button"
                      onClick={clearAllCatalogueServices}
                      className="px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold bg-white hover:bg-gray-50 text-gray-700 border border-line transition cursor-pointer"
                    >
                      {t("adminComponents.shared.clearAll")}
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-5">
                {PLANNING_DECOR_GROUPS.map((group) => {
                  const customItemsForGroup = customSubcategoriesMap[group.name] || [];
                  const allGroupItems = [...group.subcategories, ...customItemsForGroup];
                  const selectedInGroup = form.subcategories.filter((s) => allGroupItems.includes(s));
                  const isAllSelected = selectedInGroup.length === allGroupItems.length && allGroupItems.length > 0;

                  return (
                    <div
                      key={group.key}
                      className="p-5 rounded-2xl bg-white border border-line hover:border-rose-300 transition-all shadow-2xs space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-line/60">
                        <div className="flex items-center gap-2.5">
                          <span className="text-2xl">{group.icon}</span>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-serif text-sm font-bold text-ink">{group.name}</h4>
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200">
                                {t("adminComponents.shared.selectedOfTotal", { selected: selectedInGroup.length, total: allGroupItems.length })}
                              </span>
                            </div>
                            <p className="text-[11px] text-muted mt-0.5">{group.description}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-auto">
                          {!isAllSelected && (
                            <button
                              type="button"
                              onClick={() => selectAllInGroup(group.name)}
                              className="text-[11px] font-semibold text-brand-600 hover:text-brand-800 hover:underline cursor-pointer"
                            >
                              + {t("adminComponents.shared.selectAll")}
                            </button>
                          )}
                          {selectedInGroup.length > 0 && (
                            <button
                              type="button"
                              onClick={() => clearAllInGroup(group.name)}
                              className="text-[11px] font-semibold text-rose-600 hover:text-rose-800 hover:underline cursor-pointer"
                            >
                              {t("adminComponents.shared.clear")}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        {group.subcategories.map((subName) => {
                          const isSelected = form.subcategories.includes(subName);
                          return (
                            <button
                              key={subName}
                              type="button"
                              onClick={() => toggleSubcategory(group.name, subName)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                                isSelected
                                  ? "bg-rose-600 text-white shadow-2xs border border-rose-600 hover:bg-rose-700"
                                  : "bg-surface hover:bg-rose-50 text-ink border border-line hover:border-rose-300"
                              }`}
                            >
                              <span>{isSelected ? "✓" : "+"}</span>
                              <span>{subName}</span>
                            </button>
                          );
                        })}

                        {customItemsForGroup.map((customItem) => {
                          const isSelected = form.subcategories.includes(customItem);
                          return (
                            <div
                              key={customItem}
                              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
                                isSelected ? "bg-rose-600 text-white border-rose-600" : "bg-surface text-ink border-line"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => toggleSubcategory(group.name, customItem)}
                                className="cursor-pointer"
                              >
                                <span>{isSelected ? "✓" : "+"} </span>
                                <span>{customItem}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveCustomFromGroup(group.name, customItem)}
                                title={t("adminComponents.shared.deleteCustomItemTitle")}
                                className="ml-1 text-xs opacity-70 hover:opacity-100 hover:text-rose-200 cursor-pointer"
                              >
                                ✕
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <input
                          type="text"
                          value={customInputs[group.key] || ""}
                          onChange={(e) =>
                            setCustomInputs((prev) => ({ ...prev, [group.key]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddCustomToGroup(group.name, group.key);
                            }
                          }}
                          placeholder={t("adminComponents.planningDecorForm.addCustomToGroupPlaceholder", { group: group.name })}
                          className="flex-1 px-3 py-1.5 rounded-xl border border-dashed border-gray-300 text-xs text-ink placeholder:text-muted focus:outline-none focus:border-brand-500 focus:bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddCustomToGroup(group.name, group.key)}
                          className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-rose-100 text-gray-800 text-xs font-semibold transition cursor-pointer shrink-0 text-center"
                        >
                          + {t("adminComponents.shared.addCustom")}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-4 flex justify-between items-center">
                <span className="text-xs text-muted">{t("adminComponents.planningDecorForm.proceedBasicHint")}</span>
                <button
                  type="button"
                  onClick={() => setActiveTab("basic")}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-2xs cursor-pointer inline-flex items-center gap-1"
                >
                  {t("adminComponents.planningDecorForm.nextBasicBtn")} →
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: BASIC DETAILS */}
          {activeTab === "basic" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-ink mb-1">
                    {t("adminComponents.planningDecorForm.companyNameLabel")} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="title"
                    value={form.title}
                    onChange={handleChange}
                    placeholder={t("adminComponents.planningDecorForm.companyNamePlaceholder")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    {t("adminComponents.planningDecorForm.ownerNameLabel")}
                  </label>
                  <input
                    type="text"
                    name="ownerName"
                    value={form.ownerName}
                    onChange={handleChange}
                    placeholder="e.g. Anjali Singhania"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    {t("adminComponents.shared.contactPhone")}
                  </label>
                  <input
                    type="text"
                    name="contactPhone"
                    value={form.contactPhone}
                    onChange={handleChange}
                    placeholder="e.g. 9876543210"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    {t("adminComponents.shared.contactEmail")}
                  </label>
                  <input
                    type="email"
                    name="contactEmail"
                    value={form.contactEmail}
                    onChange={handleChange}
                    placeholder="e.g. decor@flipsaura.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    {t("adminComponents.planningDecorForm.startingRateLabel")} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    name="price"
                    value={form.price}
                    onChange={handleChange}
                    placeholder="e.g. 45000"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    {t("adminComponents.shared.cityBaseLocation")} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="city"
                    list="decor-cities"
                    value={form.city}
                    onChange={handleChange}
                    placeholder="e.g. Daudnagar, Patna, Aurangabad"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                    required
                  />
                  <datalist id="decor-cities">
                    {COMMON_CITIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    {t("adminComponents.shared.localityLandmark")}
                  </label>
                  <input
                    type="text"
                    name="locality"
                    value={form.locality}
                    onChange={handleChange}
                    placeholder="e.g. Boring Road, Main Market"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-ink mb-1">
                    {t("adminComponents.shared.officeAddress")}
                  </label>
                  <input
                    type="text"
                    name="address"
                    value={form.address}
                    onChange={handleChange}
                    placeholder="e.g. 2nd Floor, Grand Plaza, Daudnagar, Bihar"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-ink mb-1">
                    {t("adminComponents.planningDecorForm.aboutLabel")}
                  </label>
                  <textarea
                    rows={3}
                    name="about"
                    value={form.about}
                    onChange={handleChange}
                    placeholder={t("adminComponents.planningDecorForm.aboutPlaceholder")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-ink mb-1">
                    {t("adminComponents.shared.detailedPoliciesLabel")}
                  </label>
                  <textarea
                    rows={4}
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    placeholder={t("adminComponents.planningDecorForm.policiesPlaceholder")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div className="md:col-span-2 flex flex-wrap items-center gap-4 sm:gap-6 pt-2">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-ink">
                    <input
                      type="checkbox"
                      name="active"
                      checked={form.active}
                      onChange={handleChange}
                      className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500"
                    />
                    <span>{t("adminComponents.shared.activeForInquiries")}</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-ink">
                    <input
                      type="checkbox"
                      name="featured"
                      checked={form.featured}
                      onChange={handleChange}
                      className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500"
                    />
                    <span>{t("adminComponents.planningDecorForm.featuredAgency")}</span>
                  </label>
                </div>

                <div className="md:col-span-2">
                  <CoverImageField
                    images={form.images}
                    onChange={(nextImages) => setForm((prev) => ({ ...prev, images: nextImages }))}
                    uploadFolder="flipsaura/planningdecor"
                    label={t("adminComponents.planningDecorForm.coverPhotoLabel")}
                    subtitle={t("adminComponents.planningDecorForm.coverPhotoSubtitle")}
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-between items-center">
                <button
                  type="button"
                  onClick={() => setActiveTab("catalogue")}
                  className="px-4 py-2 rounded-xl border border-line text-xs font-semibold text-ink hover:bg-gray-50 transition cursor-pointer"
                >
                  ← {t("adminComponents.shared.backToCatalogue")}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("photos")}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-2xs cursor-pointer inline-flex items-center gap-1"
                >
                  {t("adminComponents.planningDecorForm.v2.nextPhotosVideosBtn")}
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: PHOTOS */}
          {activeTab === "photos" && (
            <div className="space-y-6">
              <div className="p-5 rounded-2xl bg-surface border border-line space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted">
                  {t("adminComponents.planningDecorForm.photosHeading")}
                </h4>
                <div className="flex flex-col sm:flex-row gap-3">
                  <label className="flex-1 flex flex-col items-center justify-center p-6 rounded-2xl border-2 border-dashed border-gray-300 hover:border-brand-500 bg-white transition cursor-pointer">
                    <span className="text-3xl mb-1">📸</span>
                    <span className="text-xs font-semibold text-ink">
                      {uploadingImage ? uploadProgress : t("adminComponents.shared.clickUploadMultiple")}
                    </span>
                    <span className="text-[11px] text-muted mt-0.5">{t("adminComponents.shared.fileSizeHint10mb")}</span>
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

                <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="url"
                    value={directImageUrl}
                    onChange={(e) => setDirectImageUrl(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddDirectImageUrl();
                      }
                    }}
                    placeholder={t("adminComponents.shared.pasteDirectImageUrl")}
                    className="flex-1 px-3.5 py-2 rounded-xl border border-line text-xs text-ink focus:outline-none focus:border-brand-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddDirectImageUrl}
                    className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-rose-100 text-gray-800 text-xs font-semibold transition cursor-pointer shrink-0 text-center"
                  >
                    + {t("adminComponents.shared.addImageUrlBtn")}
                  </button>
                </div>
              </div>

              {form.images.length > 0 && (
                <div className="space-y-2">
                  <h5 className="text-xs font-semibold text-ink">
                    {t("adminComponents.shared.addedPhotosCount", { count: form.images.length })}
                  </h5>
                  <CoverPhotoGrid
                    images={form.images}
                    onChange={(nextImages) => setForm((prev) => ({ ...prev, images: nextImages }))}
                    aspectClass="aspect-video"
                    gridClass="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3"
                    altPrefix={t("adminComponents.planningDecorForm.altPrefix")}
                  />
                </div>
              )}

              <div className="pt-4 border-t border-line">
                <VideoLinksField
                  videos={form.videos}
                  onChange={(nextVideos) => setForm((prev) => ({ ...prev, videos: nextVideos }))}
                  uploadFolder="flipsaura/planningdecor-videos"
                  accent="rose"
                  heading={`Decor Setup & Event Videos (${form.videos.length})`}
                  subtitle="Upload short venue/mandap walkthrough clips or paste YouTube, Instagram Reel, or MP4 links."
                  titlePlaceholder="e.g. Royal Mandap & Lighting Walkthrough"
                  defaultVideoTitle="Decor Video"
                  emptyText="No decor videos added yet. Upload a video clip or paste YouTube/Reel links above."
                />
              </div>

              <div className="pt-4 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab("basic")}
                  className="px-4 py-2 rounded-xl border border-line text-xs font-semibold text-ink hover:bg-gray-50 transition cursor-pointer text-center"
                >
                  ← {t("adminComponents.shared.backToDetails")}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold transition shadow-sm cursor-pointer disabled:opacity-50 text-center"
                >
                  {submitting ? t("adminComponents.shared.savingListing") : isEdit ? t("adminComponents.planningDecorForm.updateBtn") : t("adminComponents.planningDecorForm.publishBtn")}
                </button>
              </div>
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="px-4 py-3 sm:px-6 sm:py-3.5 border-t border-line bg-surface/50 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-muted text-center sm:text-left">
            {t("adminComponents.planningDecorForm.footerSelectedSummary", { count: totalSelectedCatalogueCount })}
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-initial px-4 py-2 rounded-xl border border-line text-xs font-semibold text-ink hover:bg-gray-100 transition cursor-pointer text-center"
            >
              {t("admin.common.cancel")}
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="flex-1 sm:flex-initial px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-2xs cursor-pointer disabled:opacity-50 text-center"
            >
              {submitting ? t("admin.eventForm.saving") : isEdit ? t("adminComponents.shared.saveChanges") : t("adminComponents.shared.saveAndPublish")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

