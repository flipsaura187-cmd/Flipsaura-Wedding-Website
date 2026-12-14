"use client";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import api from "@/api/axios";
import { uploadFile } from "@/lib/uploadHelper";
import CoverPhotoGrid from "@/components/vendor/CoverPhotoGrid";
import CoverImageField from "@/components/vendor/CoverImageField";
import VideoLinksField from "@/components/admin/VideoLinksField";

export const VEG_STARTERS_DEFAULTS = [
  "Paneer Tikka",
  "Crispy Chilli Corn",
  "Veg Manchurian Dry",
  "Hara Bhara Kabab",
  "Spring Rolls",
  "Chilli Paneer",
  "Dahi Ke Sholay",
  "Aloo Tikki & Chaat Counter",
  "Golgappa / Puchka Live Stall",
  "Mocktails & Welcome Drinks",
];

export const NON_VEG_STARTERS_DEFAULTS = [
  "Chicken Tikka",
  "Tandoori Chicken",
  "Chilli Chicken Dry",
  "Chicken Malai Kabab",
  "Fish Amritsari Fry",
  "Mutton Seekh Kabab",
  "Chicken Lollipop",
];

export const VEG_THALI_MENU_DEFAULTS = [
  "Shahi Paneer / Paneer Butter Masala",
  "Dal Makhani / Dal Tadka",
  "Mix Veg / Seasonal Sabzi",
  "Jeera Rice / Veg Pulao",
  "Butter Naan / Tandoori Roti",
  "Boondi Raita & Green Salad",
  "Papad & Pickle",
  "Gulab Jamun / Rasmalai",
];

export const NON_VEG_THALI_MENU_DEFAULTS = [
  "Butter Chicken / Chicken Curry",
  "Mutton Rogan Josh / Handi Mutton",
  "Chicken Dum Biryani",
  "Dal Makhani / Jeera Rice",
  "Butter Naan / Tandoori Roti",
  "Raita & Onion Salad",
  "Sweet / Dessert",
];

export const FULL_PLATE_MENU_DEFAULTS = [
  "2 Veg / Non-Veg Starters",
  "2 Paneer & Special Main Course",
  "Dal Makhani & Seasonal Veg",
  "Biryani / Pulao",
  "Assorted Indian Breads (Naan, Kulcha, Roti)",
  "Live Chaat & Salad Bar",
  "2 Hot & Cold Desserts (Gulab Jamun, Ice Cream)",
];

export const CATERING_OCCASION_OPTIONS = [
  "Wedding & Reception",
  "Engagement / Roka",
  "Sangeet, Haldi & Mehndi",
  "Birthday Party",
  "Kitty Party",
  "Corporate & Family Events",
];

export const CATERING_BANQUET_OPTIONS = [
  "AC Hall / Indoor Banquet",
  "Non AC Banquet",
  "Open Air / Marriage Lawn",
  "Pandal Kitchen Setup",
  "Home & Terrace Catering",
];

export const CATERING_SPECIALTY_OPTIONS = [
  "North Indian & Bihari",
  "South Indian",
  "Mughlai & Biryani",
  "Chinese & Continental",
  "Live Chaat & Street Food",
  "Jain (No Onion / Garlic)",
  "Mithai & Desserts",
];

export const CATERING_OFFERING_OPTIONS = [
  "Pure Veg",
  "Non Veg",
  "Starters & Live Counters",
  "Full Thali & Buffet",
];

export const CATERING_AMENITY_OPTIONS = [
  "Car Parking Support",
  "Wheelchair Accessible Setup",
  "Uniformed Waiters & Captains",
  "Royal Brass / Bone China Crockery",
  "Hygienic Live Kitchen Setup",
  "Mineral Water & Ice Dispenser",
];

