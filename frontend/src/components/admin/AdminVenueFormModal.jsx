"use client";
import { useState, useEffect } from "react";
import { useDispatch } from "react-redux";
import { useTranslation } from "react-i18next";
import api from "@/api/axios";
import { uploadFile } from "@/lib/uploadHelper";
import CoverPhotoGrid from "@/components/vendor/CoverPhotoGrid";
import CoverImageField from "@/components/vendor/CoverImageField";
import VideoLinksField from "@/components/admin/VideoLinksField";
import { CATALOGUE_GROUPS } from "@/constants/catalogue";
import { invalidateVenues, invalidateItem, invalidateHome } from "@/store/listingsSlice";
import { getVenueCapacityStats } from "@/lib/venueUtils";

export const VENUE_PRIMARY_CATEGORIES = [
  {
    id: "Banquet Halls",
    label: "Banquet Halls",
    icon: "🏛️",
    desc: "Grand indoor AC halls for lavish wedding ceremonies, sangeet & receptions.",
  },
  {
    id: "Marriage Garden / Lawns",
    label: "Marriage Garden / Lawns",
    icon: "🌿",
    desc: "Expansive green lawns & open-air grounds for grand outdoor celebrations.",
  },
  {
    id: "Wedding Resorts",
    label: "Wedding Resorts",
    icon: "🏰",
    desc: "Luxury destination resorts with stay rooms, lawns, and banquet halls.",
  },
  {
    id: "Small Function / Party Halls",
    label: "Small Function / Party Halls",
    icon: "🎉",
    desc: "Cosy indoor spaces for Haldi, Mehndi, Roka, birthdays & pre-wedding events.",
  },
  {
    id: "Meeting Halls",
    label: "Meeting Halls",
    icon: "🤝",
    desc: "Equipped conference, seminar & corporate meeting halls with seating, AV & catering.",
  },
];

export const SPACE_OPTIONS = [
  { id: "Indoor", label: "Indoor (Banquet Hall)", icon: "🏛️" },
  { id: "Outdoor", label: "Outdoor (Lawn / Garden)", icon: "🌿" },
  { id: "Poolside", label: "Poolside", icon: "🏊" },
  { id: "Terrace", label: "Terrace / Rooftop", icon: "🌇" },
  { id: "Courtyard", label: "Courtyard / Open Area", icon: "🏕️" },
];

export const VENUE_FACILITY_GROUPS = [
  {
    group: "CATERING & FOOD",
    items: [
      "In-House Catering Available",
      "Outside Catering Allowed",
      "Pure Vegetarian Menu Available",
      "Live Food Counters Permitted",
    ],
  },
  {
    group: "DECORATION & THEMES",
    items: [
      "In-House Decorators Provided",
      "Outside Decorators Allowed",
      "Stage & Mandap Setup Included",
    ],
  },
  {
    group: "MUSIC & ENTERTAINMENT",
    items: [
      "DJ & Sound System Allowed",
      "Late Night Music Permitted",
      "Live Orchestra / Band Space",
    ],
  },
  {
    group: "COMFORT & AMENITIES",
    items: [
      "Central Air Conditioning (AC)",
      "24/7 Power Backup Generator",
      "Bridal Dressing Room Available",
      "Complimentary Guest Rooms",
      "Valet Parking Available",
      "Dedicated Parking Lot (100+ Cars)",
      "CCTV & Round-the-Clock Security",
    ],
  },
  {
    group: "RITUALS & POLICIES",
    items: [
      "Hawan & Fire Rituals Permitted",
      "Baraat Allowed with Band",
      "Firecrackers Permitted",
      "Overnight Wedding Allowed",
      "Alcohol License Allowed",
    ],
  },
];

export const ESSENTIAL_VENUE_AMENITIES = [
  { id: "Central Air Conditioning (AC)", label: "Central AC", icon: "❄️" },
  { id: "24/7 Power Backup Generator", label: "24/7 Power Backup", icon: "⚡" },
  { id: "In-House Catering Available", label: "In-House Catering", icon: "🍽️" },
  { id: "Outside Catering Allowed", label: "Outside Catering Allowed", icon: "🍲" },
  { id: "Bridal Dressing Room Available", label: "Bridal Dressing Room", icon: "👰" },
  { id: "Valet Parking Available", label: "Valet / Ample Parking", icon: "🚗" },
  { id: "DJ & Sound System Allowed", label: "DJ & Music Allowed", icon: "🎵" },
  { id: "Baraat Allowed with Band", label: "Baraat with Band Allowed", icon: "🥁" },
  { id: "Hawan & Fire Rituals Permitted", label: "Hawan & Rituals Allowed", icon: "🔥" },
  { id: "Complimentary Guest Rooms", label: "Guest Stay Rooms", icon: "🛏️" },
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
  "Ranchi",
  "Jamshedpur",
  "Varanasi",
  "Kolkata",
  "Delhi NCR",
];

export const getDefaultsForCategory = (catId) => {
  switch (catId) {
    case "Marriage Garden / Lawns":
      return {
        title: "",
        guestCapacity: "",
        seatingCapacity: "",
        floatingCapacity: "",
        roomCount: "",
        rentalPrice: "",
        pricePerPlateVeg: "",
        pricePerPlateNonVeg: "",
        vegMenu: [],
        nonVegMenu: [],
        vegMenuDescription: "",
        nonVegMenuDescription: "",
        spaceTypes: ["Outdoor"],
        spaceAreas: {
          Outdoor: { name: "Royal Wedding Lawn", seating: "", floating: "" },
        },
        venueFeatures: [
          "24/7 Power Backup Generator",
          "Hawan & Fire Rituals Permitted",
          "Baraat Allowed with Band",
          "Valet Parking Available",
          "Outside Catering Allowed",
          "In-House Catering Available",
          "Bridal Dressing Room Available",
          "DJ & Sound System Allowed",
        ],
        mainCategories: [],
        subcategories: [],
        customSubcategoriesMap: {},
        about: "",
        description: "",
        images: [],
        videos: [],
      };

    case "Wedding Resorts":
      return {
        title: "",
        guestCapacity: "",
        seatingCapacity: "",
        floatingCapacity: "",
        roomCount: "12",
        rentalPrice: "",
        pricePerPlateVeg: "",
        pricePerPlateNonVeg: "",
        vegMenu: [],
        nonVegMenu: [],
        vegMenuDescription: "",
        nonVegMenuDescription: "",
        spaceTypes: ["Outdoor", "Indoor", "Poolside"],
        spaceAreas: {
          Outdoor: { name: "Resort Central Lawn", seating: "", floating: "" },
          Indoor: { name: "Royal Banquet Ballroom", seating: "", floating: "" },
          Poolside: { name: "Poolside Deck & Lawn", seating: "", floating: "" },
        },
        venueFeatures: [
          "Complimentary Guest Rooms",
          "Central Air Conditioning (AC)",
          "24/7 Power Backup Generator",
          "Valet Parking Available",
          "In-House Catering Available",
          "Outside Catering Allowed",
          "Bridal Dressing Room Available",
          "Baraat Allowed with Band",
          "DJ & Sound System Allowed",
        ],
        mainCategories: [],
        subcategories: [],
        customSubcategoriesMap: {},
        about: "",
        description: "",
        images: [],
        videos: [],
      };

    case "Meeting Halls":
      return {
        title: "",
        guestCapacity: "",
        seatingCapacity: "",
        floatingCapacity: "",
        roomCount: "",
        rentalPrice: "",
        pricePerPlateVeg: "",
        pricePerPlateNonVeg: "",
        vegMenu: [],
        nonVegMenu: [],
        vegMenuDescription: "",
        nonVegMenuDescription: "",
        spaceTypes: ["Indoor"],
        spaceAreas: {
          Indoor: { name: "Conference / Meeting Hall", seating: "", floating: "" },
        },
        venueFeatures: [
          "Central Air Conditioning (AC)",
          "24/7 Power Backup Generator",
          "In-House Catering Available",
          "Outside Catering Allowed",
          "Valet Parking Available",
        ],
        mainCategories: [],
        subcategories: [],
        customSubcategoriesMap: {},
        about: "",
        description: "",
        images: [],
        videos: [],
      };

    case "Small Function / Party Halls":
      return {
        title: "",
        guestCapacity: "",
        seatingCapacity: "",
        floatingCapacity: "",
        roomCount: "",
        rentalPrice: "",
        pricePerPlateVeg: "",
        pricePerPlateNonVeg: "",
        vegMenu: [],
        nonVegMenu: [],
        vegMenuDescription: "",
        nonVegMenuDescription: "",
        spaceTypes: [],
        spaceAreas: {},
        venueFeatures: [
          "Central Air Conditioning (AC)",
          "24/7 Power Backup Generator",
          "DJ & Sound System Allowed",
          "In-House Catering Available",
          "Outside Catering Allowed",
          "Valet Parking Available",
        ],
        mainCategories: [],
        subcategories: [],
        customSubcategoriesMap: {},
        about: "",
        description: "",
        images: [],
        videos: [],
      };

    case "Banquet Halls":
    default:
      return {
        title: "",
        guestCapacity: "",
        seatingCapacity: "",
        floatingCapacity: "",
        roomCount: "",
        rentalPrice: "",
        pricePerPlateVeg: "",
        pricePerPlateNonVeg: "",
        vegMenu: [],
        nonVegMenu: [],
        vegMenuDescription: "",
        nonVegMenuDescription: "",
        spaceTypes: ["Indoor"],
        spaceAreas: {
          Indoor: { name: "Main AC Banquet Hall", seating: "", floating: "" },
        },
        venueFeatures: [
          "Central Air Conditioning (AC)",
          "24/7 Power Backup Generator",
          "Bridal Dressing Room Available",
          "In-House Catering Available",
          "Outside Catering Allowed",
          "Valet Parking Available",
          "DJ & Sound System Allowed",
          "Baraat Allowed with Band",
        ],
        mainCategories: [],
        subcategories: [],
        customSubcategoriesMap: {},
        about: "",
        description: "",
        images: [],
        videos: [],
      };
  }
};

