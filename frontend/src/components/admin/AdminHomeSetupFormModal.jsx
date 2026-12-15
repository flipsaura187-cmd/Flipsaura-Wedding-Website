"use client";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import api from "@/api/axios";
import { uploadFile } from "@/lib/uploadHelper";
import { CATALOGUE_GROUPS } from "@/constants/catalogue";
import CoverPhotoGrid from "@/components/vendor/CoverPhotoGrid";
import CoverImageField from "@/components/vendor/CoverImageField";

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

export default function AdminHomeSetupFormModal({
  isOpen,
  onClose,
  onSaved,
  initialData = null,
  isVendor = false,
}) {
  const { t } = useTranslation("dashboard");
  const isEdit = Boolean(initialData?._id);
  const [activeTab, setActiveTab] = useState("catalogue"); // 'catalogue' | 'basic' | 'photos'
  const [showSuccessPopup, setShowSuccessPopup] = useState(false);
  const [savedItemId, setSavedItemId] = useState(null);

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
    rentalPrice: "",
    about: "",
    description: "",
    images: [],
    mainCategories: [],
    subcategories: [],
    active: true,
    featured: false,
  });

  const [customSubcategoriesMap, setCustomSubcategoriesMap] = useState({});
  const [customInputs, setCustomInputs] = useState({});
  const [categoryPhotosMap, setCategoryPhotosMap] = useState({});
  const [activePhotoCategory, setActivePhotoCategory] = useState("general");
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
        rentalPrice: initialData.rentalPrice !== undefined ? String(initialData.rentalPrice) : (initialData.price ? String(initialData.price) : ""),
        about: initialData.about || "",
        description: initialData.description || "",
        images: Array.isArray(initialData.images) ? initialData.images : (Array.isArray(initialData.photos) ? initialData.photos : []),
        mainCategories: Array.isArray(initialData.mainCategories) ? initialData.mainCategories : [],
        subcategories: Array.isArray(initialData.subcategories) ? initialData.subcategories : [],
        active: initialData.active !== undefined ? initialData.active : true,
        featured: Boolean(initialData.featured),
      });

      const initialCustomMap =
        initialData.customSubcategoriesMap && typeof initialData.customSubcategoriesMap === "object"
          ? { ...initialData.customSubcategoriesMap }
          : {};

      // Detect any unmapped subcategories
      const allDefaultSubs = new Set(CATALOGUE_GROUPS.flatMap((g) => g.subcategories));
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
            const fallbackGroup = (initialData.mainCategories && initialData.mainCategories[0]) || "Tent & Pandal";
            initialCustomMap[fallbackGroup] = [...(initialCustomMap[fallbackGroup] || []), unmapped];
          }
        });
      }
      setCustomSubcategoriesMap(initialCustomMap);

      const initialCatPhotosMap = {};
      CATALOGUE_GROUPS.forEach((g) => {
        initialCatPhotosMap[g.name] = [];
      });
      if (initialData.categoryPhotosMap && typeof initialData.categoryPhotosMap === "object") {
        for (const [k, v] of Object.entries(initialData.categoryPhotosMap)) {
          if (Array.isArray(v)) initialCatPhotosMap[k] = [...v];
        }
      } else if (Array.isArray(initialData.categoryPhotos)) {
        initialData.categoryPhotos.forEach((cp) => {
          if (cp?.categoryName && Array.isArray(cp.images)) {
            initialCatPhotosMap[cp.categoryName] = [...cp.images];
          }
        });
      }
      setCategoryPhotosMap(initialCatPhotosMap);
      setActivePhotoCategory("general");
    } else {
      setCustomSubcategoriesMap({});
      const defaultCatPhotosMap = {};
      CATALOGUE_GROUPS.forEach((g) => {
        defaultCatPhotosMap[g.name] = [];
      });
      setCategoryPhotosMap(defaultCatPhotosMap);
      setActivePhotoCategory("general");
      setForm({
        title: "",
        ownerName: "",
        contactPhone: "",
        contactEmail: "",
        address: "",
        locality: "",
        city: "Daudnagar",
        state: "Bihar",
        pincode: "",
        price: "25000",
        rentalPrice: "25000",
        about: "",
        description: "",
        images: [],
        mainCategories: [
          "Tent & Pandal",
          "Furniture & Seating",
          "Stage & Decoration",
          "DJ & Sound System",
          "Lighting & Special Effects",
          "Power & Generator",
        ],
        subcategories: [
          "Waterproof Tent",
          "Wedding Pandal",
          "Plastic & Banquet Chairs",
          "VIP Sofa",
          "Wedding Stage",
          "Mandap Decoration",
          "Professional DJ",
          "Line Array Sound System",
          "LED Par Lights",
          "Generator (5 KVA / 10 KVA / 25 KVA / 62.5 KVA)",
        ],
        active: true,
        featured: false,
      });
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  // Catalogue toggle helpers
  const toggleSubcategory = (catName, subName) => {
    setForm((prev) => {
      const isSubSelected = prev.subcategories.includes(subName);
      const nextSubcategories = isSubSelected
        ? prev.subcategories.filter((s) => s !== subName)
        : [...prev.subcategories, subName];

      const group = CATALOGUE_GROUPS.find((g) => g.name === catName);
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
    const group = CATALOGUE_GROUPS.find((g) => g.name === catName);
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
    const group = CATALOGUE_GROUPS.find((g) => g.name === catName);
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
    const allSubs = CATALOGUE_GROUPS.flatMap((g) => g.subcategories);
    const allCustomSubs = Object.values(customSubcategoriesMap).flat();
    const allCats = CATALOGUE_GROUPS.map((g) => g.name);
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

  // Custom Item Handlers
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

  // Image upload & category photo handlers
  const allCategoryPhotosFlat = Object.values(categoryPhotosMap).flat();
  const allUniquePhotos = Array.from(new Set([...form.images, ...allCategoryPhotosFlat])).filter(Boolean);

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const invalid = files.find((f) => !f.type.startsWith("image/"));
    if (invalid) {
      setError(t("adminComponents.homeSetupForm.errInvalidImageFiles"));
      return;
    }

    setUploadingImage(true);
    const catLabel = activePhotoCategory === "general" ? t("adminComponents.homeSetupForm.mainListingCover") : activePhotoCategory;
    setUploadProgress(t("adminComponents.homeSetupForm.uploadingCategoryProgress", { current: 1, total: files.length, category: catLabel }));
    setError("");

    try {
      const uploadedUrls = [];
      for (let i = 0; i < files.length; i++) {
        setUploadProgress(t("adminComponents.homeSetupForm.uploadingCategoryProgress", { current: i + 1, total: files.length, category: catLabel }));
        const file = files[i];
        const url = await uploadFile(file, "flipsaura/homesetup");
        if (url) uploadedUrls.push(url);
      }

      if (activePhotoCategory === "general") {
        setForm((prev) => ({
          ...prev,
          images: [...prev.images, ...uploadedUrls],
        }));
      } else {
        setCategoryPhotosMap((prev) => {
          const current = prev[activePhotoCategory] || [];
          return {
            ...prev,
            [activePhotoCategory]: Array.from(new Set([...current, ...uploadedUrls])),
          };
        });
        setForm((prev) => ({
          ...prev,
          images: Array.from(new Set([...prev.images, ...uploadedUrls])),
        }));
      }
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

    if (activePhotoCategory === "general") {
      setForm((prev) => ({
        ...prev,
        images: prev.images.includes(url) ? prev.images : [...prev.images, url],
      }));
    } else {
      setCategoryPhotosMap((prev) => {
        const current = prev[activePhotoCategory] || [];
        if (current.includes(url)) return prev;
        return {
          ...prev,
          [activePhotoCategory]: [...current, url],
        };
      });
      setForm((prev) => ({
        ...prev,
        images: prev.images.includes(url) ? prev.images : [...prev.images, url],
      }));
    }
    setDirectImageUrl("");
  };

  const removeImage = (idx) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== idx),
    }));
  };

  const removeCategoryPhoto = (catName, targetUrl) => {
    setCategoryPhotosMap((prev) => {
      const current = prev[catName] || [];
      return {
        ...prev,
        [catName]: current.filter((u) => u !== targetUrl),
      };
    });
  };

  const setAsCoverPhoto = (targetUrl) => {
    setForm((prev) => {
      const remaining = prev.images.filter((u) => u !== targetUrl);
      return {
        ...prev,
        images: [targetUrl, ...remaining],
      };
    });
  };

  // Submit Handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!form.title.trim()) {
      setError(t("adminComponents.homeSetupForm.errTitleRequired"));
      setActiveTab("basic");
      return;
    }
    if (!form.city.trim()) {
      setError(t("adminComponents.shared.errCityRequired"));
      setActiveTab("basic");
      return;
    }

    setSubmitting(true);

    try {
      const allCatPhotos = [];
      const allCatImagesFlat = [];
      for (const [catName, imgs] of Object.entries(categoryPhotosMap)) {
        if (Array.isArray(imgs) && imgs.length > 0) {
          const grp = CATALOGUE_GROUPS.find((g) => g.name === catName);
          allCatPhotos.push({
            categoryName: catName,
            icon: grp?.icon || "🎪",
            images: imgs,
          });
          allCatImagesFlat.push(...imgs);
        }
      }

      const combinedImages = Array.from(new Set([...form.images, ...allCatImagesFlat])).filter(Boolean);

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
        price: Number(form.rentalPrice || form.price) || 0,
        rentalPrice: Number(form.rentalPrice || form.price) || 0,
        about: form.about.trim(),
        description: form.description.trim() || form.about.trim(),
        images: combinedImages.length > 0 ? combinedImages : ["https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226355/flipsaura/categories/category_home_setup.png"],
        categoryPhotosMap,
        categoryPhotos: allCatPhotos,
        mainCategories: form.mainCategories,
        subcategories: form.subcategories,
        customSubcategoriesMap: customSubcategoriesMap,
        active: Boolean(form.active),
        featured: Boolean(form.featured),
      };

      const endpoint = isVendor ? "/api/vendor/home-setup" : "/api/admin/home-setup";
      let res;
      if (isEdit) {
        res = await api.put(`${endpoint}/${initialData._id}`, payload);
      } else {
        res = await api.post(endpoint, payload);
      }

      if (res.data?.ok) {
        setSuccessMsg(isEdit ? t("adminComponents.homeSetupForm.updatedSuccess") : t("adminComponents.homeSetupForm.createdSuccess"));
        setSavedItemId(res.data.data?.item?._id || null);
        setShowSuccessPopup(true);
        if (onSaved) onSaved(res.data.data?.item);
      } else {
        throw new Error(res.data?.error || t("adminComponents.homeSetupForm.errSaveListing"));
      }
    } catch (err) {
      console.error("Save home setup error:", err);
      setError(err.response?.data?.error || err.message || t("adminComponents.homeSetupForm.errSaveListing"));
    } finally {
      setSubmitting(false);
    }
  };

  const totalSelectedCatalogueCount = form.subcategories.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-ink/60 backdrop-blur-sm overflow-y-auto">

      {/* ===== SUCCESS COMPLETION POPUP ===== */}
      {showSuccessPopup && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl border border-emerald-200 w-full max-w-md p-8 text-center animate-in fade-in zoom-in-95 duration-300">
            {/* Celebration Icon */}
            <div className="w-20 h-20 mx-auto mb-5 rounded-full bg-emerald-50 border-4 border-emerald-200 flex items-center justify-center">
              <span className="text-4xl">🎉</span>
            </div>

            <h2 className="font-serif text-2xl font-bold text-emerald-900 mb-2">
              {isEdit ? t("adminComponents.homeSetupForm.popupUpdatedTitle") : t("adminComponents.homeSetupForm.popupLiveTitle")}
            </h2>
            <p className="text-sm text-emerald-800/80 mb-1">
              {isEdit
                ? t("adminComponents.homeSetupForm.popupUpdatedDesc")
                : t("adminComponents.homeSetupForm.popupLiveDesc")}
            </p>

            {/* What was selected summary */}
            <div className="mt-4 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-left space-y-2">
              <p className="text-xs font-bold text-amber-900 uppercase tracking-wider">📋 {t("adminComponents.homeSetupForm.servicesSelectedLabel")}</p>
              <div className="flex flex-wrap gap-1.5">
                {form.mainCategories.length > 0 ? (
                  form.mainCategories.map((cat) => (
                    <span key={cat} className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-white border border-amber-300 text-amber-900">
                      ✓ {cat}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-muted">{t("adminComponents.homeSetupForm.noCategoriesSelected")}</span>
                )}
              </div>
              <p className="text-[11px] text-amber-800/70 pt-1">
                {t("adminComponents.homeSetupForm.equipmentSummary", { optionsCount: form.subcategories.length, groupsCount: form.mainCategories.length })}
              </p>
            </div>

            {/* Next steps hint */}
            {!isEdit && (
              <div className="mt-4 p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-left">
                <p className="text-xs font-bold text-blue-900 mb-1.5">💡 {t("adminComponents.homeSetupForm.nextAddPhotosTitle")}</p>
                <p className="text-[11px] text-blue-800/80">
                  {t("adminComponents.homeSetupForm.nextAddPhotosDesc")}
                </p>
              </div>
            )}

            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              {!isEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setShowSuccessPopup(false);
                    setActiveTab("photos");
                    // Re-open in photos tab for newly created item
                  }}
                  className="flex-1 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold transition shadow-sm cursor-pointer"
                >
                  📷 {t("adminComponents.homeSetupForm.addPhotosNowBtn")}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowSuccessPopup(false);
                  onClose();
                }}
                className="flex-1 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition shadow-sm cursor-pointer"
              >
                {isEdit ? t("adminComponents.homeSetupForm.doneBtn") : t("adminComponents.homeSetupForm.goMyServicesBtn")}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="relative w-full max-w-4xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-brand-100 flex flex-col max-h-[95vh] sm:max-h-[92vh] overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-start sm:items-center justify-between px-4 py-3 sm:px-6 sm:py-4 bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 text-white shrink-0 gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xl sm:text-2xl">🎪</span>
              <h2 className="font-serif text-lg sm:text-2xl font-bold tracking-tight truncate">
                {isEdit ? t("adminComponents.homeSetupForm.editTitle") : t("adminComponents.homeSetupForm.createTitle")}
              </h2>
            </div>
            <p className="text-[11px] sm:text-xs text-amber-100/90 mt-0.5 line-clamp-1">
              {t("adminComponents.homeSetupForm.subtitle")}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer text-sm font-bold shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Step Indicator */}
        <div className="shrink-0 px-3 sm:px-6 pt-3 sm:pt-4 pb-0 bg-white">
          <div className="flex items-center gap-0">
            {[
              { key: "catalogue", step: 1, label: t("adminComponents.homeSetupForm.stepSelectServices"), icon: "🎪" },
              { key: "basic", step: 2, label: t("adminComponents.homeSetupForm.stepBusinessDetails"), icon: "📋" },
              { key: "photos", step: 3, label: t("adminComponents.homeSetupForm.stepAddPhotos"), icon: "📷" },
            ].map((s, idx, arr) => {
              const isActive = activeTab === s.key;
              const isDone =
                (s.key === "catalogue" && (activeTab === "basic" || activeTab === "photos")) ||
                (s.key === "basic" && activeTab === "photos");
              return (
                <div key={s.key} className="flex items-center flex-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab(s.key)}
                    className={`flex flex-col items-center gap-1 cursor-pointer group transition-all flex-1 py-2 ${isActive ? "" : "opacity-70 hover:opacity-100"}`}
                  >
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center text-base font-bold border-2 transition-all ${
                      isDone
                        ? "bg-emerald-500 border-emerald-500 text-white shadow-sm"
                        : isActive
                        ? "bg-amber-600 border-amber-600 text-white shadow-md"
                        : "bg-gray-100 border-gray-200 text-gray-500 group-hover:border-amber-300"
                    }`}>
                      {isDone ? "✓" : s.icon}
                    </div>
                    <span className={`text-[10px] sm:text-xs font-semibold text-center leading-tight ${
                      isActive ? "text-amber-700" : isDone ? "text-emerald-700" : "text-gray-500"
                    }`}>
                      {s.label}
                    </span>
                  </button>
                  {idx < arr.length - 1 && (
                    <div className={`h-0.5 flex-1 mx-1 rounded-full transition-all ${
                      (s.key === "catalogue" && (activeTab === "basic" || activeTab === "photos")) ||
                      (s.key === "basic" && activeTab === "photos")
                        ? "bg-emerald-400"
                        : "bg-gray-200"
                    }`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Tab Navigation (hidden — step indicator replaces visual tabs, but kept for logic compat) */}
        <div className="hidden">
          <button type="button" onClick={() => setActiveTab("catalogue")} />
          <button type="button" onClick={() => setActiveTab("basic")} />
          <button type="button" onClick={() => setActiveTab("photos")} />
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

          {/* TAB 1: CATALOGUE & EQUIPMENT SETUP */}
          {activeTab === "catalogue" && (
            <div className="space-y-6">
              {/* Catalogue Summary Header */}
              <div className="bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 p-4 sm:p-5 rounded-2xl border border-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xl sm:text-2xl">🎪</span>
                    <h3 className="font-serif text-base sm:text-lg font-bold text-amber-950">
                      {t("adminComponents.homeSetupForm.catalogueHeading")}
                    </h3>
                  </div>
                  <p className="text-xs text-amber-900/80 mt-1">
                    {t("adminComponents.homeSetupForm.catalogueSubtitle")}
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

              {/* 7 Interactive Catalogue Groups */}
              <div className="space-y-5">
                {CATALOGUE_GROUPS.map((group, gIdx) => {
                  const letter = String.fromCharCode(65 + gIdx); // A, B, C, D...
                  const customItemsForGroup = customSubcategoriesMap[group.name] || [];
                  const allGroupItems = [...group.subcategories, ...customItemsForGroup];
                  const selectedInGroup = form.subcategories.filter((s) => allGroupItems.includes(s));
                  const isAllSelected = selectedInGroup.length === allGroupItems.length && allGroupItems.length > 0;

                  return (
                    <div
                      key={group.key}
                      className="p-5 rounded-2xl bg-white border border-line hover:border-amber-300 transition-all shadow-2xs space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-line/60">
                        <div className="flex items-center gap-2.5">
                          <span className="text-2xl">{group.icon}</span>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-serif text-sm font-bold text-ink">
                                {letter}. {group.name}
                              </h4>
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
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

                      {/* Items Chips */}
                      <div className="flex flex-wrap gap-2 pt-1">
                        {/* Standard Subcategories */}
                        {group.subcategories.map((subName) => {
                          const isSelected = form.subcategories.includes(subName);
                          return (
                            <button
                              key={subName}
                              type="button"
                              onClick={() => toggleSubcategory(group.name, subName)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                                isSelected
                                  ? "bg-emerald-600 text-white shadow-2xs border border-emerald-600 hover:bg-emerald-700"
                                  : "bg-surface hover:bg-amber-50 text-ink border border-line hover:border-amber-300"
                              }`}
                            >
                              <span>{isSelected ? "✓" : "+"}</span>
                              <span>{subName}</span>
                            </button>
                          );
                        })}

                        {/* Custom Added Subcategories */}
                        {customItemsForGroup.map((customItem) => {
                          const isSelected = form.subcategories.includes(customItem);
                          return (
                            <div
                              key={customItem}
                              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
                                isSelected
                                  ? "bg-emerald-600 text-white border-emerald-600"
                                  : "bg-surface text-ink border-line"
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

                      {/* Custom Item Input */}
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
                          placeholder={t("adminComponents.homeSetupForm.addCustomToGroupPlaceholder", { group: group.name })}
                          className="flex-1 px-3 py-1.5 rounded-xl border border-dashed border-gray-300 text-xs text-ink placeholder:text-muted focus:outline-none focus:border-brand-500 focus:bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddCustomToGroup(group.name, group.key)}
                          className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-amber-100 text-gray-800 text-xs font-semibold transition cursor-pointer shrink-0 text-center"
                        >
                          + {t("adminComponents.shared.addCustom")}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-4 flex justify-between items-center">
                <span className="text-xs text-muted">
                  {totalSelectedCatalogueCount > 0
                    ? `✅ ${t("adminComponents.homeSetupForm.selectedAcrossGroups", { count: totalSelectedCatalogueCount, groups: form.mainCategories.length })}`
                    : t("adminComponents.homeSetupForm.selectServicesHint")}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab("basic")}
                  className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition shadow-2xs cursor-pointer inline-flex items-center gap-1"
                >
                  {t("adminComponents.homeSetupForm.nextBasicBtn")}
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: BASIC INFORMATION & PRICING */}
          {activeTab === "basic" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-ink mb-1">
                    {t("adminComponents.homeSetupForm.businessTitleLabel")} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="title"
                    value={form.title}
                    onChange={handleChange}
                    placeholder={t("adminComponents.homeSetupForm.businessTitlePlaceholder")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">{t("adminComponents.homeSetupForm.ownerLabel")}</label>
                  <input
                    type="text"
                    name="ownerName"
                    value={form.ownerName}
                    onChange={handleChange}
                    placeholder="e.g. Ramesh Kumar Verma"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">{t("adminComponents.shared.contactPhone")}</label>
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
                  <label className="block text-xs font-semibold text-ink mb-1">{t("adminComponents.shared.contactEmail")}</label>
                  <input
                    type="email"
                    name="contactEmail"
                    value={form.contactEmail}
                    onChange={handleChange}
                    placeholder="e.g. vendor@flipsaura.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    {t("adminComponents.homeSetupForm.startingRateLabel")} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    name="rentalPrice"
                    value={form.rentalPrice}
                    onChange={handleChange}
                    placeholder="e.g. 25000"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    {t("adminComponents.homeSetupForm.cityLocationLabel")} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="city"
                    list="home-setup-cities"
                    value={form.city}
                    onChange={handleChange}
                    placeholder="e.g. Daudnagar, Aurangabad, Patna"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                    required
                  />
                  <datalist id="home-setup-cities">
                    {COMMON_CITIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">{t("adminComponents.shared.localityLandmark")}</label>
                  <input
                    type="text"
                    name="locality"
                    value={form.locality}
                    onChange={handleChange}
                    placeholder="e.g. Old GT Road, Main Market"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-ink mb-1">{t("adminComponents.homeSetupForm.addressLabel")}</label>
                  <input
                    type="text"
                    name="address"
                    value={form.address}
                    onChange={handleChange}
                    placeholder="e.g. Near Bus Stand, Daudnagar, Bihar"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-ink mb-1">{t("adminComponents.homeSetupForm.aboutLabel")}</label>
                  <textarea
                    rows={3}
                    name="about"
                    value={form.about}
                    onChange={handleChange}
                    placeholder={t("adminComponents.homeSetupForm.aboutPlaceholder")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-ink mb-1">{t("adminComponents.shared.detailedPoliciesLabel")}</label>
                  <textarea
                    rows={4}
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    placeholder={t("adminComponents.homeSetupForm.policiesPlaceholder")}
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
                    <span>{t("adminComponents.homeSetupForm.activeCheckbox")}</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-ink">
                    <input
                      type="checkbox"
                      name="featured"
                      checked={form.featured}
                      onChange={handleChange}
                      className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500"
                    />
                    <span>{t("adminComponents.homeSetupForm.featuredCheckbox")}</span>
                  </label>
                </div>

                <div className="md:col-span-2">
                  <CoverImageField
                    images={form.images}
                    onChange={(nextImages) => setForm((prev) => ({ ...prev, images: nextImages }))}
                    uploadFolder="flipsaura/homesetup"
                    label={t("adminComponents.homeSetupForm.coverPhotoLabel")}
                    subtitle={t("adminComponents.homeSetupForm.coverPhotoSubtitle")}
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-between items-center">
                <button
                  type="button"
                  onClick={() => setActiveTab("catalogue")}
                  className="px-4 py-2 rounded-xl border border-line text-xs font-semibold text-ink hover:bg-gray-50 transition cursor-pointer"
                >
                  {t("adminComponents.shared.backToCatalogue")}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("photos")}
                  className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition shadow-2xs cursor-pointer inline-flex items-center gap-1"
                >
                  {t("adminComponents.homeSetupForm.nextPhotosBtn")}
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: CATEGORY-WISE PHOTOS & SHOWCASE */}
          {activeTab === "photos" && (
            <div className="space-y-6">
              {/* Category-Wise Photos Explainer Banner */}
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-amber-500/10 border border-amber-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-start sm:items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center text-xl shrink-0 shadow-xs">
                    📸
                  </span>
                  <div>
                    <h4 className="font-serif font-bold text-sm sm:text-base text-amber-950">
                      {t("adminComponents.homeSetupForm.categoryPhotosTitle")}
                    </h4>
                    <p className="text-xs text-amber-900/80 mt-0.5">
                      {t("adminComponents.homeSetupForm.categoryPhotosSubtitle")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                    {t("adminComponents.homeSetupForm.totalPhotosBadge", { count: allUniquePhotos.length })}
                  </span>
                </div>
              </div>

              {/* Category Selection Tabs */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-ink uppercase tracking-wider flex items-center gap-1.5">
                    <span>📁</span>
                    <span>{t("adminComponents.homeSetupForm.selectCategoryManageLabel")}</span>
                  </label>
                  <span className="text-[11px] text-muted">{t("adminComponents.homeSetupForm.clickAnyCategoryTab")}</span>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {/* General / Cover Button */}
                  <button
                    type="button"
                    onClick={() => setActivePhotoCategory("general")}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer border ${
                      activePhotoCategory === "general"
                        ? "bg-amber-600 text-white border-amber-600 shadow-xs"
                        : "bg-white text-gray-700 border-line hover:border-amber-300 hover:bg-amber-50/50"
                    }`}
                  >
                    <span>🌟</span>
                    <span>{t("adminComponents.homeSetupForm.mainCoverGeneralTab")}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                        activePhotoCategory === "general"
                          ? "bg-white/20 text-white"
                          : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {form.images.length}
                    </span>
                  </button>

                  {/* 7 Catalogue Group Tabs */}
                  {CATALOGUE_GROUPS.map((grp) => {
                    const isSelectedInCatalogue = form.mainCategories.includes(grp.name);
                    const count = (categoryPhotosMap[grp.name] || []).length;
                    const isActive = activePhotoCategory === grp.name;

                    return (
                      <button
                        key={grp.key}
                        type="button"
                        onClick={() => setActivePhotoCategory(grp.name)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer border ${
                          isActive
                            ? "bg-amber-600 text-white border-amber-600 shadow-xs"
                            : isSelectedInCatalogue
                            ? "bg-white text-ink border-amber-200 hover:border-amber-400 hover:bg-amber-50/40"
                            : "bg-gray-50/90 text-muted border-line hover:border-gray-300 hover:text-ink"
                        }`}
                      >
                        <span>{grp.icon}</span>
                        <span>{grp.name}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                            isActive
                              ? "bg-white/20 text-white"
                              : count > 0
                              ? "bg-amber-100 text-amber-900 border border-amber-300"
                              : "bg-gray-100 text-gray-500"
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}

                  {/* View All Combined Tab */}
                  <button
                    type="button"
                    onClick={() => setActivePhotoCategory("all_overview")}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                      activePhotoCategory === "all_overview"
                        ? "bg-amber-600 text-white border-amber-600 shadow-xs"
                        : "bg-white text-gray-700 border-line hover:border-amber-300"
                    }`}
                  >
                    <span>🖼️</span>
                    <span>{t("adminComponents.homeSetupForm.allPhotosOverviewTab")}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                        activePhotoCategory === "all_overview"
                          ? "bg-white/20 text-white"
                          : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {allUniquePhotos.length}
                    </span>
                  </button>
                </div>
              </div>

              {/* ACTIVE CATEGORY UPLOADER & SHOWCASE */}
              {activePhotoCategory !== "all_overview" ? (
                <div className="space-y-4">
                  {/* Category Info Header */}
                  {(() => {
                    const guidance = {
                      "Tent & Pandal": {
                        icon: "⛺",
                        title: t("adminComponents.homeSetupForm.guidance.tentTitle"),
                        desc: t("adminComponents.homeSetupForm.guidance.tentDesc"),
                      },
                      "Furniture & Seating": {
                        icon: "🪑",
                        title: t("adminComponents.homeSetupForm.guidance.furnitureTitle"),
                        desc: t("adminComponents.homeSetupForm.guidance.furnitureDesc"),
                      },
                      "Stage & Decoration": {
                        icon: "🌸",
                        title: t("adminComponents.homeSetupForm.guidance.stageTitle"),
                        desc: t("adminComponents.homeSetupForm.guidance.stageDesc"),
                      },
                      "DJ & Sound System": {
                        icon: "🔊",
                        title: t("adminComponents.homeSetupForm.guidance.djTitle"),
                        desc: t("adminComponents.homeSetupForm.guidance.djDesc"),
                      },
                      "Lighting & Special Effects": {
                        icon: "💡",
                        title: t("adminComponents.homeSetupForm.guidance.lightingTitle"),
                        desc: t("adminComponents.homeSetupForm.guidance.lightingDesc"),
                      },
                      "Power & Generator": {
                        icon: "⚡",
                        title: t("adminComponents.homeSetupForm.guidance.powerTitle"),
                        desc: t("adminComponents.homeSetupForm.guidance.powerDesc"),
                      },
                      "Additional Facilities": {
                        icon: "🚪",
                        title: t("adminComponents.homeSetupForm.guidance.facilitiesTitle"),
                        desc: t("adminComponents.homeSetupForm.guidance.facilitiesDesc"),
                      },
                      general: {
                        icon: "🌟",
                        title: t("adminComponents.homeSetupForm.guidance.generalTitle"),
                        desc: t("adminComponents.homeSetupForm.guidance.generalDesc"),
                      },
                    };
                    const curMeta = guidance[activePhotoCategory] || {
                      icon: "🎪",
                      title: t("adminComponents.homeSetupForm.categoryPhotosFallbackTitle", { category: activePhotoCategory }),
                      desc: t("adminComponents.homeSetupForm.categoryPhotosFallbackDesc", { category: activePhotoCategory }),
                    };

                    const currentCategoryPhotos =
                      activePhotoCategory === "general"
                        ? form.images
                        : (categoryPhotosMap[activePhotoCategory] || []);

                    return (
                      <div className="p-5 rounded-2xl bg-surface border border-line space-y-4">
                        <div className="flex items-center justify-between gap-3 border-b border-line/70 pb-3">
                          <div className="flex items-center gap-2.5">
                            <span className="text-2xl">{curMeta.icon}</span>
                            <div>
                              <h4 className="font-bold text-sm text-ink">{curMeta.title}</h4>
                              <p className="text-[11px] text-muted mt-0.5">{curMeta.desc}</p>
                            </div>
                          </div>
                          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-200 shrink-0">
                            {t("adminComponents.roomForm.photosCountBadge", { count: currentCategoryPhotos.length })}
                          </span>
                        </div>

                        {/* File Upload Dropzone */}
                        <div className="flex flex-col sm:flex-row gap-3">
                          <label className="flex-1 flex flex-col items-center justify-center p-6 rounded-2xl border-2 border-dashed border-amber-300 hover:border-amber-500 bg-white transition cursor-pointer group shadow-2xs">
                            <span className="text-3xl mb-1 group-hover:scale-110 transition-transform">
                              {curMeta.icon || "📸"}
                            </span>
                            <span className="text-xs font-semibold text-ink">
                              {uploadingImage ? uploadProgress : t("adminComponents.homeSetupForm.uploadForCategory", { category: curMeta.title })}
                            </span>
                            <span className="text-[11px] text-muted mt-0.5">
                              {t("adminComponents.homeSetupForm.fileSizeHintMulti")}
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

                        {/* Direct URL Input */}
                        <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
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
                            placeholder={t("adminComponents.homeSetupForm.pasteUrlForCategoryPlaceholder", { category: curMeta.title })}
                            className="flex-1 px-3.5 py-2 rounded-xl border border-line text-xs text-ink focus:outline-none focus:border-amber-500 bg-white"
                          />
                          <button
                            type="button"
                            onClick={handleAddDirectImageUrl}
                            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition cursor-pointer shrink-0 shadow-2xs text-center"
                          >
                            + {t("adminComponents.shared.addImageUrlBtn")}
                          </button>
                        </div>

                        {/* Photos Grid for this Active Category */}
                        {currentCategoryPhotos.length > 0 ? (
                          <div className="pt-3 space-y-2">
                            <div className="flex items-center justify-between">
                              <h5 className="text-xs font-bold text-ink">
                                {t("adminComponents.homeSetupForm.uploadedPhotosCount", { count: currentCategoryPhotos.length })}
                              </h5>
                              <span className="text-[11px] text-muted">
                                {activePhotoCategory === "general"
                                  ? t("adminComponents.homeSetupForm.chooseMainCoverHint")
                                  : t("adminComponents.homeSetupForm.chooseCategoryCoverHint", { category: curMeta.title })}
                              </span>
                            </div>

                            <CoverPhotoGrid
                              images={currentCategoryPhotos}
                              onChange={(nextImgs) => {
                                if (activePhotoCategory === "general") {
                                  setForm((prev) => ({ ...prev, images: nextImgs }));
                                } else {
                                  setCategoryPhotosMap((prev) => ({
                                    ...prev,
                                    [activePhotoCategory]: nextImgs,
                                  }));
                                }
                              }}
                              aspectClass="aspect-video"
                              gridClass="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3"
                              coverLabel={activePhotoCategory === "general" ? t("adminComponents.homeSetupForm.mainCoverLabel") : t("adminComponents.homeSetupForm.catCoverLabel")}
                              coverBtnLabel={activePhotoCategory === "general" ? `★ ${t("adminComponents.roomForm.coverShortBtn")}` : t("adminComponents.homeSetupForm.catCoverLabel")}
                              tipText={
                                activePhotoCategory === "general"
                                  ? t("adminComponents.homeSetupForm.mainCoverTip")
                                  : t("adminComponents.homeSetupForm.catCoverTip")
                              }
                              altPrefix={curMeta.title}
                              extraAction={
                                activePhotoCategory !== "general"
                                  ? (imgUrl) => {
                                      const isMain = form.images?.[0] === imgUrl;
                                      return isMain ? (
                                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500 text-white">
                                          ⭐ {t("adminComponents.homeSetupForm.mainBadge")}
                                        </span>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => setAsCoverPhoto(imgUrl)}
                                          className="text-[10px] text-white hover:text-amber-300 font-bold bg-amber-600/80 hover:bg-amber-600 px-1.5 py-0.5 rounded transition cursor-pointer"
                                          title={t("adminComponents.homeSetupForm.setAsMainCoverTitle")}
                                        >
                                          ⭐ {t("adminComponents.homeSetupForm.mainBadge")}
                                        </button>
                                      );
                                    }
                                  : null
                              }
                            />
                          </div>
                        ) : (
                          <div className="p-8 rounded-xl border-2 border-dashed border-gray-200 bg-white/70 text-center space-y-2">
                            <span className="text-3xl block">{curMeta.icon}</span>
                            <p className="text-xs font-semibold text-ink">
                              {t("adminComponents.homeSetupForm.noPhotosForCategory", { category: curMeta.title })}
                            </p>
                            <p className="text-[11px] text-muted max-w-sm mx-auto">
                              {t("adminComponents.homeSetupForm.addPhotosHint", { category: curMeta.title })}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              ) : (
                /* ALL PHOTOS OVERVIEW VIEW */
                <div className="space-y-6">
                  {/* General Cover Photos */}
                  <div className="p-5 rounded-2xl bg-white border border-line space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">🌟</span>
                        <h4 className="font-bold text-sm text-ink">{t("adminComponents.homeSetupForm.mainCoverOverviewTitle")}</h4>
                      </div>
                      <span className="text-xs font-bold text-muted bg-gray-100 px-2 py-0.5 rounded-full">
                        {t("adminComponents.photographyDetails.photos", { count: form.images.length })}
                      </span>
                    </div>

                    {form.images.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {form.images.map((img, idx) => (
                          <div
                            key={idx}
                            className="relative group rounded-xl overflow-hidden border border-line aspect-video bg-gray-100"
                          >
                            <img src={img} alt={`${t("adminComponents.homeSetupForm.generalAlt")} ${idx + 1}`} className="w-full h-full object-cover" />
                            {idx === 0 && (
                              <span className="absolute bottom-1.5 left-1.5 text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-600 text-white shadow-2xs">
                                ⭐ {t("adminComponents.homeSetupForm.primaryCoverBadge")}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted italic">{t("adminComponents.homeSetupForm.noGeneralPhotos")}</p>
                    )}
                  </div>

                  {/* Each Subcategory Breakdown */}
                  {CATALOGUE_GROUPS.map((grp) => {
                    const imgs = categoryPhotosMap[grp.name] || [];
                    if (imgs.length === 0) return null;

                    return (
                      <div key={grp.key} className="p-5 rounded-2xl bg-white border border-line space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-xl">{grp.icon}</span>
                            <h4 className="font-bold text-sm text-ink">{grp.name}</h4>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                              {t("adminComponents.photographyDetails.photos", { count: imgs.length })}
                            </span>
                            <button
                              type="button"
                              onClick={() => setActivePhotoCategory(grp.name)}
                              className="text-xs font-semibold text-amber-600 hover:text-amber-700 underline cursor-pointer"
                            >
                              {t("adminComponents.homeSetupForm.manageBtn")}
                            </button>
                          </div>
                        </div>

                        <CoverPhotoGrid
                          images={imgs}
                          onChange={(nextImgs) =>
                            setCategoryPhotosMap((prev) => ({
                              ...prev,
                              [grp.name]: nextImgs,
                            }))
                          }
                          aspectClass="aspect-video"
                          gridClass="grid grid-cols-2 sm:grid-cols-4 gap-3"
                          coverLabel={t("adminComponents.homeSetupForm.catCoverLabel")}
                          coverBtnLabel={t("adminComponents.homeSetupForm.catCoverLabel")}
                          tipText={t("adminComponents.homeSetupForm.coverImageTip", { group: grp.name })}
                          altPrefix={grp.name}
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-4 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab("basic")}
                  className="px-4 py-2 rounded-xl border border-line text-xs font-semibold text-ink hover:bg-gray-50 transition cursor-pointer text-center"
                >
                  {t("adminComponents.shared.backToDetails")}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold transition shadow-sm cursor-pointer disabled:opacity-50 text-center"
                >
                  {submitting ? t("adminComponents.shared.savingListing") : isEdit ? t("adminComponents.homeSetupForm.updateBtn") : t("adminComponents.homeSetupForm.publishBtn")}
                </button>
              </div>
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="px-4 py-3 sm:px-6 sm:py-3.5 border-t border-line bg-surface/50 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-muted text-center sm:text-left">
            {t("adminComponents.homeSetupForm.footerSelectedSummary", { count: totalSelectedCatalogueCount, groups: form.mainCategories.length })}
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
              className="flex-1 sm:flex-initial px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition shadow-2xs cursor-pointer disabled:opacity-50 text-center"
            >
              {submitting ? t("admin.eventForm.saving") : isEdit ? `✓ ${t("adminComponents.shared.saveChanges")}` : t("adminComponents.homeSetupForm.publishFooterBtn")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