export const CATERING_GROUPS = [
  {
    key: "cuisines",
    name: "Cuisines & Regional Specialties",
    icon: "🍲",
    description: "Authentic regional culinary offerings and global cuisines.",
    subcategories: [
      "North Indian & Bihari (Shahi Paneer, Dal Makhani, Litti Chokha)",
      "Mughlai & Awadhi (Dum Biryani, Shahi Kebabs)",
      "South Indian Specialties",
      "Chinese & Pan-Asian Counter",
      "Italian Pasta & Continental Counter",
      "Rajasthani Dal Baati & Gujarati Rasoi",
    ],
  },
  {
    key: "live-counters",
    name: "Live Counters & Special Stalls",
    icon: "🥘",
    description: "Interactive on-spot cooking, chaat stalls, and dessert stations.",
    subcategories: [
      "Live Chaat, Tikki & Golgappa / Puchka Counter",
      "Live Tandoor & Barbeque Grill",
      "Live Dosa & Cheela Station",
      "Live Jalebi, Imarti & Rabdi Counter",
      "Mocktails & Fresh Fruit Juice Bar",
      "Artisan Ice Cream & Dessert Buffet",
      "Coffee & Kulhad Chai Counter",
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

export default function AdminCateringFormModal({
  isOpen,
  onClose,
  onSaved,
  initialData = null,
  isVendor = false,
  initialLocation = null,
}) {
  const { t } = useTranslation("dashboard");
  const isEdit = Boolean(initialData?._id);
  const [activeTab, setActiveTab] = useState("subcategories"); // 'subcategories' | 'basic' | 'photos'

  // Two primary subcategories: Starters & Thali
  const [startersEnabled, setStartersEnabled] = useState(true);
  const [startersPrice, setStartersPrice] = useState("");
  const [vegStarters, setVegStarters] = useState([]);
  const [nonVegStarters, setNonVegStarters] = useState([]);
  const [startersNotes, setStartersNotes] = useState("");
  const [customVegStarterInput, setCustomVegStarterInput] = useState("");
  const [customNonVegStarterInput, setCustomNonVegStarterInput] = useState("");

  const [thaliEnabled, setThaliEnabled] = useState(true);
  const [vegEnabled, setVegEnabled] = useState(true);
  const [nonVegEnabled, setNonVegEnabled] = useState(false);
  const [fullPlateEnabled, setFullPlateEnabled] = useState(false);

  const [vegMenu, setVegMenu] = useState([]);
  const [nonVegMenu, setNonVegMenu] = useState([]);
  const [fullPlateMenu, setFullPlateMenu] = useState([]);
  const [vegMenuDesc, setVegMenuDesc] = useState("");
  const [nonVegMenuDesc, setNonVegMenuDesc] = useState("");
  const [fullPlateLabel, setFullPlateLabel] = useState("Full Feast Plate / Royal Thali");
  const [fullPlatePrice, setFullPlatePrice] = useState("");
  const [fullPlateDesc, setFullPlateDesc] = useState("");
  const [customVegDishInput, setCustomVegDishInput] = useState("");
  const [customNonVegDishInput, setCustomNonVegDishInput] = useState("");
  const [customFullPlateDishInput, setCustomFullPlateDishInput] = useState("");

  // Justdial-style Business Highlights (NO Rating collected from vendor)
  const [cateringProfile, setCateringProfile] = useState({
    yearsInBusiness: "",
    seatingCapacityLabel: "",
    occasions: [],
    banquetTypes: [],
    specialties: [],
    offerings: [],
    amenities: [],
  });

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
    pricePerPlateVeg: "",
    pricePerPlateNonVeg: "",
    guestCapacity: "",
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
    setActiveTab("subcategories");

    if (initialData) {
      const sc = initialData.startersConfig || {};
      const tc = initialData.thaliConfig || {};
      const cp = initialData.cateringProfile || {};
      const subcatsList = Array.isArray(initialData.cateringSubcategories)
        ? initialData.cateringSubcategories
        : [];

      const hasStarters =
        Boolean(sc.enabled) ||
        subcatsList.includes("Starters") ||
        (sc.vegStarters?.length || 0) > 0 ||
        (sc.nonVegStarters?.length || 0) > 0;

      const hasVeg =
        tc.vegEnabled !== undefined
          ? Boolean(tc.vegEnabled)
          : Number(initialData.pricePerPlateVeg) > 0 || (initialData.vegMenu?.length || 0) > 0;
      const hasNonVeg =
        tc.nonVegEnabled !== undefined
          ? Boolean(tc.nonVegEnabled)
          : Number(initialData.pricePerPlateNonVeg) > 0 || (initialData.nonVegMenu?.length || 0) > 0;
      const hasFullPlate = Boolean(tc.fullPlateEnabled) || Number(tc.fullPlatePrice) > 0;
      const hasThali =
        Boolean(tc.enabled) || subcatsList.includes("Thali") || hasVeg || hasNonVeg || hasFullPlate;

      setStartersEnabled(hasStarters);
      setStartersPrice(sc.price ? String(sc.price) : "");
      setVegStarters(Array.isArray(sc.vegStarters) ? sc.vegStarters : []);
      setNonVegStarters(Array.isArray(sc.nonVegStarters) ? sc.nonVegStarters : []);
      setStartersNotes(sc.notes || "");

      setThaliEnabled(hasThali);
      setVegEnabled(hasVeg);
      setNonVegEnabled(hasNonVeg);
      setFullPlateEnabled(hasFullPlate);
      setVegMenu(Array.isArray(initialData.vegMenu) ? initialData.vegMenu : []);
      setNonVegMenu(Array.isArray(initialData.nonVegMenu) ? initialData.nonVegMenu : []);
      setFullPlateMenu(Array.isArray(tc.fullPlateMenu) ? tc.fullPlateMenu : []);
      setVegMenuDesc(initialData.vegMenuDescription || "");
      setNonVegMenuDesc(initialData.nonVegMenuDescription || "");
      setFullPlateLabel(tc.fullPlateLabel || "Full Feast Plate / Royal Thali");
      setFullPlatePrice(tc.fullPlatePrice ? String(tc.fullPlatePrice) : "");
      setFullPlateDesc(tc.fullPlateDescription || "");

      setCateringProfile({
        yearsInBusiness: cp.yearsInBusiness || "",
        seatingCapacityLabel: cp.seatingCapacityLabel || "",
        occasions: Array.isArray(cp.occasions) ? cp.occasions : [],
        banquetTypes: Array.isArray(cp.banquetTypes) ? cp.banquetTypes : [],
        specialties: Array.isArray(cp.specialties) ? cp.specialties : [],
        offerings: Array.isArray(cp.offerings) ? cp.offerings : [],
        amenities: Array.isArray(cp.amenities) ? cp.amenities : [],
      });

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
        pricePerPlateVeg: initialData.pricePerPlateVeg ? String(initialData.pricePerPlateVeg) : "",
        pricePerPlateNonVeg: initialData.pricePerPlateNonVeg ? String(initialData.pricePerPlateNonVeg) : "",
        guestCapacity: initialData.guestCapacity ? String(initialData.guestCapacity) : "150",
        about: initialData.about || "",
        description: initialData.description || "",
        images: Array.isArray(initialData.images) ? initialData.images : [],
        videos: Array.isArray(initialData.videos) ? initialData.videos : [],
        mainCategories: Array.isArray(initialData.mainCategories) ? initialData.mainCategories : [],
        subcategories: Array.isArray(initialData.subcategories) ? initialData.subcategories : [],
        active: initialData.active !== undefined ? initialData.active : true,
        featured: Boolean(initialData.featured),
      });
      setCustomSubcategoriesMap(
        initialData.customSubcategoriesMap && typeof initialData.customSubcategoriesMap === "object"
          ? { ...initialData.customSubcategoriesMap }
          : {}
      );
    } else {
      setStartersEnabled(true);
      setStartersPrice("250");
      setVegStarters(["Paneer Tikka", "Crispy Chilli Corn", "Hara Bhara Kabab", "Aloo Tikki & Chaat Counter"]);
      setNonVegStarters([]);
      setStartersNotes("");

      setThaliEnabled(true);
      setVegEnabled(true);
      setNonVegEnabled(false);
      setFullPlateEnabled(false);
      setVegMenu(["Shahi Paneer / Paneer Butter Masala", "Dal Makhani / Dal Tadka", "Mix Veg / Seasonal Sabzi", "Jeera Rice / Veg Pulao", "Butter Naan / Tandoori Roti", "Gulab Jamun / Rasmalai"]);
      setNonVegMenu([]);
      setFullPlateMenu([]);
      setVegMenuDesc("");
      setNonVegMenuDesc("");
      setFullPlateLabel("Full Feast Plate / Royal Thali");
      setFullPlatePrice("");
      setFullPlateDesc("");

      setCateringProfile({
        yearsInBusiness: "",
        seatingCapacityLabel: "",
        occasions: ["Wedding & Reception", "Engagement / Roka"],
        banquetTypes: ["Open Air / Marriage Lawn", "AC Hall / Indoor Banquet"],
        specialties: ["North Indian & Bihari", "Live Chaat & Street Food"],
        offerings: ["Pure Veg"],
        amenities: ["Uniformed Waiters & Captains", "Royal Brass / Bone China Crockery"],
      });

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
        pricePerPlateVeg: "450",
        pricePerPlateNonVeg: "",
        guestCapacity: "150",
        about: "",
        description: "",
        images: [],
        videos: [],
        mainCategories: ["Starters", "Thali"],
        subcategories: ["North Indian & Bihari (Shahi Paneer, Dal Makhani, Litti Chokha)"],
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

  const toggleInList = (setter, value) => {
    setter((prev) => (prev.includes(value) ? prev.filter((x) => x !== value) : [...prev, value]));
  };

  const addCustomDish = (inputValue, setInput, setList) => {
    const clean = inputValue.trim();
    if (!clean) return;
    setList((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setInput("");
  };

  const toggleProfileChip = (field, val) => {
    setCateringProfile((prev) => {
      const curr = prev[field] || [];
      return {
        ...prev,
        [field]: curr.includes(val) ? curr.filter((x) => x !== val) : [...curr, val],
      };
    });
  };

  const toggleGroupSubcategory = (groupName, subName) => {
    setForm((prev) => {
      const exists = prev.subcategories.includes(subName);
      const nextSubs = exists
        ? prev.subcategories.filter((s) => s !== subName)
        : [...prev.subcategories, subName];
      const nextMain =
        !exists && !prev.mainCategories.includes(groupName)
          ? [...prev.mainCategories, groupName]
          : prev.mainCategories;
      return { ...prev, subcategories: nextSubs, mainCategories: nextMain };
    });
  };

  const handleAddCustomToGroup = (groupName, groupKey) => {
    const val = (customInputs[groupKey] || "").trim();
    if (!val) return;
    setCustomSubcategoriesMap((prev) => {
      const existing = prev[groupName] || [];
      return existing.includes(val) ? prev : { ...prev, [groupName]: [...existing, val] };
    });
    setForm((prev) => ({
      ...prev,
      subcategories: prev.subcategories.includes(val) ? prev.subcategories : [...prev.subcategories, val],
      mainCategories: prev.mainCategories.includes(groupName) ? prev.mainCategories : [...prev.mainCategories, groupName],
    }));
    setCustomInputs((prev) => ({ ...prev, [groupKey]: "" }));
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
        const url = await uploadFile(files[i], "flipsaura/catering");
        if (url) uploadedUrls.push(url);
      }
      setForm((prev) => ({ ...prev, images: [...prev.images, ...uploadedUrls] }));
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!startersEnabled && !thaliEnabled) {
      setError("Please choose at least one catering subcategory: Starters or Thali.");
      setActiveTab("subcategories");
      return;
    }

    if (thaliEnabled && !vegEnabled && !nonVegEnabled && !fullPlateEnabled) {
      setError("Inside Thali, enable at least one option (Veg Thali, Non-Veg Thali, or Full Plate).");
      setActiveTab("subcategories");
      return;
    }

    if (!form.title.trim()) {
      setError(t("adminComponents.cateringForm.errNameRequired"));
      setActiveTab("basic");
      return;
    }

    if (!form.city.trim()) {
      setError(t("adminComponents.shared.errCityRequired"));
      setActiveTab("basic");
      return;
    }

    const vegPrice = thaliEnabled && vegEnabled ? Math.max(0, Number(form.pricePerPlateVeg) || 0) : 0;
    const nonVegPrice = thaliEnabled && nonVegEnabled ? Math.max(0, Number(form.pricePerPlateNonVeg) || 0) : 0;
    const fullPrice = thaliEnabled && fullPlateEnabled ? Math.max(0, Number(fullPlatePrice) || 0) : 0;
    const startPriceNum = startersEnabled ? Math.max(0, Number(startersPrice) || 0) : 0;
    const positivePrices = [vegPrice, nonVegPrice, fullPrice, startPriceNum].filter((v) => v > 0);

    if (positivePrices.length === 0) {
      setError("Please enter a valid price for Starters or at least one Thali/Plate option.");
      setActiveTab("subcategories");
      return;
    }

    setSubmitting(true);
    try {
      const cateringSubcategories = [];
      if (startersEnabled) cateringSubcategories.push("Starters");
      if (thaliEnabled) cateringSubcategories.push("Thali");

      const basePrice = Math.min(...positivePrices);
      const mergedMainCats = Array.from(new Set([...cateringSubcategories, ...form.mainCategories]));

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
        price: basePrice,
        pricePerPlateVeg: vegPrice,
        pricePerPlateNonVeg: nonVegPrice,
        vegMenu: thaliEnabled && vegEnabled ? vegMenu : [],
        nonVegMenu: thaliEnabled && nonVegEnabled ? nonVegMenu : [],
        vegMenuDescription: thaliEnabled && vegEnabled ? vegMenuDesc.trim() : "",
        nonVegMenuDescription: thaliEnabled && nonVegEnabled ? nonVegMenuDesc.trim() : "",
        cateringSubcategories,
        startersConfig: {
          enabled: startersEnabled,
          price: startPriceNum,
          vegStarters: startersEnabled ? vegStarters : [],
          nonVegStarters: startersEnabled ? nonVegStarters : [],
          notes: startersEnabled ? startersNotes.trim() : "",
        },
        thaliConfig: {
          enabled: thaliEnabled,
          vegEnabled: thaliEnabled && vegEnabled,
          nonVegEnabled: thaliEnabled && nonVegEnabled,
          fullPlateEnabled: thaliEnabled && fullPlateEnabled,
          fullPlatePrice: fullPrice,
          fullPlateLabel: fullPlateLabel.trim() || "Full Feast Plate / Royal Thali",
          fullPlateMenu: thaliEnabled && fullPlateEnabled ? fullPlateMenu : [],
          fullPlateDescription: thaliEnabled && fullPlateEnabled ? fullPlateDesc.trim() : "",
        },
        cateringProfile,
        guestCapacity: Number(form.guestCapacity) || 0,
        about: form.about.trim(),
        description: form.description.trim() || form.about.trim(),
        images:
          form.images.length > 0
            ? form.images
            : ["https://res.cloudinary.com/dvvpsnea0/image/upload/v1792226359/flipsaura/categories/category_food-catering.png"],
        videos: Array.isArray(form.videos) ? form.videos : [],
        mainCategories: mergedMainCats,
        subcategories: form.subcategories,
        customSubcategoriesMap,
        active: Boolean(form.active),
        featured: Boolean(form.featured),
      };

      const endpoint = isVendor ? "/api/vendor/catering" : "/api/admin/catering";
      const res = isEdit
        ? await api.put(`${endpoint}/${initialData._id}`, payload)
        : await api.post(endpoint, payload);

      if (res.data?.ok) {
        setSuccessMsg(isEdit ? t("adminComponents.cateringForm.updatedSuccess") : t("adminComponents.cateringForm.createdSuccess"));
        setTimeout(() => {
          if (onSaved) onSaved(res.data.data?.item);
          onClose();
        }, 650);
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-ink/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-brand-100 flex flex-col max-h-[95vh] sm:max-h-[92vh] overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-start sm:items-center justify-between px-4 py-3 sm:px-6 sm:py-4 bg-gradient-to-r from-orange-600 via-amber-600 to-red-600 text-white shrink-0 gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xl sm:text-2xl">🍽️</span>
              <h2 className="font-serif text-lg sm:text-2xl font-bold tracking-tight truncate">
                {isEdit ? t("adminComponents.cateringForm.editTitle") : t("adminComponents.cateringForm.createTitle")}
              </h2>
            </div>
            <p className="text-[11px] sm:text-xs text-orange-100/90 mt-0.5 line-clamp-1">
              {t("adminComponents.cateringForm.v2.headerSubtitle")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition cursor-pointer text-sm font-bold shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center border-b border-line bg-surface/50 px-2 sm:px-6 shrink-0 overflow-x-auto gap-1 sm:gap-2">
          {[
            { id: "subcategories", label: t("adminComponents.cateringForm.v2.tabStartersThali"), icon: "🍛" },
            { id: "basic", label: t("adminComponents.cateringForm.v2.tabBusinessHighlights"), icon: "📋" },
            { id: "photos", label: t("adminComponents.cateringForm.v2.tabPhotosVideos", { count: form.images.length + form.videos.length }), icon: "🎬" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`py-2.5 sm:py-3 px-3 sm:px-4 text-xs font-bold border-b-2 transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? "border-orange-600 text-orange-900 bg-orange-50/50"
                  : "border-transparent text-muted hover:text-ink"
              }`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-semibold">
              ⚠️ {error}
            </div>
          )}
          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-semibold">
              ✅ {successMsg}
            </div>
          )}

          {/* TAB 1: TWO SUBCATEGORIES — STARTERS & THALI */}
          {activeTab === "subcategories" && (
            <div className="space-y-6">
              {/* Subcategory Selector Banner */}
              <div className="p-4 rounded-2xl bg-orange-50/80 border border-orange-200 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-orange-900">
                  {t("adminComponents.cateringForm.v2.chooseSubcategoriesHeading")}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setStartersEnabled((v) => !v)}
                    className={`p-4 rounded-2xl border-2 text-left transition cursor-pointer flex items-start justify-between gap-3 ${
                      startersEnabled
                        ? "border-orange-600 bg-white shadow-sm"
                        : "border-orange-100 bg-white/60 opacity-75 hover:opacity-100"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 font-serif font-bold text-base text-ink">
                        <span>🍢</span> {t("adminComponents.cateringForm.v2.startersCardTitle")}
                      </div>
                      <p className="text-xs text-muted mt-1 m-0">
                        {t("adminComponents.cateringForm.v2.startersCardDesc")}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                        startersEnabled
                          ? "bg-orange-600 text-white"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {startersEnabled ? `✓ ${t("adminComponents.cateringForm.v2.selected")}` : `+ ${t("adminComponents.cateringForm.v2.select")}`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setThaliEnabled((v) => !v)}
                    className={`p-4 rounded-2xl border-2 text-left transition cursor-pointer flex items-start justify-between gap-3 ${
                      thaliEnabled
                        ? "border-emerald-600 bg-white shadow-sm"
                        : "border-orange-100 bg-white/60 opacity-75 hover:opacity-100"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 font-serif font-bold text-base text-ink">
                        <span>🍛</span> {t("adminComponents.cateringForm.v2.thaliCardTitle")}
                      </div>
                      <p className="text-xs text-muted mt-1 m-0">
                        {t("adminComponents.cateringForm.v2.thaliCardDesc")}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                        thaliEnabled
                          ? "bg-emerald-600 text-white"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {thaliEnabled ? `✓ ${t("adminComponents.cateringForm.v2.selected")}` : `+ ${t("adminComponents.cateringForm.v2.select")}`}
                    </span>
                  </button>
                </div>
              </div>

              {/* SUBCATEGORY 1: STARTERS */}
              {startersEnabled && (
                <div className="p-4 sm:p-5 rounded-2xl border-2 border-orange-200 bg-white space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-orange-100">
                    <div>
                      <h3 className="font-serif text-lg font-bold text-ink flex items-center gap-2">
                        <span>🍢</span> {t("adminComponents.cateringForm.v2.startersSectionTitle")}
                      </h3>
                      <p className="text-xs text-muted">
                        {t("adminComponents.cateringForm.v2.startersSectionDesc")}
                      </p>
                    </div>
                    <div className="w-full sm:w-52">
                      <label className="text-[10px] font-bold uppercase text-muted block mb-1">
                        {t("adminComponents.cateringForm.v2.startersRateLabel")}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={startersPrice}
                        onChange={(e) => setStartersPrice(e.target.value)}
                        placeholder={t("adminComponents.cateringForm.v2.startersRatePlaceholder")}
                        className="w-full px-3 py-2 rounded-xl border border-orange-200 text-sm font-bold text-ink"
                      />
                    </div>
                  </div>

                  {/* Veg Starters */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-emerald-800">🥦 {t("adminComponents.cateringForm.v2.vegStartersHeading")}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from(new Set([...VEG_STARTERS_DEFAULTS, ...vegStarters])).map((dish) => {
                        const selected = vegStarters.includes(dish);
                        return (
                          <button
                            key={dish}
                            type="button"
                            onClick={() => toggleInList(setVegStarters, dish)}
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                              selected
                                ? "bg-emerald-600 text-white border-emerald-600"
                                : "bg-surface text-ink border-line hover:border-emerald-300"
                            }`}
                          >
                            {selected ? "✓ " : "+ "}
                            {dish}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={customVegStarterInput}
                        onChange={(e) => setCustomVegStarterInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addCustomDish(customVegStarterInput, setCustomVegStarterInput, setVegStarters);
                          }
                        }}
                        placeholder={t("adminComponents.cateringForm.v2.customVegStarterPlaceholder")}
                        className="flex-1 px-3 py-1.5 rounded-xl border border-brand-200 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => addCustomDish(customVegStarterInput, setCustomVegStarterInput, setVegStarters)}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                      >
                        {t("adminComponents.cateringForm.v2.addBtn")}
                      </button>
                    </div>
                  </div>

                  {/* Non-Veg Starters */}
                  <div className="space-y-2 pt-2 border-t border-orange-50">
                    <div className="text-xs font-bold text-rose-800">🍗 {t("adminComponents.cateringForm.v2.nonVegStartersHeading")}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from(new Set([...NON_VEG_STARTERS_DEFAULTS, ...nonVegStarters])).map((dish) => {
                        const selected = nonVegStarters.includes(dish);
                        return (
                          <button
                            key={dish}
                            type="button"
                            onClick={() => toggleInList(setNonVegStarters, dish)}
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                              selected
                                ? "bg-rose-600 text-white border-rose-600"
                                : "bg-surface text-ink border-line hover:border-rose-300"
                            }`}
                          >
                            {selected ? "✓ " : "+ "}
                            {dish}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={customNonVegStarterInput}
                        onChange={(e) => setCustomNonVegStarterInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addCustomDish(customNonVegStarterInput, setCustomNonVegStarterInput, setNonVegStarters);
                          }
                        }}
                        placeholder={t("adminComponents.cateringForm.v2.customNonVegStarterPlaceholder")}
                        className="flex-1 px-3 py-1.5 rounded-xl border border-brand-200 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => addCustomDish(customNonVegStarterInput, setCustomNonVegStarterInput, setNonVegStarters)}
                        className="px-3.5 py-1.5 rounded-xl bg-rose-700 text-white text-xs font-bold cursor-pointer"
                      >
                        {t("adminComponents.cateringForm.v2.addBtn")}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-muted block mb-1">
                      {t("adminComponents.cateringForm.v2.startersNoteLabel")}
                    </label>
                    <input
                      value={startersNotes}
                      onChange={(e) => setStartersNotes(e.target.value)}
                      placeholder={t("adminComponents.cateringForm.v2.startersNotePlaceholder")}
                      className="w-full px-3 py-2 rounded-xl border border-line text-xs"
                    />
                  </div>
                </div>
              )}

              {/* SUBCATEGORY 2: THALI (VEG / NON-VEG / FULL PLATE WITH MENU) */}
              {thaliEnabled && (
                <div className="p-4 sm:p-5 rounded-2xl border-2 border-emerald-200 bg-white space-y-5">
                  <div className="pb-2 border-b border-emerald-100">
                    <h3 className="font-serif text-lg font-bold text-ink flex items-center gap-2">
                      <span>🍛</span> {t("adminComponents.cateringForm.v2.thaliSectionTitle")}
                    </h3>
                    <p className="text-xs text-muted">
                      {t("adminComponents.cateringForm.v2.thaliSectionDesc")}
                    </p>
                  </div>

                  {/* 1. Veg Thali */}
                  <div className={`p-4 rounded-2xl border ${vegEnabled ? "border-emerald-300 bg-emerald-50/30" : "border-gray-200 bg-gray-50/50"} space-y-3`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 font-bold text-sm text-emerald-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={vegEnabled}
                          onChange={(e) => setVegEnabled(e.target.checked)}
                          className="w-4 h-4 accent-emerald-600"
                        />
                        <span>🥦 {t("adminComponents.cateringForm.v2.pureVegThaliLabel")}</span>
                      </label>
                      {vegEnabled && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-muted">{t("adminComponents.cateringForm.v2.ratePerPlateLabel")}</span>
                          <input
                            type="number"
                            min={0}
                            name="pricePerPlateVeg"
                            value={form.pricePerPlateVeg}
                            onChange={handleChange}
                            placeholder="450"
                            className="w-28 px-3 py-1.5 rounded-xl border border-emerald-300 bg-white text-sm font-bold text-ink"
                          />
                        </div>
                      )}
                    </div>

                    {vegEnabled && (
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap gap-1.5">
                          {Array.from(new Set([...VEG_THALI_MENU_DEFAULTS, ...vegMenu])).map((dish) => {
                            const selected = vegMenu.includes(dish);
                            return (
                              <button
                                key={dish}
                                type="button"
                                onClick={() => toggleInList(setVegMenu, dish)}
                                className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                                  selected
                                    ? "bg-emerald-600 text-white border-emerald-600"
                                    : "bg-white text-ink border-emerald-200 hover:border-emerald-400"
                                }`}
                              >
                                {selected ? "✓ " : "+ "}
                                {dish}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={customVegDishInput}
                            onChange={(e) => setCustomVegDishInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addCustomDish(customVegDishInput, setCustomVegDishInput, setVegMenu);
                              }
                            }}
                            placeholder={t("adminComponents.cateringForm.v2.customVegDishPlaceholder")}
                            className="flex-1 px-3 py-1.5 rounded-xl border border-emerald-200 bg-white text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => addCustomDish(customVegDishInput, setCustomVegDishInput, setVegMenu)}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                          >
                            {t("adminComponents.cateringForm.v2.addDishBtn")}
                          </button>
                        </div>
                        <input
                          value={vegMenuDesc}
                          onChange={(e) => setVegMenuDesc(e.target.value)}
                          placeholder={t("adminComponents.cateringForm.v2.vegNotePlaceholder")}
                          className="w-full px-3 py-1.5 rounded-xl border border-emerald-200 bg-white text-xs"
                        />
                      </div>
                    )}
                  </div>

                  {/* 2. Non-Veg Thali */}
                  <div className={`p-4 rounded-2xl border ${nonVegEnabled ? "border-rose-300 bg-rose-50/30" : "border-gray-200 bg-gray-50/50"} space-y-3`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 font-bold text-sm text-rose-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={nonVegEnabled}
                          onChange={(e) => setNonVegEnabled(e.target.checked)}
                          className="w-4 h-4 accent-rose-600"
                        />
                        <span>🍗 {t("adminComponents.cateringForm.v2.nonVegThaliLabel")}</span>
                      </label>
                      {nonVegEnabled && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-muted">{t("adminComponents.cateringForm.v2.ratePerPlateLabel")}</span>
                          <input
                            type="number"
                            min={0}
                            name="pricePerPlateNonVeg"
                            value={form.pricePerPlateNonVeg}
                            onChange={handleChange}
                            placeholder="650"
                            className="w-28 px-3 py-1.5 rounded-xl border border-rose-300 bg-white text-sm font-bold text-ink"
                          />
                        </div>
                      )}
                    </div>

                    {nonVegEnabled && (
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap gap-1.5">
                          {Array.from(new Set([...NON_VEG_THALI_MENU_DEFAULTS, ...nonVegMenu])).map((dish) => {
                            const selected = nonVegMenu.includes(dish);
                            return (
                              <button
                                key={dish}
                                type="button"
                                onClick={() => toggleInList(setNonVegMenu, dish)}
                                className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                                  selected
                                    ? "bg-rose-600 text-white border-rose-600"
                                    : "bg-white text-ink border-rose-200 hover:border-rose-400"
                                }`}
                              >
                                {selected ? "✓ " : "+ "}
                                {dish}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={customNonVegDishInput}
                            onChange={(e) => setCustomNonVegDishInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addCustomDish(customNonVegDishInput, setCustomNonVegDishInput, setNonVegMenu);
                              }
                            }}
                            placeholder={t("adminComponents.cateringForm.v2.customNonVegDishPlaceholder")}
                            className="flex-1 px-3 py-1.5 rounded-xl border border-rose-200 bg-white text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => addCustomDish(customNonVegDishInput, setCustomNonVegDishInput, setNonVegMenu)}
                            className="px-3.5 py-1.5 rounded-xl bg-rose-700 text-white text-xs font-bold cursor-pointer"
                          >
                            {t("adminComponents.cateringForm.v2.addDishBtn")}
                          </button>
                        </div>
                        <input
                          value={nonVegMenuDesc}
                          onChange={(e) => setNonVegMenuDesc(e.target.value)}
                          placeholder={t("adminComponents.cateringForm.v2.nonVegNotePlaceholder")}
                          className="w-full px-3 py-1.5 rounded-xl border border-rose-200 bg-white text-xs"
                        />
                      </div>
                    )}
                  </div>

                  {/* 3. Full Plate / Royal Thali */}
                  <div className={`p-4 rounded-2xl border ${fullPlateEnabled ? "border-amber-300 bg-amber-50/30" : "border-gray-200 bg-gray-50/50"} space-y-3`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 font-bold text-sm text-amber-950 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={fullPlateEnabled}
                          onChange={(e) => setFullPlateEnabled(e.target.checked)}
                          className="w-4 h-4 accent-amber-600"
                        />
                        <span>👑 {t("adminComponents.cateringForm.v2.fullPlateLabel")}</span>
                      </label>
                      {fullPlateEnabled && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-muted">{t("adminComponents.cateringForm.v2.fullPlatePriceLabel")}</span>
                          <input
                            type="number"
                            min={0}
                            value={fullPlatePrice}
                            onChange={(e) => setFullPlatePrice(e.target.value)}
                            placeholder="850"
                            className="w-28 px-3 py-1.5 rounded-xl border border-amber-300 bg-white text-sm font-bold text-ink"
                          />
                        </div>
                      )}
                    </div>

                    {fullPlateEnabled && (
                      <div className="space-y-2.5">
                        <input
                          value={fullPlateLabel}
                          onChange={(e) => setFullPlateLabel(e.target.value)}
                          placeholder={t("adminComponents.cateringForm.v2.fullPlateTitlePlaceholder")}
                          className="w-full px-3 py-1.5 rounded-xl border border-amber-200 bg-white text-xs font-semibold"
                        />
                        <div className="flex flex-wrap gap-1.5">
                          {Array.from(new Set([...FULL_PLATE_MENU_DEFAULTS, ...fullPlateMenu])).map((dish) => {
                            const selected = fullPlateMenu.includes(dish);
                            return (
                              <button
                                key={dish}
                                type="button"
                                onClick={() => toggleInList(setFullPlateMenu, dish)}
                                className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                                  selected
                                    ? "bg-amber-600 text-white border-amber-600"
                                    : "bg-white text-ink border-amber-200 hover:border-amber-400"
                                }`}
                              >
                                {selected ? "✓ " : "+ "}
                                {dish}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={customFullPlateDishInput}
                            onChange={(e) => setCustomFullPlateDishInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addCustomDish(customFullPlateDishInput, setCustomFullPlateDishInput, setFullPlateMenu);
                              }
                            }}
                            placeholder={t("adminComponents.cateringForm.v2.customFullPlateItemPlaceholder")}
                            className="flex-1 px-3 py-1.5 rounded-xl border border-amber-200 bg-white text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => addCustomDish(customFullPlateDishInput, setCustomFullPlateDishInput, setFullPlateMenu)}
                            className="px-3.5 py-1.5 rounded-xl bg-amber-700 text-white text-xs font-bold cursor-pointer"
                          >
                            {t("adminComponents.cateringForm.v2.addItemBtn")}
                          </button>
                        </div>
                        <input
                          value={fullPlateDesc}
                          onChange={(e) => setFullPlateDesc(e.target.value)}
                          placeholder={t("adminComponents.cateringForm.v2.fullPlateSummaryPlaceholder")}
                          className="w-full px-3 py-1.5 rounded-xl border border-amber-200 bg-white text-xs"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Additional Cuisines & Live Counters */}
              {CATERING_GROUPS.map((group) => {
                const customItemsForGroup = customSubcategoriesMap[group.name] || [];
                const allItems = [...group.subcategories, ...customItemsForGroup];
                return (
                  <div key={group.key} className="p-4 rounded-2xl bg-white border border-line space-y-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{group.icon}</span>
                      <h4 className="font-serif text-sm font-bold text-ink">{group.name}</h4>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {allItems.map((subName) => {
                        const isSel = form.subcategories.includes(subName);
                        return (
                          <button
                            key={subName}
                            type="button"
                            onClick={() => toggleGroupSubcategory(group.name, subName)}
                            className={`px-2.5 py-1 rounded-xl text-xs font-medium border transition cursor-pointer ${
                              isSel
                                ? "bg-orange-600 text-white border-orange-600"
                                : "bg-surface text-ink border-line hover:border-orange-300"
                            }`}
                          >
                            {isSel ? "✓ " : "+ "}
                            {subName}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={customInputs[group.key] || ""}
                        onChange={(e) => setCustomInputs((p) => ({ ...p, [group.key]: e.target.value }))}
                        placeholder={t("adminComponents.cateringForm.v2.addCustomGroupPlaceholder", { group: group.name })}
                        className="flex-1 px-3 py-1.5 rounded-xl border border-dashed border-gray-300 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddCustomToGroup(group.name, group.key)}
                        className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-orange-100 text-xs font-bold cursor-pointer"
                      >
                        + {t("adminComponents.cateringForm.v2.addBtn")}
                      </button>
                    </div>
                  </div>
                );
              })}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setActiveTab("basic")}
                  className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold cursor-pointer"
                >
                  {t("adminComponents.cateringForm.v2.nextBusinessBtn")}
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: BUSINESS & JUSTDIAL-STYLE HIGHLIGHTS (NO RATING FIELD) */}
          {activeTab === "basic" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-ink mb-1">
                    {t("adminComponents.cateringForm.brandNameLabel")} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    required
                    type="text"
                    name="title"
                    value={form.title}
                    onChange={handleChange}
                    placeholder={t("adminComponents.cateringForm.brandNamePlaceholder")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">{t("adminComponents.cateringForm.headChefLabel")}</label>
                  <input
                    type="text"
                    name="ownerName"
                    value={form.ownerName}
                    onChange={handleChange}
                    placeholder={t("adminComponents.cateringForm.v2.headChefPlaceholder")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">{t("adminComponents.shared.contactPhone")}</label>
                  <input
                    type="text"
                    name="contactPhone"
                    value={form.contactPhone}
                    onChange={handleChange}
                    placeholder={t("adminComponents.cateringForm.v2.contactPhonePlaceholder")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">{t("adminComponents.cateringForm.v2.yearsInBusinessLabel")}</label>
                  <input
                    type="text"
                    value={cateringProfile.yearsInBusiness}
                    onChange={(e) =>
                      setCateringProfile((p) => ({ ...p, yearsInBusiness: e.target.value }))
                    }
                    placeholder={t("adminComponents.cateringForm.v2.yearsInBusinessPlaceholder")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    {t("adminComponents.cateringForm.v2.seatingCapacityLabel")}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={cateringProfile.seatingCapacityLabel}
                      onChange={(e) =>
                        setCateringProfile((p) => ({ ...p, seatingCapacityLabel: e.target.value }))
                      }
                      placeholder={t("adminComponents.cateringForm.v2.seatingCapacityPlaceholder")}
                      className="w-full px-3 py-2.5 rounded-xl border border-line text-xs text-ink"
                    />
                    <input
                      type="number"
                      name="guestCapacity"
                      value={form.guestCapacity}
                      onChange={handleChange}
                      placeholder={t("adminComponents.cateringForm.v2.minGuestsPlaceholder")}
                      className="w-full px-3 py-2.5 rounded-xl border border-line text-xs text-ink"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    {t("adminComponents.cateringForm.cityServiceAreaLabel")} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    required
                    type="text"
                    name="city"
                    list="catering-cities"
                    value={form.city}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink"
                  />
                  <datalist id="catering-cities">
                    {COMMON_CITIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">{t("adminComponents.cateringForm.localityLabel")}</label>
                  <input
                    type="text"
                    name="locality"
                    value={form.locality}
                    onChange={handleChange}
                    placeholder={t("adminComponents.cateringForm.v2.localityPlaceholder")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-ink mb-1">{t("adminComponents.cateringForm.addressLabel")}</label>
                  <input
                    type="text"
                    name="address"
                    value={form.address}
                    onChange={handleChange}
                    placeholder={t("adminComponents.cateringForm.v2.addressPlaceholder")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink"
                  />
                </div>
              </div>

              {/* Structured Highlights (Occasion, Banquet Type, Specialties, Offerings, Amenities) */}
              <div className="p-4 sm:p-5 rounded-2xl bg-orange-50/40 border border-orange-200 space-y-4">
                <div className="text-xs font-bold uppercase tracking-wider text-orange-950">
                  ✨ {t("adminComponents.cateringForm.v2.highlightsHeading")}
                </div>

                {[
                  { key: "occasions", label: t("adminComponents.cateringForm.v2.occasionsLabel"), options: CATERING_OCCASION_OPTIONS },
                  { key: "banquetTypes", label: t("adminComponents.cateringForm.v2.banquetTypesLabel"), options: CATERING_BANQUET_OPTIONS },
                  { key: "specialties", label: t("adminComponents.cateringForm.v2.specialtiesLabel"), options: CATERING_SPECIALTY_OPTIONS },
                  { key: "offerings", label: t("adminComponents.cateringForm.v2.offeringsLabel"), options: CATERING_OFFERING_OPTIONS },
                  { key: "amenities", label: t("adminComponents.cateringForm.v2.amenitiesLabel"), options: CATERING_AMENITY_OPTIONS },
                ].map((block) => (
                  <div key={block.key} className="space-y-1.5">
                    <div className="text-xs font-bold text-ink">{block.label}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {block.options.map((opt) => {
                        const active = (cateringProfile[block.key] || []).includes(opt);
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => toggleProfileChip(block.key, opt)}
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                              active
                                ? "bg-brand-600 text-white border-brand-600"
                                : "bg-white text-ink/85 border-brand-200 hover:border-brand-400"
                            }`}
                          >
                            {active ? "✓ " : "+ "}
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-ink mb-1">{t("adminComponents.cateringForm.aboutLabel")}</label>
                  <textarea
                    rows={2}
                    name="about"
                    value={form.about}
                    onChange={handleChange}
                    placeholder={t("adminComponents.cateringForm.aboutPlaceholder")}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-line text-sm text-ink focus:outline-none focus:border-brand-500"
                  />
                </div>
                <div className="md:col-span-2 flex flex-wrap items-center gap-5">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      name="active"
                      checked={form.active}
                      onChange={handleChange}
                      className="w-4 h-4 accent-orange-600"
                    />
                    <span>{t("adminComponents.cateringForm.activeCheckbox")}</span>
                  </label>
                  {!isVendor && (
                    <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        name="featured"
                        checked={form.featured}
                        onChange={handleChange}
                        className="w-4 h-4 accent-orange-600"
                      />
                      <span>{t("adminComponents.cateringForm.featuredCheckbox")}</span>
                    </label>
                  )}
                </div>

                <div className="md:col-span-2">
                  <CoverImageField
                    images={form.images}
                    onChange={(nextImages) => setForm((prev) => ({ ...prev, images: nextImages }))}
                    uploadFolder="flipsaura/catering"
                    label={t("adminComponents.cateringForm.coverPhotoLabel")}
                    subtitle={t("adminComponents.cateringForm.coverPhotoSubtitle")}
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PHOTOS */}
          {activeTab === "photos" && (
            <div className="space-y-5">
              <div className="p-5 rounded-2xl bg-surface border border-line space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted">
                  {t("adminComponents.cateringForm.photosHeading")}
                </h4>
                <label className="flex flex-col items-center justify-center p-6 rounded-2xl border-2 border-dashed border-gray-300 hover:border-brand-500 bg-white transition cursor-pointer">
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

                <div className="flex gap-2">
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
                    className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-orange-100 text-xs font-bold cursor-pointer"
                  >
                    + {t("adminComponents.shared.addImageUrlBtn")}
                  </button>
                </div>
              </div>

              {form.images.length > 0 && (
                <div className="space-y-2">
                  <h5 className="text-xs font-semibold text-ink">{t("adminComponents.shared.addedPhotosCount", { count: form.images.length })}</h5>
                  <CoverPhotoGrid
                    images={form.images}
                    onChange={(nextImages) => setForm((prev) => ({ ...prev, images: nextImages }))}
                    aspectClass="aspect-video"
                    gridClass="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3"
                    altPrefix={t("adminComponents.cateringForm.altPrefix")}
                  />
                </div>
              )}

              <div className="pt-4 border-t border-line">
                <VideoLinksField
                  videos={form.videos}
                  onChange={(nextVideos) => setForm((prev) => ({ ...prev, videos: nextVideos }))}
                  uploadFolder="flipsaura/catering-videos"
                  accent="orange"
                  heading={t("adminComponents.cateringForm.v2.videoHeading", { count: form.videos.length })}
                  subtitle={t("adminComponents.cateringForm.v2.videoSubtitle")}
                  titlePlaceholder={t("adminComponents.cateringForm.v2.videoTitlePlaceholder")}
                  defaultVideoTitle={t("adminComponents.cateringForm.v2.videoDefaultTitle")}
                  emptyText={t("adminComponents.cateringForm.v2.videoEmptyText")}
                />
              </div>
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="px-4 py-3 sm:px-6 sm:py-3.5 border-t border-line bg-surface/50 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-muted text-center sm:text-left">
            {t("adminComponents.cateringForm.v2.footerSubcategories")}{" "}
            <b className="text-ink">
              {[
                startersEnabled && t("adminComponents.cateringForm.v2.footerStarters"),
                thaliEnabled && t("adminComponents.cateringForm.v2.footerThali"),
              ]
                .filter(Boolean)
                .join(" & ") || t("adminComponents.cateringForm.v2.footerNone")}
            </b>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-initial px-4 py-2 rounded-xl border border-line text-xs font-semibold text-ink hover:bg-gray-100 cursor-pointer"
            >
              {t("admin.common.cancel")}
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting || uploadingImage}
              className="flex-1 sm:flex-initial px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-2xs cursor-pointer disabled:opacity-50"
            >
              {submitting ? t("admin.eventForm.saving") : isEdit ? t("adminComponents.cateringForm.updateBtn") : t("adminComponents.cateringForm.publishBtn")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