export default function AdminVenueFormModal({
  isOpen,
  onClose,
  onSaved,
  initialData = null,
  isVendor = false,
  initialCategory = null,
}) {
  const { t } = useTranslation("dashboard");
  const isEdit = Boolean(initialData?._id);

  const catLabel = (id) => {
    const map = {
      "Banquet Halls": t("adminComponents.venueForm.cats.banquet"),
      "Marriage Garden / Lawns": t("adminComponents.venueForm.cats.garden"),
      "Wedding Resorts": t("adminComponents.venueForm.cats.resort"),
      "Small Function / Party Halls": t("adminComponents.venueForm.cats.partyHall"),
      "Meeting Halls": t("adminComponents.venueForm.cats.meetingHall"),
    };
    return map[id] || id;
  };
  const catDesc = (id, fallback) => {
    const map = {
      "Banquet Halls": t("adminComponents.venueForm.catDescs.banquet"),
      "Marriage Garden / Lawns": t("adminComponents.venueForm.catDescs.garden"),
      "Wedding Resorts": t("adminComponents.venueForm.catDescs.resort"),
      "Small Function / Party Halls": t("adminComponents.venueForm.catDescs.partyHall"),
      "Meeting Halls": t("adminComponents.venueForm.catDescs.meetingHall"),
    };
    return map[id] || fallback;
  };
  const spaceLabel = (id, fallback) => {
    const map = {
      Indoor: t("adminComponents.venueForm.spaces.indoor"),
      Outdoor: t("adminComponents.venueForm.spaces.outdoor"),
      Poolside: t("adminComponents.venueForm.spaces.poolside"),
      Terrace: t("adminComponents.venueForm.spaces.terrace"),
      Courtyard: t("adminComponents.venueForm.spaces.courtyard"),
    };
    return map[id] || fallback || id;
  };

  // Common shared details across the venue property
  const [commonInfo, setCommonInfo] = useState({
    ownerName: "",
    contactPhone: "",
    contactEmail: "",
    address: "",
    locality: "",
    city: "Daudnagar",
    state: "Bihar",
    pincode: "",
    active: true,
    featured: false,
    sourceUrl: "",
    hotelPaymentConfig: {
      mode: "full",
      advanceType: "percentage",
      advanceValue: 30,
    },
  });

  // Active subcategory tab currently being edited
  const [activeCategoryTab, setActiveCategoryTab] = useState(() => {
    return initialCategory || initialData?.venueType || "Banquet Halls";
  });

  // Track which subcategories have already been saved to the database in this session
  // Format: { "Banquet Halls": "venueId_123", ... }
  const [savedCategoryMap, setSavedCategoryMap] = useState({});

  // Per-category form data
  const [categoryForms, setCategoryForms] = useState(() => {
    const initial = {};
    VENUE_PRIMARY_CATEGORIES.forEach((cat) => {
      initial[cat.id] = getDefaultsForCategory(cat.id);
    });
    return initial;
  });

  const [customFeature, setCustomFeature] = useState("");
  const dispatch = useDispatch();
  const [customSpaceName, setCustomSpaceName] = useState("");
  const [directImageUrl, setDirectImageUrl] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");

  const [vegItemInput, setVegItemInput] = useState("");
  const [nonVegItemInput, setNonVegItemInput] = useState("");
  const [customCatalogueInputs, setCustomCatalogueInputs] = useState({});

  const toggleCatalogueSubcategory = (groupName, subName) => {
    updateActiveCategory((prev) => {
      const currentSubs = Array.isArray(prev.subcategories) ? prev.subcategories : [];
      const currentMains = Array.isArray(prev.mainCategories) ? prev.mainCategories : [];
      const exists = currentSubs.includes(subName);
      const nextSubs = exists
        ? currentSubs.filter((s) => s !== subName)
        : [...currentSubs, subName];

      const grp = CATALOGUE_GROUPS.find((g) => g.name === groupName);
      const customForGrp = prev.customSubcategoriesMap?.[groupName] || [];
      const allInGrp = [...(grp?.subcategories || []), ...customForGrp];
      const hasAnyInGrp = nextSubs.some((s) => allInGrp.includes(s));

      const nextMains = hasAnyInGrp
        ? Array.from(new Set([...currentMains, groupName]))
        : currentMains.filter((m) => m !== groupName);

      return { ...prev, subcategories: nextSubs, mainCategories: nextMains };
    });
  };

  const selectAllCatalogueInGroup = (group) => {
    updateActiveCategory((prev) => {
      const currentSubs = Array.isArray(prev.subcategories) ? prev.subcategories : [];
      const currentMains = Array.isArray(prev.mainCategories) ? prev.mainCategories : [];
      const customForGrp = prev.customSubcategoriesMap?.[group.name] || [];
      const allInGrp = [...group.subcategories, ...customForGrp];
      return {
        ...prev,
        subcategories: Array.from(new Set([...currentSubs, ...allInGrp])),
        mainCategories: Array.from(new Set([...currentMains, group.name])),
      };
    });
  };

  const clearCatalogueInGroup = (group) => {
    updateActiveCategory((prev) => {
      const currentSubs = Array.isArray(prev.subcategories) ? prev.subcategories : [];
      const currentMains = Array.isArray(prev.mainCategories) ? prev.mainCategories : [];
      const customForGrp = prev.customSubcategoriesMap?.[group.name] || [];
      const allInGrp = new Set([...group.subcategories, ...customForGrp]);
      return {
        ...prev,
        subcategories: currentSubs.filter((s) => !allInGrp.has(s)),
        mainCategories: currentMains.filter((m) => m !== group.name),
      };
    });
  };

  const selectAllCatalogueGlobal = () => {
    updateActiveCategory((prev) => {
      const customAll = Object.values(prev.customSubcategoriesMap || {}).flat();
      const allSubs = [...CATALOGUE_GROUPS.flatMap((g) => g.subcategories), ...customAll];
      return {
        ...prev,
        mainCategories: CATALOGUE_GROUPS.map((g) => g.name),
        subcategories: Array.from(new Set(allSubs)),
      };
    });
  };

  const clearAllCatalogueGlobal = () => {
    updateActiveCategory((prev) => ({
      ...prev,
      mainCategories: [],
      subcategories: [],
    }));
  };

  const addCustomCatalogueItem = (groupName) => {
    const val = (customCatalogueInputs[groupName] || "").trim();
    if (!val) return;
    updateActiveCategory((prev) => {
      const currentMap = prev.customSubcategoriesMap || {};
      const existingCustom = currentMap[groupName] || [];
      const currentSubs = Array.isArray(prev.subcategories) ? prev.subcategories : [];
      const currentMains = Array.isArray(prev.mainCategories) ? prev.mainCategories : [];
      return {
        ...prev,
        customSubcategoriesMap: {
          ...currentMap,
          [groupName]: existingCustom.includes(val) ? existingCustom : [...existingCustom, val],
        },
        subcategories: currentSubs.includes(val) ? currentSubs : [...currentSubs, val],
        mainCategories: currentMains.includes(groupName) ? currentMains : [...currentMains, groupName],
      };
    });
    setCustomCatalogueInputs((prev) => ({ ...prev, [groupName]: "" }));
  };

  const handleAddVegItem = () => {
    const raw = vegItemInput.trim();
    if (!raw) return;
    const items = raw.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
    if (!items.length) return;
    updateActiveCategory((prev) => ({
      ...prev,
      vegMenu: [...(Array.isArray(prev.vegMenu) ? prev.vegMenu : []), ...items],
    }));
    setVegItemInput("");
  };

  const handleRemoveVegItem = (idx) => {
    updateActiveCategory((prev) => ({
      ...prev,
      vegMenu: (Array.isArray(prev.vegMenu) ? prev.vegMenu : []).filter((_, i) => i !== idx),
    }));
  };

  const handleAddNonVegItem = () => {
    const raw = nonVegItemInput.trim();
    if (!raw) return;
    const items = raw.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
    if (!items.length) return;
    updateActiveCategory((prev) => ({
      ...prev,
      nonVegMenu: [...(Array.isArray(prev.nonVegMenu) ? prev.nonVegMenu : []), ...items],
    }));
    setNonVegItemInput("");
  };

  const handleRemoveNonVegItem = (idx) => {
    updateActiveCategory((prev) => ({
      ...prev,
      nonVegMenu: (Array.isArray(prev.nonVegMenu) ? prev.nonVegMenu : []).filter((_, i) => i !== idx),
    }));
  };

  const [savingCategory, setSavingCategory] = useState(false);
  const [fullSubmitting, setFullSubmitting] = useState(false);
  const isBusy = savingCategory || fullSubmitting;
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    setSuccessMsg("");

    if (initialData) {
      const vType = initialData.venueType || initialCategory || "Banquet Halls";
      setActiveCategoryTab(vType);
      setSavedCategoryMap({ [vType]: initialData._id });

      setCommonInfo({
        ownerName: initialData.vendor?.vendorProfile?.ownerName || initialData.vendor?.name || initialData.ownerName || "",
        contactPhone: initialData.contactPhone || initialData.vendor?.phone || "",
        contactEmail: initialData.contactEmail || initialData.vendor?.email || "",
        address: initialData.vendor?.vendorProfile?.address || initialData.address || "",
        locality: initialData.locality || "",
        city: initialData.city || initialData.vendor?.vendorProfile?.city || "Daudnagar",
        state: initialData.state || initialData.vendor?.vendorProfile?.state || "Bihar",
        pincode: initialData.vendor?.vendorProfile?.pincode || initialData.pincode || "",
        active: initialData.active !== undefined ? initialData.active : true,
        featured: Boolean(initialData.featured),
        sourceUrl: initialData.sourceUrl || "",
        hotelPaymentConfig: {
          mode: initialData.hotelPaymentConfig?.mode === "advance" ? "advance" : "full",
          advanceType: initialData.hotelPaymentConfig?.advanceType === "fixed" ? "fixed" : "percentage",
          advanceValue:
            initialData.hotelPaymentConfig?.advanceValue !== undefined
              ? initialData.hotelPaymentConfig.advanceValue
              : initialData.hotelPaymentConfig?.advanceType === "fixed"
              ? 5000
              : 30,
        },
      });

      setCategoryForms((prev) => ({
        ...prev,
        [vType]: {
          title: initialData.title || "",
          guestCapacity: initialData.guestCapacity || initialData.capacity || "",
          seatingCapacity: initialData.seatingCapacity || "",
          floatingCapacity: initialData.floatingCapacity || "",
          roomCount: initialData.roomCount || "",
          rentalPrice: initialData.rentalPrice || initialData.price || "",
          pricePerPlateVeg: initialData.pricePerPlateVeg || "",
          pricePerPlateNonVeg: initialData.pricePerPlateNonVeg || "",
          vegMenu: Array.isArray(initialData.vegMenu) ? initialData.vegMenu : [],
          nonVegMenu: Array.isArray(initialData.nonVegMenu) ? initialData.nonVegMenu : [],
          vegMenuDescription: initialData.vegMenuDescription || "",
          nonVegMenuDescription: initialData.nonVegMenuDescription || "",
          spaceTypes: Array.isArray(initialData.spaceTypes) && initialData.spaceTypes.length > 0
            ? initialData.spaceTypes
            : [vType === "Marriage Garden / Lawns" ? "Outdoor" : "Indoor"],
          spaceAreas: (initialData.spaceAreas && typeof initialData.spaceAreas === "object")
            ? initialData.spaceAreas
            : {},
          venueFeatures: Array.isArray(initialData.venueFeatures) && initialData.venueFeatures.length > 0
            ? initialData.venueFeatures
            : [
                "In-House Catering Available",
                "Central Air Conditioning (AC)",
                "24/7 Power Backup Generator",
                "Bridal Dressing Room Available",
              ],
          mainCategories: Array.isArray(initialData.mainCategories) ? initialData.mainCategories : [],
          subcategories: Array.isArray(initialData.subcategories) ? initialData.subcategories : [],
          customSubcategoriesMap:
            initialData.customSubcategoriesMap && typeof initialData.customSubcategoriesMap === "object"
              ? initialData.customSubcategoriesMap
              : {},
          about: initialData.about || "",
          description: initialData.description || "",
          images: Array.isArray(initialData.images) ? initialData.images : [],
          videos: Array.isArray(initialData.videos) ? initialData.videos : [],
        },
      }));
    } else {
      const targetCat = initialCategory || "Banquet Halls";
      setActiveCategoryTab(targetCat);
      setSavedCategoryMap({});

      const initialForms = {};
      VENUE_PRIMARY_CATEGORIES.forEach((cat) => {
        initialForms[cat.id] = getDefaultsForCategory(cat.id);
      });
      setCategoryForms(initialForms);

      setCommonInfo({
        ownerName: "",
        contactPhone: "",
        contactEmail: "",
        address: "",
        locality: "",
        city: "Daudnagar",
        state: "Bihar",
        pincode: "",
        active: true,
        featured: false,
        sourceUrl: "",
        hotelPaymentConfig: {
          mode: "full",
          advanceType: "percentage",
          advanceValue: 30,
        },
      });
    }
  }, [isOpen, initialData, initialCategory]);

  if (!isOpen) return null;

  // Active form data for the currently selected subcategory tab
  const activeForm = categoryForms[activeCategoryTab] || getDefaultsForCategory(activeCategoryTab);
  const savedCategoryIds = Object.keys(savedCategoryMap);
  const isCurrentSaved = Boolean(savedCategoryMap[activeCategoryTab]);

  // Find next available subcategory that has not been saved yet
  const nextAvailableCategory = VENUE_PRIMARY_CATEGORIES.find(
    (c) => c.id !== activeCategoryTab && !savedCategoryMap[c.id]
  )?.id;

  // Helper to update active subcategory data
  const updateActiveCategory = (updater) => {
    setCategoryForms((prev) => {
      const current = prev[activeCategoryTab] || getDefaultsForCategory(activeCategoryTab);
      const updated = typeof updater === "function" ? updater(current) : { ...current, ...updater };
      return {
        ...prev,
        [activeCategoryTab]: updated,
      };
    });
  };

  const handleCommonChange = (e) => {
    const { name, value, type, checked } = e.target;
    setCommonInfo((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleActiveFieldChange = (e) => {
    const { name, value, type, checked } = e.target;
    updateActiveCategory((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSelectCategoryTab = (catId) => {
    setActiveCategoryTab(catId);
    setError("");
  };

  const handleSpaceToggle = (spaceId) => {
    updateActiveCategory((prev) => {
      const exists = prev.spaceTypes.includes(spaceId);
      const next = exists
        ? prev.spaceTypes.filter((s) => s !== spaceId)
        : [...prev.spaceTypes, spaceId];
      const newAreas = { ...prev.spaceAreas };
      if (exists) {
        delete newAreas[spaceId];
      } else if (!newAreas[spaceId]) {
        const defaultName =
          spaceId === "Indoor"
            ? "Main AC Banquet Hall"
            : spaceId === "Outdoor"
            ? "Royal Wedding Lawn"
            : spaceId === "Poolside"
            ? "Poolside Deck"
            : spaceId === "Terrace"
            ? "Rooftop Terrace"
            : `${spaceId} Area`;
        newAreas[spaceId] = { name: defaultName, seating: "", floating: "" };
      }
      return {
        ...prev,
        spaceTypes: next.length > 0 ? next : ["Indoor"],
        spaceAreas: newAreas,
      };
    });
  };

  const handleSpaceAreaChange = (spaceId, field, value) => {
    updateActiveCategory((prev) => ({
      ...prev,
      spaceAreas: {
        ...prev.spaceAreas,
        [spaceId]: {
          ...(prev.spaceAreas[spaceId] || {}),
          [field]: value,
        },
      },
    }));
  };

  const addCustomSpace = () => {
    const trimmed = customSpaceName.trim();
    if (!trimmed) return;
    updateActiveCategory((prev) => {
      if (prev.spaceTypes.includes(trimmed)) return prev;
      return {
        ...prev,
        spaceTypes: [...prev.spaceTypes, trimmed],
        spaceAreas: {
          ...prev.spaceAreas,
          [trimmed]: { name: trimmed, seating: "", floating: "" },
        },
      };
    });
    setCustomSpaceName("");
  };

  const removeSpace = (spId) => {
    updateActiveCategory((prev) => {
      const next = prev.spaceTypes.filter((s) => s !== spId);
      const newAreas = { ...prev.spaceAreas };
      delete newAreas[spId];
      return {
        ...prev,
        spaceTypes: next.length > 0 ? next : ["Indoor"],
        spaceAreas: newAreas,
      };
    });
  };

  const handleFeatureToggle = (feature) => {
    updateActiveCategory((prev) => {
      const exists = prev.venueFeatures.includes(feature);
      return {
        ...prev,
        venueFeatures: exists
          ? prev.venueFeatures.filter((f) => f !== feature)
          : [...prev.venueFeatures, feature],
      };
    });
  };

  const addCustomFeature = () => {
    const trimmed = customFeature.trim();
    if (!trimmed) return;
    updateActiveCategory((prev) => {
      if (prev.venueFeatures.includes(trimmed)) return prev;
      return {
        ...prev,
        venueFeatures: [...prev.venueFeatures, trimmed],
      };
    });
    setCustomFeature("");
  };

  const removeFeature = (feat) => {
    updateActiveCategory((prev) => ({
      ...prev,
      venueFeatures: prev.venueFeatures.filter((f) => f !== feat),
    }));
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const invalid = files.find((f) => !f.type.startsWith("image/"));
    if (invalid) {
      setError(t("adminComponents.homeSetupForm.errInvalidImageFiles"));
      return;
    }

    const oversize = files.find((f) => f.size > 10 * 1024 * 1024);
    if (oversize) {
      setError(t("adminComponents.venueForm.errImageSize10mb"));
      return;
    }

    setUploadingImage(true);
    setUploadProgress(t("adminComponents.shared.uploadingIndex", { current: 1, total: files.length }));
    setError("");

    try {
      const uploadedUrls = [];
      for (let i = 0; i < files.length; i++) {
        setUploadProgress(t("adminComponents.shared.uploadingIndex", { current: i + 1, total: files.length }));
        const file = files[i];
        const url = await uploadFile(file, "flipsaura/venues");
        if (url) uploadedUrls.push(url);
      }

      updateActiveCategory((prev) => ({
        ...prev,
        images: [...prev.images, ...uploadedUrls],
      }));
    } catch (err) {
      console.error("Multiple image upload error:", err);
      setError(err.response?.data?.error || err.message || t("adminComponents.venueForm.errUploadMultiple"));
    } finally {
      setUploadingImage(false);
      setUploadProgress("");
      e.target.value = "";
    }
  };

  const addDirectImage = () => {
    const raw = directImageUrl.trim();
    if (!raw) return;

    const splitUrls = raw
      .split(/[\s,\n]+/)
      .map((u) => u.trim())
      .filter((u) => u.startsWith("http://") || u.startsWith("https://") || u.startsWith("/"));

    if (splitUrls.length === 0) {
      setError(t("adminComponents.venueForm.errInvalidUrls"));
      return;
    }

    updateActiveCategory((prev) => {
      const nextImages = [...prev.images];
      splitUrls.forEach((u) => {
        if (!nextImages.includes(u)) nextImages.push(u);
      });
      return { ...prev, images: nextImages };
    });
    setDirectImageUrl("");
  };

  const removeImage = (idx) => {
    updateActiveCategory((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== idx),
    }));
  };

  const handleCopyPhotosAndFeaturesToAll = () => {
    const curImages = activeForm.images;
    const curFeatures = activeForm.venueFeatures;
    setCategoryForms((prev) => {
      const next = { ...prev };
      VENUE_PRIMARY_CATEGORIES.forEach((cat) => {
        if (cat.id !== activeCategoryTab) {
          next[cat.id] = {
            ...next[cat.id],
            images: curImages.length > 0 ? [...curImages] : next[cat.id].images,
            venueFeatures: curFeatures.length > 0 ? [...curFeatures] : next[cat.id].venueFeatures,
          };
        }
      });
      return next;
    });
    setSuccessMsg(`✓ ${t("adminComponents.venueForm.copiedToAllSuccess", { category: catLabel(activeCategoryTab) })}`);
    setTimeout(() => setSuccessMsg(""), 3500);
  };

  // Save a specific category data to database
  const saveCategoryData = async (catId) => {
    if (!commonInfo.city?.trim()) {
      throw new Error(t("adminComponents.shared.errCityRequired"));
    }
    const catData = categoryForms[catId];
    if (!catData?.title?.trim()) {
      throw new Error(t("adminComponents.venueForm.errVenueTitleRequired", { category: catLabel(catId) }));
    }

    const isSmallPartyHall = catId === "Small Function / Party Halls";
    const cleanedSpaceAreas = isSmallPartyHall ? {} : catData.spaceAreas || {};
    const mergedSpaceTypes = isSmallPartyHall
      ? []
      : Array.from(
          new Set([
            ...(Array.isArray(catData.spaceTypes) ? catData.spaceTypes : []),
            ...Object.keys(cleanedSpaceAreas),
          ])
        ).filter(Boolean);
    const derivedCaps = getVenueCapacityStats({
      guestCapacity: catData.guestCapacity,
      seatingCapacity: catData.seatingCapacity,
      floatingCapacity: catData.floatingCapacity,
      roomCount: catData.roomCount,
      spaceTypes: mergedSpaceTypes,
      spaceAreas: cleanedSpaceAreas,
    });

    const pendingVeg =
      catId === activeCategoryTab && vegItemInput.trim()
        ? vegItemInput.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean)
        : [];
    const pendingNonVeg =
      catId === activeCategoryTab && nonVegItemInput.trim()
        ? nonVegItemInput.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean)
        : [];
    const finalVegMenu = Array.from(
      new Set([...(Array.isArray(catData.vegMenu) ? catData.vegMenu : []), ...pendingVeg])
    );
    const finalNonVegMenu = Array.from(
      new Set([...(Array.isArray(catData.nonVegMenu) ? catData.nonVegMenu : []), ...pendingNonVeg])
    );

    const endpoint = isVendor ? `/api/vendor/venues` : `/api/admin/venues`;
    const payload = {
      title: catData.title.trim(),
      venueType: catId,
      venueTypes: [catId],
      ownerName: commonInfo.ownerName.trim(),
      contactPhone: commonInfo.contactPhone.trim(),
      contactEmail: commonInfo.contactEmail.trim(),
      address: commonInfo.address.trim(),
      locality: commonInfo.locality.trim(),
      city: commonInfo.city.trim(),
      state: commonInfo.state.trim() || "Bihar",
      pincode: commonInfo.pincode.trim(),
      guestCapacity: derivedCaps.guestCapacity,
      seatingCapacity: derivedCaps.seating,
      floatingCapacity: derivedCaps.floating,
      roomCount: Number(catData.roomCount) || 0,
      rentalPrice: Number(catData.rentalPrice) || 0,
      pricePerPlateVeg: Number(catData.pricePerPlateVeg) || 0,
      pricePerPlateNonVeg: Number(catData.pricePerPlateNonVeg) || 0,
      vegMenu: finalVegMenu,
      nonVegMenu: finalNonVegMenu,
      vegMenuDescription: catData.vegMenuDescription || "",
      nonVegMenuDescription: catData.nonVegMenuDescription || "",
      spaceTypes: mergedSpaceTypes,
      spaceAreas: cleanedSpaceAreas,
      venueFeatures: catData.venueFeatures,
      mainCategories: Array.isArray(catData.mainCategories) ? catData.mainCategories : [],
      subcategories: Array.isArray(catData.subcategories) ? catData.subcategories : [],
      customSubcategoriesMap:
        catData.customSubcategoriesMap && typeof catData.customSubcategoriesMap === "object"
          ? catData.customSubcategoriesMap
          : {},
      about: catData.about.trim(),
      description: catData.description.trim() || catData.about.trim(),
      images: catData.images.length > 0 ? catData.images : ["/images/categories/venues.jpg"],
      videos: Array.isArray(catData.videos) ? catData.videos : [],
      rating: initialData?.rating || 0,
      reviewsCount: initialData?.reviewsCount || 0,
      active: Boolean(commonInfo.active),
      featured: Boolean(commonInfo.featured),
      sourceUrl: commonInfo.sourceUrl.trim(),
      hotelPaymentConfig: {
        mode: commonInfo.hotelPaymentConfig?.mode === "advance" ? "advance" : "full",
        advanceType: commonInfo.hotelPaymentConfig?.advanceType === "fixed" ? "fixed" : "percentage",
        advanceValue: Number(commonInfo.hotelPaymentConfig?.advanceValue || 0),
      },
    };

    const existingSavedId = isEdit ? initialData._id : savedCategoryMap[catId];
    let res;
    if (existingSavedId) {
      res = await api.put(`${endpoint}/${existingSavedId}`, payload);
    } else {
      res = await api.post(endpoint, payload);
    }

    if (!res.data?.ok) {
      throw new Error(res.data?.error || t("adminComponents.venueForm.errSaveCategory", { category: catLabel(catId) }));
    }

    const savedVenue = res.data.data?.venue;
    const newVenueId = savedVenue?._id || existingSavedId;

    setSavedCategoryMap((prev) => ({
      ...prev,
      [catId]: newVenueId,
    }));

    dispatch(invalidateVenues());
    dispatch(invalidateHome());
    if (newVenueId) {
      dispatch(invalidateItem(newVenueId));
    }

    if (onSaved) onSaved(savedVenue);
    return savedVenue;
  };

  // Action 1: Save ONLY the currently active subcategory (modal remains open, user can switch to other tabs)
  const handleSaveCurrentOnly = async () => {
    setError("");
    setSuccessMsg("");
    setSavingCategory(true);

    try {
      await saveCategoryData(activeCategoryTab);
      setSuccessMsg(`✓ ${t("adminComponents.venueForm.savedCategoryHint", { category: catLabel(activeCategoryTab) })}`);
      setTimeout(() => setSuccessMsg(""), 6000);
    } catch (err) {
      console.error("Save category error:", err);
      setError(err.response?.data?.error || err.message || t("adminComponents.venueForm.errSaveCategory", { category: catLabel(activeCategoryTab) }));
    } finally {
      setSavingCategory(false);
    }
  };

  // Action 2: Final Full Submit (closes modal)
  const handleFullSubmit = async () => {
    setError("");
    setSuccessMsg("");
    setFullSubmitting(true);

    try {
      let savedCount = Object.keys(savedCategoryMap).length;
      if (activeForm.title?.trim()) {
        await saveCategoryData(activeCategoryTab);
        if (!savedCategoryMap[activeCategoryTab]) {
          savedCount += 1;
        }
      }

      if (savedCount === 0) {
        throw new Error(t("adminComponents.venueForm.errAtLeastOneCategory"));
      }

      setSuccessMsg(`🎉 ${t("adminComponents.venueForm.fullSubmitSuccess", { count: savedCount })}`);
      setTimeout(() => {
        onClose();
      }, 800);
    } catch (err) {
      console.error("Full submit error:", err);
      setError(err.response?.data?.error || err.message || t("adminComponents.venueForm.errSubmitAll"));
    } finally {
      setFullSubmitting(false);
    }
  };

  const handleFinish = () => {
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-ink/60 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-7xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-brand-100 flex flex-col max-h-[88vh] sm:max-h-[95vh] overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-2.5 sm:py-4.5 bg-gradient-to-r from-brand-600 to-brand-700 text-white shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-lg sm:text-2xl shrink-0">
                {activeCategoryTab === "Marriage Garden / Lawns"
                  ? "🌿"
                  : activeCategoryTab === "Wedding Resorts"
                  ? "🏰"
                  : activeCategoryTab === "Small Function / Party Halls"
                  ? "🎉"
                  : "🏛️"}
              </span>
              <h2
                className="font-serif text-base sm:text-2xl font-bold tracking-tight !text-white truncate"
                style={{ color: "#ffffff" }}
              >
                {isEdit
                  ? t("adminComponents.venueForm.editCategoryTitle", { category: catLabel(activeCategoryTab) })
                  : t("adminComponents.venueForm.addCategoryTitle", { category: catLabel(activeCategoryTab) })}
              </h2>
            </div>
            <p className="hidden sm:block text-xs text-brand-100 mt-0.5 line-clamp-1">
              {t("adminComponents.venueForm.headerGuide")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-sm sm:text-lg transition-colors cursor-pointer shrink-0 ml-2"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form
          id="venue-form-scrollable-body"
          onSubmit={(e) => {
            e.preventDefault();
            handleSaveCurrentOnly();
          }}
          className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-7 space-y-4 sm:space-y-6"
        >
          {error && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm font-semibold flex items-center gap-2">
              <span>⚠️</span>
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-bold flex items-center gap-2 shadow-2xs">
              <span className="text-base">✓</span>
              <span>{successMsg}</span>
            </div>
          )}

          {/* STEP 1: Venue Subcategories Selector & Progress */}
          <div className="bg-brand-50/50 p-3 sm:p-5 rounded-2xl border border-brand-100/80">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
              <label className="text-[11px] sm:text-xs font-bold text-ink uppercase tracking-wider flex items-center gap-1.5">
                <span className="sm:hidden">{t("adminComponents.venueForm.step1Short")}</span>
                <span className="hidden sm:inline">{t("adminComponents.venueForm.step1Full")}</span>
                <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center gap-2 flex-wrap">
                {savedCategoryIds.length > 0 && (
                  <span className="text-[10px] sm:text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2 sm:px-2.5 py-0.5 rounded-full border border-emerald-300 shadow-2xs">
                    ✓ {t("adminComponents.venueForm.savedCountBadge", { count: savedCategoryIds.length })}
                  </span>
                )}
                <span className="hidden sm:inline-block text-[11px] font-semibold text-brand-700 bg-brand-100/80 px-2.5 py-0.5 rounded-full border border-brand-200">
                  {t("adminComponents.venueForm.currentlyEditing", { category: catLabel(activeCategoryTab) })}
                </span>
              </div>
            </div>
            <p className="hidden sm:block text-xs text-muted mb-3">
              {t("adminComponents.venueForm.step1Guide")}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-3">
              {VENUE_PRIMARY_CATEGORIES.map((cat) => {
                const isCurrentActive = activeCategoryTab === cat.id;
                const isSaved = Boolean(savedCategoryMap[cat.id]);

                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectCategoryTab(cat.id)}
                    className={`p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl border text-left transition-all duration-200 flex flex-col justify-between cursor-pointer ${
                      isCurrentActive
                        ? "bg-brand-600 text-white border-brand-600 shadow-md shadow-brand-600/20 sm:scale-[1.01]"
                        : isSaved
                        ? "bg-emerald-50/80 text-emerald-950 border-emerald-400 hover:border-emerald-500 hover:bg-emerald-100/70"
                        : "bg-white text-ink border-brand-200 hover:border-brand-400 hover:bg-brand-50/50"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-1.5 sm:gap-2 mb-1 sm:mb-1.5">
                        <div className="text-xl sm:text-2xl">{cat.icon}</div>
                        <div
                          className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold uppercase transition ${
                            isCurrentActive && isSaved
                              ? "bg-white/30 text-white"
                              : isCurrentActive
                              ? "bg-white/25 text-white"
                              : isSaved
                              ? "bg-emerald-200 text-emerald-900 border border-emerald-300"
                              : "bg-brand-100/70 text-brand-700"
                          }`}
                        >
                          {isCurrentActive && isSaved
                            ? `✓ ${t("adminComponents.venueForm.statusSaved")}`
                            : isSaved
                            ? `✓ ${t("adminComponents.venueForm.statusSaved")}`
                            : isCurrentActive
                            ? t("adminComponents.venueForm.statusEditing")
                            : `+ ${t("adminComponents.venueForm.statusSelect")}`}
                        </div>
                      </div>
                      <div className={`font-bold text-xs sm:text-sm leading-snug ${isCurrentActive ? "text-white" : "text-ink"}`}>
                        {catLabel(cat.id)}
                      </div>
                      <p className={`hidden sm:block text-[11px] mt-1 leading-snug ${isCurrentActive ? "text-brand-100" : "text-muted"}`}>
                        {catDesc(cat.id, cat.desc)}
                      </p>
                    </div>

                    <div className="hidden sm:block mt-2.5 text-[10px] font-bold">
                      {isSaved ? (
                        <span className={isCurrentActive ? "text-white" : "text-emerald-700 flex items-center gap-1"}>
                          <span>✓</span> {t("adminComponents.venueForm.savedAndReady")}
                        </span>
                      ) : isCurrentActive ? (
                        <span className="text-white">{t("adminComponents.venueForm.editingBelow")}</span>
                      ) : (
                        <span className="text-brand-600">{t("adminComponents.venueForm.clickToFill")}</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* STEP 2: Basic Property Location & Contact Information (Shared across property) */}
          <div className="space-y-3 sm:space-y-4">
            <h3 className="font-serif font-bold text-sm sm:text-base text-ink border-b border-brand-100 pb-1.5 sm:pb-2 flex items-center gap-2">
              <span>📍</span> {t("adminComponents.venueForm.step2Title")}
            </h3>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              <div className="col-span-2 md:col-span-1">
                <label className="block text-[11px] sm:text-xs font-semibold text-ink mb-1">
                  {t("adminComponents.shared.cityDistrict")} <span className="text-red-500">*</span>
                </label>
                <div className="flex gap-2">
                  <select
                    className="w-1/2 px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl border border-brand-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs"
                    value={COMMON_CITIES.includes(commonInfo.city) ? commonInfo.city : "Other"}
                    onChange={(e) => {
                      if (e.target.value !== "Other") {
                        setCommonInfo((prev) => ({ ...prev, city: e.target.value }));
                      }
                    }}
                  >
                    {COMMON_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value="Other">{t("adminComponents.venueForm.otherCityOption")}</option>
                  </select>
                  <input
                    type="text"
                    name="city"
                    value={commonInfo.city}
                    onChange={handleCommonChange}
                    placeholder={t("adminComponents.venueForm.enterCityPlaceholder")}
                    required
                    className="w-1/2 px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl border border-brand-200 focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] sm:text-xs font-semibold text-ink mb-1 truncate">
                  {t("adminComponents.mehandiForm.localityLabel")}
                </label>
                <input
                  type="text"
                  name="locality"
                  value={commonInfo.locality}
                  onChange={handleCommonChange}
                  placeholder="Near Bus Stand, Main Road"
                  className="w-full px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl border border-brand-200 focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] sm:text-xs font-semibold text-ink mb-1 truncate">
                  {t("adminComponents.venueForm.contactPhoneLabel")}
                </label>
                <input
                  type="tel"
                  name="contactPhone"
                  value={commonInfo.contactPhone}
                  onChange={handleCommonChange}
                  placeholder="+91 98765 43210"
                  className="w-full px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl border border-brand-200 focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs sm:text-sm"
                />
              </div>

              <div className="col-span-2 md:col-span-1">
                <label className="block text-[11px] sm:text-xs font-semibold text-ink mb-1">
                  {t("adminComponents.venueForm.fullAddressLabel")}
                </label>
                <input
                  type="text"
                  name="address"
                  value={commonInfo.address}
                  onChange={handleCommonChange}
                  placeholder="e.g. Station Road, Daudnagar, Aurangabad, Bihar"
                  className="w-full px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl border border-brand-200 focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs sm:text-sm"
                />
              </div>

              <div className="col-span-2">
                <label className="block text-[11px] sm:text-xs font-semibold text-ink mb-1">
                  {t("adminComponents.venueForm.ownerEmailLabel")}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    name="ownerName"
                    value={commonInfo.ownerName}
                    onChange={handleCommonChange}
                    placeholder={t("adminComponents.venueForm.ownerPlaceholder")}
                    className="w-full px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl border border-brand-200 focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs"
                  />
                  <input
                    type="email"
                    name="contactEmail"
                    value={commonInfo.contactEmail}
                    onChange={handleCommonChange}
                    placeholder={t("adminComponents.venueForm.emailPlaceholder")}
                    className="w-full px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl border border-brand-200 focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* STEP 3: Subcategory-Specific Details (Dedicated for Active Tab) */}
          <div className="bg-brand-50/20 p-4 sm:p-5 rounded-2xl border border-brand-200 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-brand-200 pb-2.5 gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xl">
                  {activeCategoryTab === "Marriage Garden / Lawns"
                    ? "🌿"
                    : activeCategoryTab === "Wedding Resorts"
                    ? "🏰"
                    : activeCategoryTab === "Small Function / Party Halls"
                    ? "🎉"
                    : "🏛️"}
                </span>
                <h3 className="font-serif font-bold text-base text-ink">
                  {t("adminComponents.venueForm.specificDetailsFor", { category: catLabel(activeCategoryTab) })}
                </h3>
                {isCurrentSaved && (
                  <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-300">
                    ✓ {t("adminComponents.venueForm.statusSaved")}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleCopyPhotosAndFeaturesToAll}
                className="text-[11px] font-semibold text-brand-700 hover:text-brand-900 bg-brand-100/60 hover:bg-brand-100 px-3 py-1 rounded-lg border border-brand-200 transition cursor-pointer self-start sm:self-auto"
              >
                📋 {t("adminComponents.venueForm.copyPhotosFeaturesBtn")}
              </button>
            </div>

            {/* Venue / Subcategory Name */}
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                {t("adminComponents.venueForm.venueNameLabel")} <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="title"
                value={activeForm.title}
                onChange={handleActiveFieldChange}
                placeholder={
                  activeCategoryTab === "Marriage Garden / Lawns"
                    ? "e.g. Shagun Vatika & Marriage Garden"
                    : activeCategoryTab === "Wedding Resorts"
                    ? "e.g. Heritage Luxury Wedding Resort & Spa"
                    : activeCategoryTab === "Small Function / Party Halls"
                    ? "e.g. Utsav Party Hall & Celebrations"
                    : "e.g. Royal Grand Palace Banquet Hall"
                }
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs sm:text-sm bg-white"
              />
            </div>

            <CoverImageField
              images={activeForm.images}
              onChange={(nextImages) =>
                updateActiveCategory((prev) => ({ ...prev, images: nextImages }))
              }
              uploadFolder="flipsaura/venues"
              label={t("adminComponents.venueForm.coverPhotoLabel", { category: catLabel(activeCategoryTab) })}
              subtitle={t("adminComponents.venueForm.coverPhotoSubtitle", { category: catLabel(activeCategoryTab) })}
            />

            {/* Capacities & Rooms */}
            <div className="space-y-3 sm:space-y-4 bg-white p-3 sm:p-5 rounded-2xl border border-brand-100">
              <h4 className="font-serif font-bold text-xs sm:text-sm text-ink border-b border-brand-100 pb-1.5 sm:pb-2 flex items-center gap-2">
                <span>👥</span> {t("adminComponents.venueForm.capacityHeading", { category: catLabel(activeCategoryTab) })}
              </h4>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                <div>
                  <label className="block text-[11px] sm:text-xs font-semibold text-ink mb-1 truncate">
                    {t("adminComponents.venueDetails.guestCapacity")}
                  </label>
                  <input
                    type="number"
                    min="0"
                    name="guestCapacity"
                    value={activeForm.guestCapacity}
                    onChange={handleActiveFieldChange}
                    placeholder="e.g. 500"
                    className="w-full px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border border-brand-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs sm:text-sm"
                  />
                  <span className="hidden sm:block text-[10px] text-muted">{t("adminComponents.venueForm.maxGuestsHint")}</span>
                </div>

                <div>
                  <label className="block text-[11px] sm:text-xs font-semibold text-ink mb-1 truncate">
                    {t("adminComponents.venueForm.seatingCapacityLabel")}
                  </label>
                  <input
                    type="number"
                    min="0"
                    name="seatingCapacity"
                    value={activeForm.seatingCapacity}
                    onChange={handleActiveFieldChange}
                    placeholder="e.g. 300"
                    className="w-full px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border border-brand-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs sm:text-sm"
                  />
                  <span className="hidden sm:block text-[10px] text-muted">{t("adminComponents.venueForm.seatingHint")}</span>
                </div>

                <div>
                  <label className="block text-[11px] sm:text-xs font-semibold text-ink mb-1 truncate">
                    {t("adminComponents.venueForm.floatingCapacityLabel")}
                  </label>
                  <input
                    type="number"
                    min="0"
                    name="floatingCapacity"
                    value={activeForm.floatingCapacity}
                    onChange={handleActiveFieldChange}
                    placeholder="e.g. 700"
                    className="w-full px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border border-brand-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs sm:text-sm"
                  />
                  <span className="hidden sm:block text-[10px] text-muted">{t("adminComponents.venueForm.floatingHint")}</span>
                </div>

                <div>
                  <label className="block text-[11px] sm:text-xs font-semibold text-ink mb-1 truncate">
                    {activeCategoryTab === "Wedding Resorts" ? (
                      <span className="text-brand-700 font-bold">{t("adminComponents.venueDetails.stayRooms")} *</span>
                    ) : (
                      <span>{t("adminComponents.venueDetails.stayRooms")}</span>
                    )}
                  </label>
                  <input
                    type="number"
                    min="0"
                    name="roomCount"
                    value={activeForm.roomCount}
                    onChange={handleActiveFieldChange}
                    placeholder={activeCategoryTab === "Wedding Resorts" ? "e.g. 15" : "e.g. 2"}
                    className="w-full px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-xl border border-brand-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs sm:text-sm"
                  />
                  <span className="hidden sm:block text-[10px] text-muted">
                    {activeCategoryTab === "Wedding Resorts"
                      ? t("adminComponents.venueForm.resortRoomsHint")
                      : t("adminComponents.venueForm.bridalRoomsHint")}
                  </span>
                </div>
              </div>

              {/* Space Types & Areas (hidden for Small Function / Party Halls) */}
              {activeCategoryTab !== "Small Function / Party Halls" && (
              <div className="pt-2 space-y-3">
                <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-2">
                  {t("adminComponents.venueForm.spaceTypesIn", { category: catLabel(activeCategoryTab) })}
                </label>
                <div className="flex flex-wrap gap-2.5">
                  {SPACE_OPTIONS.map((sp) => {
                    const active = activeForm.spaceTypes.includes(sp.id);
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => handleSpaceToggle(sp.id)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-all cursor-pointer ${
                          active
                            ? "bg-brand-600 text-white border-brand-600 shadow-xs"
                            : "bg-white text-ink border-brand-200 hover:border-brand-400"
                        }`}
                      >
                        <span>{sp.icon}</span>
                        <span>{spaceLabel(sp.id, sp.label)}</span>
                        {active && <span>✓</span>}
                      </button>
                    );
                  })}
                </div>

                {/* Per-space area detail inputs */}
                {activeForm.spaceTypes.length > 0 && (
                  <div className="space-y-3 pt-1">
                    <p className="text-[11px] text-muted font-medium">
                      📐 {t("adminComponents.venueForm.spaceAreaIntro")}
                    </p>
                    {activeForm.spaceTypes.map((spId) => {
                      const spOpt = SPACE_OPTIONS.find((s) => s.id === spId);
                      const area = activeForm.spaceAreas[spId] || {};
                      return (
                        <div
                          key={spId}
                          className="bg-brand-50/30 border border-brand-200 rounded-2xl p-3.5 flex flex-col sm:flex-row gap-3 items-start sm:items-center shadow-2xs"
                        >
                          <div className="flex items-center justify-between sm:justify-start gap-2 shrink-0 w-full sm:w-44">
                            <div className="flex items-center gap-2">
                              <span className="text-lg">{spOpt?.icon || "🏛️"}</span>
                              <span className="text-xs font-bold text-ink truncate">{spaceLabel(spId, spOpt?.label)}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeSpace(spId)}
                              className="sm:hidden text-gray-400 hover:text-rose-600 p-1 text-xs"
                              title={t("adminComponents.venueForm.removeSpaceTitle")}
                            >
                              ✕
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1 w-full">
                            <div>
                              <label className="text-[10px] text-muted font-semibold block mb-1">{t("adminComponents.venueForm.areaHallNameLabel")}</label>
                              <input
                                type="text"
                                placeholder={
                                  spId === "Indoor"
                                    ? "e.g. Grand AC Banquet Hall"
                                    : spId === "Outdoor"
                                    ? "e.g. Royal Wedding Lawn"
                                    : spId === "Poolside"
                                    ? "e.g. Poolside Lawn & Deck"
                                    : t("adminComponents.venueForm.spaceHallPlaceholder")
                                }
                                value={area.name || ""}
                                onChange={(e) => handleSpaceAreaChange(spId, "name", e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-brand-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-muted font-semibold block mb-1">{t("adminComponents.venueForm.seatingCapacityLabel")}</label>
                              <input
                                type="number"
                                min="0"
                                placeholder="e.g. 200"
                                value={area.seating || ""}
                                onChange={(e) => handleSpaceAreaChange(spId, "seating", e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-brand-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-muted font-semibold block mb-1">{t("adminComponents.venueForm.floatingCapacityLabel")}</label>
                              <input
                                type="number"
                                min="0"
                                placeholder="e.g. 300"
                                value={area.floating || ""}
                                onChange={(e) => handleSpaceAreaChange(spId, "floating", e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-brand-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white"
                              />
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeSpace(spId)}
                            className="hidden sm:flex text-gray-300 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 transition cursor-pointer text-xs font-bold shrink-0"
                            title={t("adminComponents.venueForm.removeSpaceTitle")}
                          >
                            ✕
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Add Custom Space */}
                <div className="bg-white p-3 rounded-2xl border border-dashed border-brand-300 flex flex-col sm:flex-row gap-2 items-center">
                  <span className="text-xs font-bold text-ink shrink-0">
                    + {t("adminComponents.venueForm.addCustomSpaceLabel")}
                  </span>
                  <input
                    type="text"
                    value={customSpaceName}
                    onChange={(e) => setCustomSpaceName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomSpace();
                      }
                    }}
                    placeholder={t("adminComponents.venueForm.customSpacePlaceholder")}
                    className="flex-1 w-full px-3 py-1.5 rounded-xl border border-brand-200 text-xs bg-brand-50/20 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                  <button
                    type="button"
                    onClick={addCustomSpace}
                    className="w-full sm:w-auto px-4 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition cursor-pointer shrink-0 shadow-xs"
                  >
                    + {t("adminComponents.venueForm.addSpaceBtn")}
                  </button>
                </div>
              </div>
              )}
            </div>

            {/* STEP 4: Pricing for active category */}
            <div className="space-y-4 bg-white p-4 sm:p-5 rounded-2xl border border-brand-100">
              <h4 className="font-serif font-bold text-sm text-ink border-b border-brand-100 pb-2 flex items-center gap-2">
                <span>💰</span> {t("adminComponents.venueForm.pricingHeading", { category: catLabel(activeCategoryTab) })}
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
                <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200">
                  <label className="block text-xs font-bold text-amber-950 mb-1">
                    {activeCategoryTab === "Marriage Garden / Lawns"
                      ? t("adminComponents.venueForm.rentalLabels.garden")
                      : activeCategoryTab === "Wedding Resorts"
                      ? t("adminComponents.venueForm.rentalLabels.resort")
                      : activeCategoryTab === "Small Function / Party Halls"
                      ? t("adminComponents.venueForm.rentalLabels.partyHall")
                      : activeCategoryTab === "Meeting Halls"
                      ? t("adminComponents.venueForm.rentalLabels.meetingHall")
                      : t("adminComponents.venueForm.rentalLabels.banquet")}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-amber-700">₹</span>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      name="rentalPrice"
                      value={activeForm.rentalPrice}
                      onChange={handleActiveFieldChange}
                      placeholder="e.g. 75000"
                      className="w-full pl-7 pr-3 py-2 rounded-xl border border-amber-300 bg-white text-ink font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                  <span className="text-[10px] text-amber-800 mt-1 block">
                    {activeCategoryTab === "Marriage Garden / Lawns"
                      ? t("adminComponents.venueForm.rentalHints.garden")
                      : activeCategoryTab === "Wedding Resorts"
                      ? t("adminComponents.venueForm.rentalHints.resort")
                      : activeCategoryTab === "Small Function / Party Halls"
                      ? t("adminComponents.venueForm.rentalHints.partyHall")
                      : activeCategoryTab === "Meeting Halls"
                      ? t("adminComponents.venueForm.rentalHints.meetingHall")
                      : t("adminComponents.venueForm.rentalHints.banquet")}
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200">
                  <label className="block text-xs font-bold text-emerald-950 mb-1">
                    {t("adminComponents.venueForm.vegPricePlateLabel")}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-emerald-700">₹</span>
                    <input
                      type="number"
                      min="0"
                      step="20"
                      name="pricePerPlateVeg"
                      value={activeForm.pricePerPlateVeg}
                      onChange={handleActiveFieldChange}
                      placeholder="e.g. 600"
                      className="w-full pl-7 pr-3 py-2 rounded-xl border border-emerald-300 bg-white text-ink font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <span className="text-[10px] text-emerald-800 mt-1 block">{t("adminComponents.venueForm.vegBudgetHint")}</span>
                </div>

                <div className="p-3.5 rounded-2xl bg-rose-50/60 border border-rose-200">
                  <label className="block text-xs font-bold text-rose-950 mb-1">
                    {t("adminComponents.venueForm.nonVegPricePlateLabel")}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-rose-700">₹</span>
                    <input
                      type="number"
                      min="0"
                      step="20"
                      name="pricePerPlateNonVeg"
                      value={activeForm.pricePerPlateNonVeg}
                      onChange={handleActiveFieldChange}
                      placeholder="e.g. 850"
                      className="w-full pl-7 pr-3 py-2 rounded-xl border border-rose-300 bg-white text-ink font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                  </div>
                  <span className="text-[10px] text-rose-800 mt-1 block">{t("adminComponents.venueForm.nonVegBudgetHint")}</span>
                </div>
              </div>

              {/* FOOD & CATERING MENU BUILDER (VEG & NON-VEG) */}
              <div className="pt-4 border-t border-brand-100 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div>
                    <h5 className="text-xs sm:text-sm font-bold text-ink flex items-center gap-1.5 font-serif">
                      <span>🍽️</span> {t("adminComponents.venueDetails.menuInclusionsHeading")}
                    </h5>
                    <p className="text-[11px] text-muted">
                      {t("adminComponents.venueForm.menuInclusionsDesc", { vegPrice: activeForm.pricePerPlateVeg || "600", nonVegPrice: activeForm.pricePerPlateNonVeg || "850" })}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* VEG MENU BUILDER */}
                  <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200/90 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block"></span>
                        <span className="text-xs font-bold text-emerald-950">
                          {t("adminComponents.venueDetails.vegMenuHeading")} {activeForm.pricePerPlateVeg ? t("adminComponents.venueForm.itemsForPlatePrice", { price: activeForm.pricePerPlateVeg }) : ""}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {Array.isArray(activeForm.vegMenu) && activeForm.vegMenu.length > 0 && (
                          <button
                            type="button"
                            onClick={() => updateActiveCategory((prev) => ({ ...prev, vegMenu: [] }))}
                            className="text-[10px] text-rose-600 hover:underline cursor-pointer"
                          >
                            {t("adminComponents.shared.clearAll")}
                          </button>
                        )}
                        <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                          {t("adminComponents.venueDetails.itemsCount", { count: (activeForm.vegMenu || []).length })}
                        </span>
                      </div>
                    </div>

                    {/* Add Item Input */}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={vegItemInput}
                        onChange={(e) => setVegItemInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddVegItem();
                          }
                        }}
                        placeholder={t("adminComponents.venueForm.addVegDishPlaceholder")}
                        className="flex-1 px-3 py-2 rounded-xl border border-emerald-300 bg-white text-xs text-ink placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={handleAddVegItem}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition shrink-0 cursor-pointer shadow-xs"
                      >
                        + {t("vendorComponents.shared.add")}
                      </button>
                    </div>

                    {/* Veg Items Badges */}
                    {Array.isArray(activeForm.vegMenu) && activeForm.vegMenu.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-2 bg-white/80 rounded-xl border border-emerald-100 scrollbar-thin">
                        {activeForm.vegMenu.map((item, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-medium"
                          >
                            <span>🥦 {item}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveVegItem(idx)}
                              className="text-emerald-600 hover:text-rose-600 font-bold cursor-pointer text-xs ml-0.5"
                              title={t("adminComponents.venueForm.removeItemTitle")}
                            >
                              ✕
                            </button>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-emerald-700/80 italic bg-white/60 px-3 py-2 rounded-xl border border-dashed border-emerald-200">
                        {t("adminComponents.venueForm.noVegItemsAdded")}
                      </p>
                    )}

                    {/* Veg Notes / Summary */}
                    <div>
                      <label className="text-[10px] font-bold text-emerald-900 block mb-1">
                        {t("adminComponents.venueForm.vegSummaryLabel")}
                      </label>
                      <input
                        type="text"
                        name="vegMenuDescription"
                        value={activeForm.vegMenuDescription || ""}
                        onChange={handleActiveFieldChange}
                        placeholder={t("adminComponents.venueForm.vegSummaryPlaceholder")}
                        className="w-full px-3 py-1.5 rounded-xl border border-emerald-200 bg-white text-xs text-ink placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>

                  {/* NON-VEG MENU BUILDER */}
                  <div className="p-4 rounded-2xl bg-rose-50/50 border border-rose-200/90 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-600 inline-block"></span>
                        <span className="text-xs font-bold text-rose-950">
                          {t("adminComponents.venueDetails.nonVegMenuHeading")} {activeForm.pricePerPlateNonVeg ? t("adminComponents.venueForm.itemsForPlatePrice", { price: activeForm.pricePerPlateNonVeg }) : ""}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {Array.isArray(activeForm.nonVegMenu) && activeForm.nonVegMenu.length > 0 && (
                          <button
                            type="button"
                            onClick={() => updateActiveCategory((prev) => ({ ...prev, nonVegMenu: [] }))}
                            className="text-[10px] text-rose-600 hover:underline cursor-pointer"
                          >
                            {t("adminComponents.shared.clearAll")}
                          </button>
                        )}
                        <span className="text-[10px] font-semibold text-rose-800 bg-rose-100 px-2 py-0.5 rounded-full">
                          {t("adminComponents.venueDetails.itemsCount", { count: (activeForm.nonVegMenu || []).length })}
                        </span>
                      </div>
                    </div>

                    {/* Add Item Input */}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={nonVegItemInput}
                        onChange={(e) => setNonVegItemInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddNonVegItem();
                          }
                        }}
                        placeholder={t("adminComponents.venueForm.addNonVegDishPlaceholder")}
                        className="flex-1 px-3 py-2 rounded-xl border border-rose-300 bg-white text-xs text-ink placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                      <button
                        type="button"
                        onClick={handleAddNonVegItem}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition shrink-0 cursor-pointer shadow-xs"
                      >
                        + {t("vendorComponents.shared.add")}
                      </button>
                    </div>

                    {/* Non-Veg Items Badges */}
                    {Array.isArray(activeForm.nonVegMenu) && activeForm.nonVegMenu.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-2 bg-white/80 rounded-xl border border-rose-100 scrollbar-thin">
                        {activeForm.nonVegMenu.map((item, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-900 border border-rose-200 text-xs font-medium"
                          >
                            <span>🍗 {item}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveNonVegItem(idx)}
                              className="text-rose-600 hover:text-rose-800 font-bold cursor-pointer text-xs ml-0.5"
                              title={t("adminComponents.venueForm.removeItemTitle")}
                            >
                              ✕
                            </button>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-rose-700/80 italic bg-white/60 px-3 py-2 rounded-xl border border-dashed border-rose-200">
                        {t("adminComponents.venueForm.noNonVegItemsAdded")}
                      </p>
                    )}

                    {/* Non-Veg Notes / Summary */}
                    <div>
                      <label className="text-[10px] font-bold text-rose-900 block mb-1">
                        {t("adminComponents.venueForm.nonVegSummaryLabel")}
                      </label>
                      <input
                        type="text"
                        name="nonVegMenuDescription"
                        value={activeForm.nonVegMenuDescription || ""}
                        onChange={handleActiveFieldChange}
                        placeholder={t("adminComponents.venueForm.nonVegSummaryPlaceholder")}
                        className="w-full px-3 py-1.5 rounded-xl border border-rose-200 bg-white text-xs text-ink placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* STEP 5: Venue Features, Catering & Facilities */}
            <div className="space-y-5 bg-white p-4 sm:p-6 rounded-2xl border border-brand-100 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-brand-100 gap-2">
                <h4 className="font-serif font-bold text-sm sm:text-base text-ink flex items-center gap-2">
                  <span>✨</span> {t("adminComponents.venueForm.step5Title")}
                </h4>
                <span className="text-xs font-semibold text-brand-700 bg-brand-50 px-3 py-1 rounded-full border border-brand-200 self-start sm:self-auto">
                  {t("adminComponents.shared.selectedCount", { count: activeForm.venueFeatures.length })}
                </span>
              </div>

              <div className="space-y-5">
                {VENUE_FACILITY_GROUPS.map((sec) => (
                  <div key={sec.group} className="space-y-2.5">
                    <h5 className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                      {sec.group}
                    </h5>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {sec.items.map((item) => {
                        const isChecked = activeForm.venueFeatures.includes(item);
                        return (
                          <div
                            key={item}
                            onClick={() => handleFeatureToggle(item)}
                            className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs font-medium transition cursor-pointer select-none ${
                              isChecked
                                ? "bg-rose-50/20 border-rose-400 text-ink font-semibold shadow-2xs"
                                : "bg-white border-gray-200 text-gray-700 hover:border-gray-300 hover:bg-gray-50/40"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {}} // Click handled on parent container
                              className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 accent-blue-600 cursor-pointer shrink-0"
                            />
                            <span className="truncate">{item}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Custom Feature */}
              <div className="bg-brand-50/40 p-3.5 rounded-2xl border border-brand-100/80 space-y-2 pt-3">
                <label className="text-xs font-bold text-brand-900 flex items-center justify-between">
                  <span>+ {t("adminComponents.venueForm.addCustomFacilityLabel")}</span>
                  <span className="text-[10px] text-muted font-normal">{t("adminComponents.venueForm.pressEnterOrAdd")}</span>
                </label>
                <div className="flex gap-2 items-center">
                  <input
                    type="text"
                    value={customFeature}
                    onChange={(e) => setCustomFeature(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomFeature();
                      }
                    }}
                    placeholder={t("adminComponents.venueForm.customFacilityPlaceholder")}
                    className="flex-1 px-3.5 py-2 rounded-xl border border-brand-200 bg-white text-ink text-xs focus:outline-none focus:ring-2 focus:ring-brand-500 shadow-2xs"
                  />
                  <button
                    type="button"
                    onClick={addCustomFeature}
                    className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs transition cursor-pointer shadow-xs shrink-0"
                  >
                    + {t("adminComponents.shared.addCustom")}
                  </button>
                </div>

                {/* Show custom-added features if any */}
                {activeForm.venueFeatures.filter(
                  (f) => !VENUE_FACILITY_GROUPS.some((g) => g.items.includes(f))
                ).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1.5">
                    {activeForm.venueFeatures
                      .filter((f) => !VENUE_FACILITY_GROUPS.some((g) => g.items.includes(f)))
                      .map((custom) => (
                        <span
                          key={custom}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-100 text-brand-900 border border-brand-300 text-xs font-medium"
                        >
                          <span>✓ {custom}</span>
                          <button
                            type="button"
                            onClick={() => removeFeature(custom)}
                            className="text-brand-500 hover:text-rose-600 font-bold ml-1 cursor-pointer"
                          >
                            ✕
                          </button>
                        </span>
                      ))}
                  </div>
                )}
              </div>
            </div>

            {/* STEP 5B: Included Event Services & Equipment Setups (Tent, Stage, DJ, Lighting, Power, Facilities) */}
            <div className="space-y-4 bg-white p-4 sm:p-6 rounded-2xl border border-brand-100 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-brand-100 pb-3">
                <div>
                  <h4 className="font-serif font-bold text-sm sm:text-base text-ink flex items-center gap-2">
                    <span>🎪</span> Included Event Services & Equipment Setups
                  </h4>
                  <p className="text-[11px] sm:text-xs text-muted mt-0.5">
                    Select Tent, Furniture, Stage, DJ, Lighting, Power & Facilities available at this venue (shown on customer venue page).
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
                    ✓ {(activeForm.subcategories || []).length} Selected
                  </span>
                  <button
                    type="button"
                    onClick={selectAllCatalogueGlobal}
                    className="px-2.5 py-1 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={clearAllCatalogueGlobal}
                    className="px-2.5 py-1 rounded-lg border border-brand-200 bg-white hover:bg-gray-50 text-ink text-[11px] font-semibold cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
              </div>

              <div className="space-y-3.5">
                {CATALOGUE_GROUPS.map((group, gIdx) => {
                  const customForGroup = activeForm.customSubcategoriesMap?.[group.name] || [];
                  const allInGroup = [...group.subcategories, ...customForGroup];
                  const selectedInGroup = (activeForm.subcategories || []).filter((s) =>
                    allInGroup.includes(s)
                  );
                  const isAllGroupSelected =
                    allInGroup.length > 0 && selectedInGroup.length === allInGroup.length;

                  return (
                    <div
                      key={group.key}
                      className="p-3.5 sm:p-4 rounded-2xl border border-brand-100 bg-brand-50/20 space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-brand-100/70">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{group.icon}</span>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs sm:text-sm font-bold text-ink">
                                {String.fromCharCode(65 + gIdx)}. {group.name}
                              </span>
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-brand-200 text-brand-800">
                                {selectedInGroup.length} / {allInGroup.length}
                              </span>
                            </div>
                            <p className="text-[11px] text-muted">{group.description}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                          {!isAllGroupSelected && (
                            <button
                              type="button"
                              onClick={() => selectAllCatalogueInGroup(group)}
                              className="text-[11px] font-semibold text-brand-700 hover:underline cursor-pointer"
                            >
                              + Select All
                            </button>
                          )}
                          {selectedInGroup.length > 0 && (
                            <button
                              type="button"
                              onClick={() => clearCatalogueInGroup(group)}
                              className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {allInGroup.map((subName) => {
                          const selected = (activeForm.subcategories || []).includes(subName);
                          return (
                            <button
                              key={subName}
                              type="button"
                              onClick={() => toggleCatalogueSubcategory(group.name, subName)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer flex items-center gap-1 ${
                                selected
                                  ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs font-semibold"
                                  : "bg-white text-ink/80 border-brand-200 hover:border-brand-400"
                              }`}
                            >
                              <span>{selected ? "✓" : "+"}</span>
                              <span>{subName}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={customCatalogueInputs[group.name] || ""}
                          onChange={(e) =>
                            setCustomCatalogueInputs((prev) => ({
                              ...prev,
                              [group.name]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addCustomCatalogueItem(group.name);
                            }
                          }}
                          placeholder={`Add custom option under ${group.name}...`}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-brand-200 bg-white text-xs text-ink focus:outline-none focus:ring-2 focus:ring-brand-400"
                        />
                        <button
                          type="button"
                          onClick={() => addCustomCatalogueItem(group.name)}
                          className="px-3 py-1.5 rounded-lg bg-brand-100 hover:bg-brand-200 text-brand-800 text-xs font-semibold cursor-pointer shrink-0"
                        >
                          + Add
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* STEP 6: About & Description for active category */}
            <div className="space-y-4 bg-white p-4 sm:p-5 rounded-2xl border border-brand-100">
              <h4 className="font-serif font-bold text-sm text-ink border-b border-brand-100 pb-2 flex items-center gap-2">
                <span>📝</span> {t("adminComponents.venueForm.step6Title", { category: catLabel(activeCategoryTab) })}
              </h4>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  {t("adminComponents.venueForm.aboutCategoryLabel", { category: catLabel(activeCategoryTab) })}
                </label>
                <textarea
                  rows={2}
                  name="about"
                  value={activeForm.about}
                  onChange={handleActiveFieldChange}
                  placeholder={
                    activeCategoryTab === "Marriage Garden / Lawns"
                      ? t("adminComponents.venueForm.aboutPlaceholders.garden")
                      : activeCategoryTab === "Wedding Resorts"
                      ? t("adminComponents.venueForm.aboutPlaceholders.resort")
                      : activeCategoryTab === "Small Function / Party Halls"
                      ? t("adminComponents.venueForm.aboutPlaceholders.partyHall")
                      : activeCategoryTab === "Meeting Halls"
                      ? t("adminComponents.venueForm.aboutPlaceholders.meetingHall")
                      : t("adminComponents.venueForm.aboutPlaceholders.banquet")
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-brand-200 focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  {t("adminComponents.venueForm.detailedPoliciesLabel")}
                </label>
                <textarea
                  rows={3}
                  name="description"
                  value={activeForm.description}
                  onChange={handleActiveFieldChange}
                  placeholder={
                    activeCategoryTab === "Marriage Garden / Lawns"
                      ? t("adminComponents.venueForm.descPlaceholders.garden")
                      : activeCategoryTab === "Wedding Resorts"
                      ? t("adminComponents.venueForm.descPlaceholders.resort")
                      : activeCategoryTab === "Small Function / Party Halls"
                      ? t("adminComponents.venueForm.descPlaceholders.partyHall")
                      : activeCategoryTab === "Meeting Halls"
                      ? t("adminComponents.venueForm.descPlaceholders.meetingHall")
                      : t("adminComponents.venueForm.descPlaceholders.banquet")
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-brand-200 focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs sm:text-sm"
                />
              </div>
            </div>

            {/* STEP 7: Photos & Gallery for active category */}
            <div className="space-y-4 bg-white p-4 sm:p-5 rounded-2xl border border-brand-100">
              <h4 className="font-serif font-bold text-sm text-ink border-b border-brand-100 pb-2 flex items-center gap-2">
                <span>📸</span> {t("adminComponents.venueForm.step7Title", { category: catLabel(activeCategoryTab) })}
              </h4>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  {t("adminComponents.venueForm.uploadPhotosLabel")}
                </label>
                <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border-2 border-dashed border-brand-200 hover:border-brand-400 bg-brand-50/50 hover:bg-brand-50 text-brand-700 text-xs sm:text-sm font-bold cursor-pointer transition-colors">
                  <span>{uploadingImage ? `⏳ ${uploadProgress || t("vendorComponents.coverImageField.uploading")}` : `📷 ${t("adminComponents.venueForm.uploadPhotosFor", { category: catLabel(activeCategoryTab) })}`}</span>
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

              {/* Direct Image URL input */}
              <div className="flex gap-2">
                <input
                  type="url"
                  value={directImageUrl}
                  onChange={(e) => setDirectImageUrl(e.target.value)}
                  placeholder={t("adminComponents.shared.pasteDirectImageUrl")}
                  className="flex-1 px-3.5 py-2 rounded-xl border border-brand-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                <button
                  type="button"
                  onClick={addDirectImage}
                  className="px-4 py-2 rounded-xl bg-brand-100 hover:bg-brand-200 text-brand-800 font-bold text-xs cursor-pointer"
                >
                  + {t("adminComponents.shared.addUrl")}
                </button>
              </div>

              {/* Images Preview Grid */}
              {activeForm.images.length > 0 && (
                <CoverPhotoGrid
                  images={activeForm.images}
                  onChange={(nextImages) =>
                    updateActiveCategory((prev) => ({ ...prev, images: nextImages }))
                  }
                  aspectClass="aspect-video"
                  gridClass="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 pt-2"
                  altPrefix={catLabel(activeCategoryTab) || t("adminComponents.venueForm.defaultAltPrefix")}
                  tipText={t("adminComponents.venueForm.coverTipText", { category: catLabel(activeCategoryTab) })}
                />
              )}
            </div>

            {/* STEP 8: Videos & Virtual Tour for active category */}
            <div className="space-y-4 bg-white p-4 sm:p-5 rounded-2xl border border-brand-100">
              <h4 className="font-serif font-bold text-sm text-ink border-b border-brand-100 pb-2 flex items-center gap-2">
                <span>🎥</span> {t("adminComponents.venueForm.videosVirtualTour", { category: catLabel(activeCategoryTab) })}
              </h4>
              <VideoLinksField
                videos={activeForm.videos || []}
                onChange={(nextVideos) =>
                  updateActiveCategory((prev) => ({ ...prev, videos: nextVideos }))
                }
                uploadFolder="flipsaura/venue-videos"
                accent="brand"
                heading={t("adminComponents.venueForm.v2.videoHeading", { count: (activeForm.videos || []).length })}
                subtitle={t("adminComponents.venueForm.v2.videoSubtitle")}
                titlePlaceholder={t("adminComponents.venueForm.videoTitlePlaceholder", { category: catLabel(activeCategoryTab) })}
                defaultVideoTitle={t("adminComponents.venueForm.fallbackVideoTitle")}
                emptyText={t("adminComponents.venueForm.v2.videoEmptyText", { category: catLabel(activeCategoryTab) })}
              />
            </div>
          </div>

          {/* Booking Payment Configuration (Venues) */}
          <div className="space-y-3 pt-2 border-t border-brand-100">
            <div>
              <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-brand-100 text-brand-700 text-xs flex items-center justify-center">₹</span>
                Venue Booking Payment Configuration
              </h3>
              <p className="text-xs text-muted mt-0.5">
                Allow couples to either pay 100% upfront or pay an advance now and settle the remaining balance at the venue.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() =>
                  setCommonInfo((prev) => ({
                    ...prev,
                    hotelPaymentConfig: { ...prev.hotelPaymentConfig, mode: "full" },
                  }))
                }
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  commonInfo.hotelPaymentConfig?.mode !== "advance"
                    ? "border-brand-600 bg-brand-50/70 ring-1 ring-brand-500"
                    : "border-brand-100 bg-white hover:border-brand-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-ink">Full Payment (100% Upfront)</span>
                  <span
                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                      commonInfo.hotelPaymentConfig?.mode !== "advance"
                        ? "border-brand-600 bg-brand-600"
                        : "border-gray-300"
                    }`}
                  >
                    {commonInfo.hotelPaymentConfig?.mode !== "advance" && (
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    )}
                  </span>
                </div>
                <p className="text-[11px] text-muted mt-1">
                  Customer pays the full venue amount online while booking.
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  setCommonInfo((prev) => ({
                    ...prev,
                    hotelPaymentConfig: {
                      mode: "advance",
                      advanceType: prev.hotelPaymentConfig?.advanceType || "percentage",
                      advanceValue:
                        Number(prev.hotelPaymentConfig?.advanceValue || 0) > 0
                          ? prev.hotelPaymentConfig.advanceValue
                          : 30,
                    },
                  }))
                }
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  commonInfo.hotelPaymentConfig?.mode === "advance"
                    ? "border-brand-600 bg-brand-50/70 ring-1 ring-brand-500"
                    : "border-brand-100 bg-white hover:border-brand-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-ink">Advance + Remaining Payment</span>
                  <span
                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                      commonInfo.hotelPaymentConfig?.mode === "advance"
                        ? "border-brand-600 bg-brand-600"
                        : "border-gray-300"
                    }`}
                  >
                    {commonInfo.hotelPaymentConfig?.mode === "advance" && (
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    )}
                  </span>
                </div>
                <p className="text-[11px] text-muted mt-1">
                  Customer pays configured advance online; remaining is collected via Online, Cash, or UPI.
                </p>
              </button>
            </div>

            {commonInfo.hotelPaymentConfig?.mode === "advance" && (
              <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">Advance Type</label>
                    <select
                      value={commonInfo.hotelPaymentConfig?.advanceType || "percentage"}
                      onChange={(e) => {
                        const nextType = e.target.value === "fixed" ? "fixed" : "percentage";
                        setCommonInfo((prev) => ({
                          ...prev,
                          hotelPaymentConfig: {
                            ...prev.hotelPaymentConfig,
                            advanceType: nextType,
                            advanceValue: nextType === "fixed" ? 5000 : 30,
                          },
                        }));
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-brand-200 bg-white text-ink text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                    >
                      <option value="percentage">Percentage of Total (%)</option>
                      <option value="fixed">Fixed Booking Amount (₹)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">
                      {commonInfo.hotelPaymentConfig?.advanceType === "fixed"
                        ? "Fixed Advance Amount (₹)"
                        : "Advance Percentage (%)"}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={commonInfo.hotelPaymentConfig?.advanceType === "fixed" ? undefined : 99}
                      value={commonInfo.hotelPaymentConfig?.advanceValue ?? ""}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setCommonInfo((prev) => ({
                          ...prev,
                          hotelPaymentConfig: {
                            ...prev.hotelPaymentConfig,
                            advanceValue: Number.isFinite(val) ? val : 0,
                          },
                        }));
                      }}
                      placeholder={commonInfo.hotelPaymentConfig?.advanceType === "fixed" ? "e.g. 5000" : "e.g. 30"}
                      className="w-full px-3 py-2 rounded-xl border border-brand-200 bg-white text-ink text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                    />
                  </div>
                </div>

                {(() => {
                  const rawRef = Number(activeForm.rentalPrice || 0) > 0
                    ? Number(activeForm.rentalPrice)
                    : Number(activeForm.pricePerPlateVeg || 0) > 0
                    ? Number(activeForm.pricePerPlateVeg)
                    : 25000;
                  const advType = commonInfo.hotelPaymentConfig?.advanceType;
                  const advVal = Number(commonInfo.hotelPaymentConfig?.advanceValue || 0);
                  const advPreview =
                    advType === "fixed"
                      ? Math.min(rawRef, Math.max(0, Math.round(advVal)))
                      : Math.min(rawRef, Math.max(0, Math.round((rawRef * advVal) / 100)));
                  const remPreview = Math.max(0, rawRef - advPreview);
                  return (
                    <div className="text-[11px] bg-white border border-amber-200/80 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-ink">
                      <span className="font-medium text-muted">
                        Example on ₹{rawRef.toLocaleString("en-IN")} booking:
                      </span>
                      <div className="flex flex-wrap items-center gap-3 font-semibold">
                        <span className="text-emerald-700">
                          Advance Online: ₹{advPreview.toLocaleString("en-IN")}
                        </span>
                        <span className="text-amber-700">
                          Remaining Balance: ₹{remPreview.toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>

          {/* Visibility and Featured toggles */}
          <div className="flex items-center gap-6 pt-2 border-t border-brand-100">
            <label className="flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
              <input
                type="checkbox"
                name="active"
                checked={commonInfo.active}
                onChange={handleCommonChange}
                className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500"
              />
              <span>{t("adminComponents.venueForm.activePublicLabel")}</span>
            </label>

            <label className="flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
              <input
                type="checkbox"
                name="featured"
                checked={commonInfo.featured}
                onChange={handleCommonChange}
                className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500"
              />
              <span>{t("adminComponents.venueForm.featuredBadgeLabel")}</span>
            </label>
          </div>
        </form>

        {/* Footer Buttons */}
        <div className="px-3.5 py-2.5 sm:px-6 sm:py-4 bg-surface border-t border-brand-100 flex flex-col sm:flex-row items-center justify-between gap-2 sm:gap-3 shrink-0">
          <div className="grid grid-cols-2 sm:flex items-center gap-2 sm:gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleFinish}
              className="px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl border border-brand-200 text-ink hover:bg-brand-50 text-xs font-bold transition-colors cursor-pointer w-full sm:w-auto"
            >
              {savedCategoryIds.length > 0 ? t("adminComponents.venueForm.doneCloseBtn") : t("admin.common.cancel")}
            </button>

            <button
              type="button"
              onClick={handleSaveCurrentOnly}
              disabled={isBusy || uploadingImage}
              className={`sm:hidden px-3 py-2 rounded-xl font-bold text-xs shadow-sm transition-all cursor-pointer flex items-center justify-center gap-1 w-full truncate ${
                isCurrentSaved
                  ? "bg-emerald-600 text-white"
                  : "bg-brand-600 text-white"
              }`}
            >
              <span>💾</span>
              <span className="truncate">{savingCategory ? t("admin.eventForm.saving") : isCurrentSaved ? `${t("adminComponents.venueForm.updateShort")} ✓` : t("adminComponents.venueForm.saveCategoryShort")}</span>
            </button>

            {savedCategoryIds.length > 0 && (
              <span className="col-span-2 sm:col-span-1 text-[11px] sm:text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1 sm:py-1.5 rounded-xl border border-emerald-300 flex items-center justify-center gap-1 shadow-2xs">
                <span>✓</span>
                <span>{t("adminComponents.venueForm.categoriesSavedCount", { count: savedCategoryIds.length })}</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto justify-end">
            {/* ONLY SAVE THIS ACTIVE SUBCATEGORY (Desktop/Tablet) */}
            <button
              type="button"
              onClick={handleSaveCurrentOnly}
              disabled={isBusy || uploadingImage}
              className={`hidden sm:flex px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer items-center justify-center gap-1.5 w-auto ${
                isCurrentSaved
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20"
                  : "bg-brand-600 hover:bg-brand-700 text-white shadow-brand-600/20"
              }`}
            >
              {savingCategory ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  <span>{t("adminComponents.venueForm.savingCategory", { category: catLabel(activeCategoryTab) })}</span>
                </>
              ) : (
                <>
                  <span>💾</span>
                  <span>
                    {isCurrentSaved
                      ? `✓ ${t("adminComponents.venueForm.updateCategory", { category: catLabel(activeCategoryTab) })}`
                      : t("adminComponents.venueForm.saveCategoryOnly", { category: catLabel(activeCategoryTab) })}
                  </span>
                </>
              )}
            </button>

            {/* FULL SUBMIT & CLOSE */}
            <button
              type="button"
              onClick={handleFullSubmit}
              disabled={isBusy || uploadingImage}
              className="px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 w-full sm:w-auto"
            >
              {fullSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  <span>{t("adminComponents.venueForm.submittingAll")}</span>
                </>
              ) : (
                <>
                  <span>🚀</span>
                  <span>
                    {t("adminComponents.venueForm.fullSubmitClose")}
                    {savedCategoryIds.length > 0 ? ` (${t("adminComponents.venueForm.savedCountBadge", { count: savedCategoryIds.length })})` : ""} ✓
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
