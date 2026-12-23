"use client";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchVendorData,
  hasFreshVendorKeys,
  invalidateVendorServices,
  invalidateVendorBookings,
  selectVendorSlice,
} from "@/store/vendorSlice";
import { useAuth } from "@/context/AuthContext";
import ItemForm from "@/components/vendor/ItemForm";
import AdminVenueFormModal from "@/components/admin/AdminVenueFormModal";
import AdminHotelFormModal from "@/components/admin/AdminHotelFormModal";
import HotelLocationModal from "@/components/vendor/HotelLocationModal";
import RoomFormModal from "@/components/vendor/RoomFormModal";
import AdminPhotographyFormModal from "@/components/admin/AdminPhotographyFormModal";
import AdminMehandiFormModal from "@/components/admin/AdminMehandiFormModal";
import AdminHomeSetupFormModal from "@/components/admin/AdminHomeSetupFormModal";
import AdminPlanningDecorFormModal from "@/components/admin/AdminPlanningDecorFormModal";
import AdminCateringFormModal from "@/components/admin/AdminCateringFormModal";
import AdminMakeupFormModal from "@/components/admin/AdminMakeupFormModal";
import AdminPanditFormModal from "@/components/admin/AdminPanditFormModal";
import AdminMusicSingerFormModal from "@/components/admin/AdminMusicSingerFormModal";
import MusicAvailabilityCalendar from "@/components/MusicAvailabilityCalendar";
import MrpDiscountModal from "@/components/vendor/MrpDiscountModal";
import { getDiscountSummary, getEffectiveItemTariff } from "@/lib/pricingUtils";
import { HOME_SETUP_CATEGORIES } from "@/components/vendor/HomeSetupOnboarding";
import Link from "@/compat/Link";
import api from "@/api/axios";
import { cldUrl } from "@/lib/cloudinary";
import { useTranslation } from "react-i18next";

function slugifyHomeSetupCategory(cat) {
  return String(cat || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const SERVICE_CATEGORY_CARDS = [
  {
    type: "home-setup",
    title: "Home Setup – Pandal, Tent, DJ & Ghar Setup",
    icon: "🎪",
    badge: "Full Ghar Setup",
    badgeColor: "bg-amber-100 text-amber-800 border-amber-200",
    description: "Complete home wedding setups: Tents, Pandals, Seating, Stage Mandap, DJ, Lighting, Power & Amenities.",
    highlights: ["Tent & Pandal", "Furniture & Seating", "Stage & Decoration", "DJ & Sound", "Lighting & Special Effects", "Power Backup"],
    bgGradient: "from-amber-500/10 via-orange-500/5 to-transparent",
    borderColor: "hover:border-amber-400 hover:shadow-amber-500/10",
  },
  {
    type: "venue",
    title: "Wedding Venues & Resorts",
    icon: "🏛️",
    badge: "Venues Catalogue",
    badgeColor: "bg-amber-100 text-amber-800 border-amber-200",
    description: "Banquet Halls, Marriage Garden / Lawns, Luxury Resorts, Party Halls & Meeting Halls.",
    highlights: ["Banquet Halls", "Marriage Garden / Lawns", "Wedding Resorts", "Small Function / Party Halls", "Meeting Halls"],
    bgGradient: "from-amber-500/10 via-rose-500/5 to-transparent",
    borderColor: "hover:border-amber-400 hover:shadow-amber-500/10",
  },
  {
    type: "hotel",
    title: "Hotels & Room Stays",
    icon: "🏨",
    badge: "Room Inventory",
    badgeColor: "bg-blue-100 text-blue-800 border-blue-200",
    description: "Hotel rooms for guest accommodation, baraat stays & luxury bridal suites.",
    highlights: ["Deluxe & Suite Rooms", "Tariff Rates", "AC / Non-AC", "Bed Types", "Guest Capacity", "Stay Amenities"],
    bgGradient: "from-blue-500/10 via-indigo-500/5 to-transparent",
    borderColor: "hover:border-blue-400 hover:shadow-blue-500/10",
  },
  {
    type: "photography",
    title: "Photographer & Videographer",
    icon: "📷",
    badge: "4-Tier Packages",
    badgeColor: "bg-purple-100 text-purple-800 border-purple-200",
    description: "Wedding cinematographers, candid photographers & drone aerial teams.",
    highlights: ["Basic, Standard, Premium & Luxury Packages", "Photo Albums", "Cinema Videos", "Shooting Styles & Gear"],
    bgGradient: "from-purple-500/10 via-pink-500/5 to-transparent",
    borderColor: "hover:border-purple-400 hover:shadow-purple-500/10",
  },
  {
    type: "mehandi",
    title: "Mehndi Services",
    icon: "🌿",
    badge: "Bridal Specialist",
    badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-200",
    description: "Bridal mehndi artists, sangeet henna teams & traditional/Arabic designer styles.",
    highlights: ["Basic, Standard, Premium & Luxury Packages", "Bridal & Arabic Styles", "100% Organic Henna", "Home Visits & Group Setup"],
    bgGradient: "from-emerald-500/10 via-teal-500/5 to-transparent",
    borderColor: "hover:border-emerald-400 hover:shadow-emerald-500/10",
  },
  {
    type: "planning-decor",
    title: "Planning & Decor",
    icon: "🎨",
    badge: "Themes & Mandap",
    badgeColor: "bg-rose-100 text-rose-800 border-rose-200",
    description: "Wedding themes, royal floral mandaps, entrance styling, Haldi/Sangeet decor & full coordination.",
    highlights: ["Decor Themes", "Mandap & Stage Styling", "Entrance & Pathway", "Pre-Wedding Setup", "Event Coordination"],
    bgGradient: "from-rose-500/10 via-pink-500/5 to-transparent",
    borderColor: "hover:border-rose-400 hover:shadow-rose-500/10",
  },
  {
    type: "catering",
    title: "Food / Catering",
    icon: "🍽️",
    badge: "Per-Plate Feasts",
    badgeColor: "bg-orange-100 text-orange-800 border-orange-200",
    description: "Wedding feasts, pure veg & multi-cuisine buffets, live chaat stalls, mocktail bars & royal service.",
    highlights: ["Veg & Non-Veg Menus", "North Indian & Mughlai", "Live Chaat & Dosa Counters", "Desserts & Live Jalebi", "Royal Crockery & Waiters"],
    bgGradient: "from-orange-500/10 via-amber-500/5 to-transparent",
    borderColor: "hover:border-orange-400 hover:shadow-orange-500/10",
  },
  {
    type: "makeup",
    title: "Bridal Makeup & Grooming",
    icon: "💄",
    badge: "HD & Airbrush Bridal",
    badgeColor: "bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200",
    description: "Certified bridal makeup artists, HD & Airbrush packages, reception looks, hairstyling, saree draping & family makeover.",
    highlights: ["Bridal HD & Airbrush", "Engagement & Reception Look", "Party / Guest Makeup", "Hair Styling & Draping", "At-Venue & Studio Available"],
    bgGradient: "from-fuchsia-500/10 via-pink-500/5 to-transparent",
    borderColor: "hover:border-fuchsia-400 hover:shadow-fuchsia-500/10",
  },
  {
    type: "pandit",
    title: "Pandit / Priest & Vedic Rituals",
    icon: "🕉️",
    badge: "Vedic Vivah Vidhi",
    badgeColor: "bg-amber-100 text-amber-900 border-amber-300",
    description: "Experienced Vedic pandits & priests for authentic wedding ceremonies, sacred hawan, Vivah Vidhi, Roka puja, Griha Pravesh & muhurat consultation.",
    highlights: ["Vedic Wedding (Vivah Sanskar)", "Hawan & Griha Pravesh", "Roka & Sagai Pooja", "Kundali & Shubh Muhurat", "Samagri Included Option"],
    bgGradient: "from-amber-600/10 via-yellow-500/5 to-transparent",
    borderColor: "hover:border-amber-500 hover:shadow-amber-500/10",
  },
  {
    type: "music-singer",
    title: "Music, Singers & Live Band",
    icon: "🎵",
    badge: "Live Shows & Band",
    badgeColor: "bg-purple-100 text-purple-800 border-purple-200",
    description: "Live Bollywood singers, orchestra troupes, Sufi/Ghazal nights, Jagran/Bhajan & wedding baraat bands.",
    highlights: ["Live Singers & Orchestra", "Devotional & Jagran", "Wedding Brass Band & Dhol", "Events Covered", "Sound & Stage Setup"],
    bgGradient: "from-purple-500/10 via-indigo-500/5 to-transparent",
    borderColor: "hover:border-purple-400 hover:shadow-purple-500/10",
  },
  {
    type: "transportation",
    title: "Transport & Wedding Vehicles",
    icon: "🚗",
    badge: "Fleet & Rentals",
    badgeColor: "bg-red-100 text-red-800 border-red-200",
    description: "Luxury wedding cars, Thar, Vintage, Barat buses, and guest transport on rent.",
    highlights: ["Luxury & Bridal Cars", "Wedding Rental (Per Day)", "Baraat Transport (Per KM)", "Bus & Coach Booking", "Vehicle Owner & Provider Fleet"],
    bgGradient: "from-red-500/10 via-rose-500/5 to-transparent",
    borderColor: "hover:border-red-400 hover:shadow-red-500/10",
  },
  {
    type: "generic",
    title: "Other Wedding Services",
    icon: "✨",
    badge: "Catering, Decor & More",
    badgeColor: "bg-gray-100 text-gray-700 border-gray-200",
    description: "Food catering, decoration, transportation, makeup, priest or orchestra.",
    highlights: ["Standard Catalog Listing", "Custom Pricing", "Custom Specifications"],
    bgGradient: "from-gray-500/10 via-slate-500/5 to-transparent",
    borderColor: "hover:border-gray-400 hover:shadow-gray-500/10",
  },
];

const SERVICE_KEYS = [
  "items",
  "homeSetupServices",
  "homeSetupProfile",
  "vehicles",
  "rooms",
  "status",
];
const BOOKING_KEYS = ["bookings", "vehicleBookings"];

export default function VendorItems() {
  const { t } = useTranslation("dashboard");
  const dispatch = useDispatch();
  const { user } = useAuth();
  const userId = user?.id || user?._id || null;
  const vendorState = useSelector(selectVendorSlice);

  const items = vendorState.items?.data || [];
  const homeSetupServices = vendorState.homeSetupServices?.data || [];
  const homeSetupProfile = vendorState.homeSetupProfile?.data || null;
  const vehicles = vendorState.vehicles?.data || [];
  const rooms = vendorState.rooms?.data || [];
  const bookings = vendorState.bookings?.data || [];
  const vehicleBookings = vendorState.vehicleBookings?.data?.bookings || [];
  const categories = vendorState.categories?.data || [];
  const vendorStatus = vendorState.status?.data || null;

  const [isCategoryPickerOpen, setIsCategoryPickerOpen] = useState(false);
  const navigate = useNavigate();
  const [activeCategoryType, setActiveCategoryType] = useState(null); // 'venue' | 'hotel' | 'photography' | 'mehandi' | 'generic' | null
  const [selectedVenueCategory, setSelectedVenueCategory] = useState("Banquet Halls");
  const [editingItem, setEditingItem] = useState(null);
  const [pendingLocationCategory, setPendingLocationCategory] = useState(null);
  const [pendingLocation, setPendingLocation] = useState(null);
  const [isRoomModalOpen, setIsRoomModalOpen] = useState(false);
  const [roomTargetHotelId, setRoomTargetHotelId] = useState("");
  const [isVehicleRoleModalOpen, setIsVehicleRoleModalOpen] = useState(false);
  const [selectedVehicleRole, setSelectedVehicleRole] = useState("Vehicle Owner");
  const [settingVehicleRole, setSettingVehicleRole] = useState(false);
  const [scheduleTargetItem, setScheduleTargetItem] = useState(null);
  const [pricingTargetItem, setPricingTargetItem] = useState(null);

  const handleConfirmVehicleRole = async () => {
    try {
      setSettingVehicleRole(true);
      await api.put("/api/vendor/profile", {
        vendorType: selectedVehicleRole,
        isVehicleProvider: true,
      });
      setIsVehicleRoleModalOpen(false);
      navigate("/vendor/vehicles");
    } catch (err) {
      console.error("Failed to set vehicle role:", err);
      navigate("/vendor/vehicles");
    } finally {
      setSettingVehicleRole(false);
    }
  };

  const [loading, setLoading] = useState(
    () => !hasFreshVendorKeys(vendorState, SERVICE_KEYS)
  );

  const loadServices = (force = false) =>
    dispatch(fetchVendorData({ keys: SERVICE_KEYS, force, userId }));

  const loadBookings = (force = false) =>
    dispatch(fetchVendorData({ keys: BOOKING_KEYS, force, userId }));

  const load = (force = true) => {
    if (force) {
      dispatch(invalidateVendorServices());
      dispatch(invalidateVendorBookings());
    }
    return Promise.all([loadServices(force), loadBookings(force)]);
  };

  const cate = (force = false) =>
    dispatch(fetchVendorData({ keys: ["categories"], force, userId }));

  useEffect(() => {
    // Non-blocking background sync for bookings & categories
    loadBookings(false);
    cate(false);

    if (hasFreshVendorKeys(vendorState, SERVICE_KEYS)) {
      setLoading(false);
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get("add") === "true") {
          setIsCategoryPickerOpen(true);
        }
      } catch { }
      return;
    }

    loadServices(false).finally(() => {
      setLoading(false);
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get("add") === "true") {
          setIsCategoryPickerOpen(true);
        }
      } catch { }
    });
  }, [userId]);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("add") === "true") {
        setIsCategoryPickerOpen(true);
      }
    } catch { }
  }, [window.location.search]);

  const isApproved = Boolean(
    vendorStatus?.isApproved ||
    items.length > 0 ||
    homeSetupServices.length > 0 ||
    vehicles.length > 0 ||
    rooms.length > 0
  );

  const hasActivePackagePrices = (pkgObj) => {
    if (!pkgObj || typeof pkgObj !== "object") return false;
    return ["basic", "standard", "premium", "luxury"].some(
      (tier) => Number(pkgObj?.[tier]?.price) > 0 || (pkgObj?.[tier]?.deliverables?.length || 0) > 0
    );
  };

  const detectCategory = (item) => {
    if (!item) return "generic";
    const slug = (item.category?.slug || "").toLowerCase().trim();
    const name = (item.category?.name || "").toLowerCase().trim();

    // 1. Primary pass: Always trust explicit Category slug/name first so shared fields
    // (like rentalPrice, contactPerson, or empty package subdocs) never hijack the category.
    if (
      slug === "home-setup-pandal-tent-dj" ||
      slug.includes("home-setup") ||
      name.includes("home setup") ||
      name.includes("ghar setup") ||
      name.includes("pandal")
    ) {
      return "home-setup";
    }

    if (
      slug === "planning-decor" ||
      slug.includes("planning") ||
      slug.includes("decor") ||
      name.includes("decor") ||
      (name.includes("planning") && !name.includes("virtual"))
    ) {
      return "planning-decor";
    }

    if (
      slug === "food-catering" ||
      slug.includes("catering") ||
      name.includes("catering") ||
      name.includes("food")
    ) {
      return "catering";
    }

    if (
      slug === "music-dance" ||
      slug === "orchestra-live-band" ||
      slug.includes("music") ||
      slug.includes("singer") ||
      slug.includes("orchestra") ||
      slug.includes("live-band") ||
      name.includes("music") ||
      name.includes("singer") ||
      name.includes("orchestra") ||
      name.includes("live band")
    ) {
      return "music-singer";
    }

    if (
      slug === "makeup-grooming" ||
      slug.includes("makeup") ||
      name.includes("makeup") ||
      name.includes("grooming")
    ) {
      return "makeup";
    }

    if (
      slug === "pandit-priest" ||
      slug.includes("pandit") ||
      slug.includes("priest") ||
      name.includes("pandit") ||
      name.includes("priest") ||
      name.includes("pooja") ||
      name.includes("vedic")
    ) {
      return "pandit";
    }

    if (
      slug === "mehndi-services" ||
      slug === "mehandi" ||
      slug.includes("mehndi") ||
      slug.includes("mehandi") ||
      name.includes("mehndi") ||
      name.includes("mehandi")
    ) {
      return "mehandi";
    }

    if (
      slug === "photographer-videographer" ||
      slug === "photography" ||
      slug.includes("photograph") ||
      name.includes("photo")
    ) {
      return "photography";
    }

    if (slug === "hotels" || slug === "hotels-resorts" || name.includes("hotel")) {
      return "hotel";
    }

    if (slug === "venues" || slug === "venues-resorts" || name.includes("venue")) {
      return "venue";
    }

    // 2. Fallback pass ONLY when category slug/name is missing or unpopulated
    if (
      item.venueType ||
      (Array.isArray(item.spaceTypes) && item.spaceTypes.length > 0)
    ) {
      return "venue";
    }

    if (Array.isArray(item.rooms) && item.rooms.length > 0) {
      return "hotel";
    }

    if (hasActivePackagePrices(item.photographyPackages) || (Array.isArray(item.albums) && item.albums.length > 0)) {
      return "photography";
    }

    if (hasActivePackagePrices(item.mehandiPackages)) {
      return "mehandi";
    }

    if (item.pricePerPlateVeg !== undefined && Number(item.pricePerPlateVeg) > 0) {
      return "catering";
    }

    if (item.rentalPrice !== undefined && Number(item.rentalPrice) > 0) {
      return "venue";
    }

    return "generic";
  };

  const getCategoryBadge = (item) => {
    const type = detectCategory(item);
    switch (type) {
      case "home-setup":
        return { label: t("vendor.items.badgeHomeSetup"), icon: "🎪", color: "bg-amber-50 text-amber-800 border-amber-200" };
      case "venue": {
        const vIcon =
          item.venueType === "Marriage Garden / Lawns"
            ? "🌿"
            : item.venueType === "Wedding Resorts"
              ? "🏰"
              : item.venueType === "Small Function / Party Halls"
                ? "🎉"
                : item.venueType === "Meeting Halls"
                  ? "🤝"
                  : "🏛️";
        return {
          label: item.venueType || t("vendor.items.badgeVenue"),
          icon: vIcon,
          color: "bg-amber-50 text-amber-700 border-amber-200",
        };
      }
      case "hotel":
        return { label: t("vendor.items.badgeHotel"), icon: "🏨", color: "bg-blue-50 text-blue-700 border-blue-200" };
      case "photography":
        return { label: t("vendor.items.badgePhotography"), icon: "📷", color: "bg-purple-50 text-purple-700 border-purple-200" };
      case "mehandi":
        return { label: t("vendor.items.badgeMehandi"), icon: "🌿", color: "bg-emerald-50 text-emerald-700 border-emerald-200" };
      case "planning-decor":
        return { label: t("vendor.items.badgePlanningDecor"), icon: "🎨", color: "bg-rose-50 text-rose-800 border-rose-200" };
      case "catering":
        return { label: t("vendor.items.badgeCatering"), icon: "🍽️", color: "bg-orange-50 text-orange-800 border-orange-200" };
      case "makeup":
        return { label: t("vendor.items.badgeMakeup"), icon: "💄", color: "bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200" };
      case "pandit":
        return { label: t("vendor.items.badgePandit"), icon: "🕉️", color: "bg-amber-50 text-amber-900 border-amber-300" };
      case "music-singer":
        return { label: t("vendor.items.badgeMusicSinger", { defaultValue: "Music & Singers" }), icon: "🎵", color: "bg-purple-50 text-purple-800 border-purple-200" };
      default:
        return { label: item.category?.name || t("vendor.items.badgeService"), icon: "✨", color: "bg-gray-100 text-gray-700 border-gray-200" };
    }
  };

  const remove = async (id) => {
    if (!isApproved) {
      alert(t("vendor.bookings.lockedAlert"));
      return;
    }
    if (!confirm(t("vendor.items.deleteListingConfirm"))) return;
    try {
      await api.delete(`/api/items/${id}`);
      load();
    } catch (err) {
      console.error("Delete error:", err);
      alert(err.response?.data?.error || t("vendor.items.deleteItemFailed"));
    }
  };

  const handleEdit = (item) => {
    if (!isApproved) {
      alert(t("vendor.bookings.lockedAlert"));
      return;
    }
    const type = detectCategory(item);
    setEditingItem(item);
    if (type === "venue") {
      setSelectedVenueCategory(item.venueType || "Banquet Halls");
    }
    setActiveCategoryType(type);
  };

  const handleOpenCategoryPicker = () => {
    if (!isApproved) {
      alert(t("vendor.bookings.lockedAlert"));
      return;
    }
    setEditingItem(null);
    setIsCategoryPickerOpen(true);
  };

  const closeModal = () => {
    setActiveCategoryType(null);
    setEditingItem(null);
    setPendingLocation(null);
    load();
  };

  const updateBookingStatus = async (id, status) => {
    if (!isApproved) {
      alert(t("vendor.bookings.lockedAlert"));
      return;
    }
    try {
      await api.put(`/api/bookings/${id}`, { status });
      load();
    } catch (err) {
      alert(err.response?.data?.error || t("vendor.items.updateBookingFailed"));
    }
  };

  const removeUnifiedService = async (entry) => {
    if (!isApproved) {
      alert(t("vendor.bookings.lockedAlert"));
      return;
    }
    if (!confirm(t("vendor.items.deleteUnifiedConfirm", { title: entry.title }))) return;
    try {
      if (entry.source === "item") {
        await api.delete(`/api/items/${entry.id}`);
      } else if (entry.source === "home-setup") {
        await api.delete(`/api/vendor/home-setup-v2/services/${entry.id}`);
      } else if (entry.source === "home-setup-category" && homeSetupProfile) {
        const nextSelected = (homeSetupProfile.selectedCategories || []).filter((c) => c !== entry.title);
        const nextCustom = (homeSetupProfile.customCategories || []).filter((c) => c?.name !== entry.title);
        await api.put("/api/vendor/home-setup-v2/profile", {
          selectedCategories: nextSelected,
          customCategories: nextCustom,
        });
      } else if (entry.source === "vehicle") {
        await api.delete(`/api/vehicles/${entry.id}`);
      } else if (entry.source === "room") {
        await api
          .delete(`/api/rooms/${entry.id}`)
          .catch((err) =>
            err.response?.status === 404 ? api.delete(`/api/vendor/rooms/${entry.id}`) : Promise.reject(err)
          );
      }
      load();
    } catch (err) {
      console.error("Delete error:", err);
      alert(err.response?.data?.error || t("vendor.items.deleteServiceFailed"));
    }
  };

  const hotelOnlyItems = items.filter((it) => detectCategory(it) === "hotel");
  const roomHotelChoices = hotelOnlyItems.length > 0 ? hotelOnlyItems : items;

  const unifiedServices = [
    ...items.map((it) => {
      const catType = detectCategory(it);
      const isHotelItem = catType === "hotel";
      const linkedRoomCount = isHotelItem
        ? rooms.filter((r) => String(r.hotel?._id || r.hotel) === String(it._id)).length
        : 0;
      const roomCount = linkedRoomCount || it.rooms?.length || 0;
      return {
        key: `item-${it._id}`,
        id: it._id,
        source: "item",
        isHotel: isHotelItem,
        isMusicSinger: catType === "music-singer",
        raw: it,
        title: it.title,
        badge: getCategoryBadge(it),
        subtitle:
          it.subcategories?.length > 0
            ? t("vendor.items.equipmentOptionsCount", { count: it.subcategories.length })
            : roomCount > 0
              ? t("vendor.items.roomsCount", { count: roomCount })
              : "",
        price: getEffectiveItemTariff(it),
        discount: getDiscountSummary(it),
        city: it.city || t("vendor.items.panIndia"),
        active: Boolean(it.active),
        image: it.images?.[0] || "",
        viewHref: catType === "venue" ? `/venue_details/${it._id}` : `/product/${it._id}`,
      };
    }),
    ...homeSetupServices.map((svc) => {
      const catMeta = HOME_SETUP_CATEGORIES.find((c) => c.id === svc.mainCategory);
      return {
        key: `hs-${svc._id}`,
        id: svc._id,
        source: "home-setup",
        raw: svc,
        title: svc.name || svc.subcategory || t("vendor.items.defaultHomeSetupTitle"),
        badge: {
          label: svc.mainCategory ? `${t("vendor.homeSetupCategory.breadcrumbHomeSetup")} · ${svc.mainCategory}` : t("vendor.homeSetupCategory.breadcrumbHomeSetup"),
          icon: catMeta?.icon || "🎪",
          color: "bg-amber-50 text-amber-800 border-amber-200",
        },
        subtitle: svc.subcategory || "",
        price: svc.startingPrice || 0,
        city: svc.serviceLocations?.[0] || t("vendor.homeSetupCategory.breadcrumbHomeSetup"),
        active: svc.status === "published" && svc.active !== false,
        image: svc.images?.[0] || "",
        manageHref: `/vendor/home-setup/${slugifyHomeSetupCategory(svc.mainCategory)}`,
        viewHref: `/vendor/home-setup/${slugifyHomeSetupCategory(svc.mainCategory)}`,
      };
    }),
    ...[
      ...(homeSetupProfile?.selectedCategories || []),
      ...((homeSetupProfile?.customCategories || []).map((c) => c?.name).filter(Boolean)),
    ]
      .filter((catName) => !homeSetupServices.some((s) => s.mainCategory === catName))
      .map((catName) => {
        const catMeta = HOME_SETUP_CATEGORIES.find((c) => c.id === catName);
        const cityList = (homeSetupProfile?.locations || [])
          .map((l) => l.city)
          .filter(Boolean)
          .join(", ");
        const slug = slugifyHomeSetupCategory(catName);
        return {
          key: `hs-cat-${catName}`,
          id: catName,
          source: "home-setup-category",
          raw: { catName },
          title: catName,
          badge: {
            label: t("vendor.homeSetupCategory.breadcrumbHomeSetup"),
            icon: catMeta?.icon || "🎪",
            color: "bg-amber-50 text-amber-800 border-amber-200",
          },
          subtitle: t("vendor.items.homeSetupActiveHint"),
          price: 0,
          city: cityList || t("vendor.homeSetupCategory.breadcrumbHomeSetup"),
          active: true,
          image: "",
          manageHref: `/vendor/home-setup/${slug}`,
          viewHref: `/vendor/home-setup/${slug}`,
        };
      }),
    ...vehicles.map((v) => ({
      key: `veh-${v._id}`,
      id: v._id,
      source: "vehicle",
      raw: v,
      title: v.name || [v.brand, v.model].filter(Boolean).join(" ") || t("vendor.items.defaultVehicleTitle"),
      badge: {
        label: `${t("vendor.items.badgeVehiclePrefix")} · ${String(v.vehicleType || "car").replace("_", " ")}`,
        icon: "🚗",
        color: "bg-red-50 text-red-800 border-red-200",
      },
      subtitle: `${[v.brand, v.model].filter(Boolean).join(" ")}${v.seatingCapacity ? ` · ${t("vendor.vehicles.seatsCount", { count: v.seatingCapacity })}` : ""}`,
      price: v.rentalPricing?.pricePerDay || v.transportPricing?.baseTripPrice || 0,
      city: v.city || v.pickupLocation || t("vendor.items.localCity"),
      active: v.availabilityStatus === "available" || v.availabilityStatus === undefined,
      image: v.images?.[0] || "",
      manageHref: "/vendor/vehicles",
      viewHref: `/vehicles/${v._id}`,
    })),
    ...rooms.map((r) => ({
      key: `room-${r._id}`,
      id: r._id,
      source: "room",
      raw: r,
      title: r.roomName || r.title || r.roomType || t("vendor.items.defaultRoomTitle"),
      badge: {
        label: t("vendor.items.badgeHotelRoom"),
        icon: "🛏️",
        color: "bg-purple-50 text-purple-800 border-purple-200",
      },
      subtitle: [r.hotel?.title, r.roomType].filter(Boolean).join(" · "),
      price: r.pricePerNight || r.price || 0,
      city: r.hotel?.city || t("vendor.items.hotelStayCity"),
      active: r.isAvailable !== false,
      image: r.images?.[0] || "",
      manageHref: "/vendor/rooms",
      viewHref: "/vendor/rooms",
    })),
  ];

  if (loading) {
    return (
      <div className="py-24 text-center">
        <div className="inline-block w-8 h-8 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin mb-4" />
        <p className="text-muted text-base font-medium">{t("vendor.items.loading")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-3 sm:pb-4 border-b border-line">
        <div>
          <h1 className="font-serif text-xl sm:text-2xl md:text-3xl font-bold text-wine tracking-tight">
            {t("vendor.items.title")}
          </h1>
          <p className="mt-0.5 sm:mt-1 text-xs md:text-sm text-muted">
            {t("vendor.items.subtitle")}
          </p>
        </div>

        <div className="w-full sm:w-auto">
          {isApproved ? (
            <button
              onClick={handleOpenCategoryPicker}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-medium text-xs sm:text-sm transition-colors shadow-2xs cursor-pointer"
            >
              <span className="text-base font-bold">+</span> {t("vendor.items.newServiceItemBtn")}
            </button>
          ) : (
            <button
              disabled
              title={t("vendor.layout.lockedUntilApproval")}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gray-100 text-gray-400 font-medium text-xs sm:text-sm cursor-not-allowed border border-gray-200"
            >
              <span>🔒</span> {t("vendor.items.newItemLocked")}
            </button>
          )}
        </div>
      </div>

      {/* Locked Notice Banner */}
      {!isApproved && (
        <div className="p-5 rounded-2xl bg-amber-50/80 border border-amber-200 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="text-2xl mt-0.5">🔒</span>
            <div>
              <h4 className="font-bold text-amber-950 text-sm">{t("vendor.items.lockedTitle")}</h4>
              <p className="mt-0.5 text-xs sm:text-sm text-amber-900/80 max-w-xl">
                {t("vendor.items.lockedDesc")}
              </p>
            </div>
          </div>
          <Link
            href="/vendor/onboarding"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-medium text-xs transition-colors shadow-2xs flex-shrink-0"
          >
            {t("vendor.layout.completeVerificationBtn")}
          </Link>
        </div>
      )}

      {/* Unified Services List */}
      {unifiedServices.length === 0 ? (
        <div className="bg-white p-8 sm:p-12 text-center rounded-2xl border border-dashed border-line shadow-2xs">
          <div className="w-14 h-14 mx-auto rounded-full bg-brand-50 text-brand-600 flex items-center justify-center text-2xl mb-4">
            📦
          </div>
          <h3 className="font-serif text-lg font-bold text-ink mb-1">{t("vendor.items.emptyTitle")}</h3>
          <p className="text-muted text-xs sm:text-sm max-w-md mx-auto mb-6">
            {isApproved
              ? t("vendor.items.emptyDescApproved")
              : t("vendor.items.emptyDescPending")}
          </p>
          {isApproved && (
            <button
              onClick={handleOpenCategoryPicker}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-medium text-sm transition-colors shadow-2xs cursor-pointer"
            >
              {t("vendor.items.createFirstItemBtn")}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Mobile Card View (shown on screens < 768px) */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {unifiedServices.map((svc) => (
              <div
                key={svc.key}
                className="bg-white p-3.5 sm:p-4 rounded-xl sm:rounded-2xl border border-line shadow-2xs space-y-2.5 sm:space-y-3"
              >
                <div className="flex items-start gap-3">
                  {svc.image ? (
                    <img
                      src={cldUrl(svc.image, "f_auto,q_auto,w_200")}
                      alt={svc.title}
                      loading="lazy"
                      decoding="async"
                      width={80}
                      height={80}
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border border-line flex-shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-gray-100 flex items-center justify-center text-gray-400 text-2xl flex-shrink-0">
                      {svc.badge.icon}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md border ${svc.badge.color}`}>
                        <span>{svc.badge.icon}</span>
                        <span className="truncate max-w-[140px]">{svc.badge.label}</span>
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${svc.active
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-gray-100 text-gray-600 border border-gray-200"
                          }`}
                      >
                        {svc.active ? t("common.active") : t("common.draft")}
                      </span>
                    </div>

                    <h4 className="font-serif font-bold text-sm text-ink line-clamp-1 mt-1">
                      {svc.title}
                    </h4>

                    <div className="text-xs text-muted mt-0.5 flex items-center gap-1 truncate">
                      <span>📍</span>
                      <span className="truncate">{svc.city || t("vendor.items.panIndia")}</span>
                      {svc.subtitle && <span className="truncate">· {svc.subtitle}</span>}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-line/70 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] text-muted block leading-none mb-0.5">{t("vendor.items.tariffPriceLabel")}</span>
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span className="text-sm sm:text-base font-bold text-brand-700 truncate">
                        ₹{Number(svc.price || 0).toLocaleString("en-IN")}
                      </span>
                      {svc.discount?.hasDiscount && (
                        <>
                          <span className="text-[11px] text-muted line-through">
                            ₹{svc.discount.mrp.toLocaleString("en-IN")}
                          </span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                            {svc.discount.percent}% OFF
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                    {svc.isHotel && (
                      <button
                        type="button"
                        disabled={!isApproved}
                        onClick={() => {
                          setRoomTargetHotelId(svc.id);
                          setIsRoomModalOpen(true);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 hover:bg-amber-100 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {t("vendor.items.addRoomsBtn")}
                      </button>
                    )}
                    {(svc.source === "item" || svc.source === "vehicle") && (
                      <button
                        type="button"
                        disabled={!isApproved}
                        onClick={() =>
                          setScheduleTargetItem({
                            ...svc.raw,
                            _isVehicle: svc.source === "vehicle",
                            _categoryIcon: svc.badge?.icon || "📅",
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-purple-50 border border-purple-200 text-xs font-bold text-purple-800 hover:bg-purple-100 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        📅 Availability
                      </button>
                    )}
                    {svc.source === "item" && (
                      <button
                        type="button"
                        disabled={!isApproved}
                        onClick={() => setPricingTargetItem(svc.raw)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        🏷️ MRP &amp; Discount
                      </button>
                    )}
                    <Link
                      href={svc.viewHref}
                      className="px-2.5 py-1.5 rounded-lg border border-line text-xs font-semibold text-ink hover:text-brand-600 hover:border-brand-600 transition-colors"
                    >
                      {t("common.viewArrow")}
                    </Link>
                    <button
                      disabled={!isApproved}
                      onClick={() =>
                        svc.source === "item" ? handleEdit(svc.raw) : navigate(svc.manageHref)
                      }
                      className="px-3 py-1.5 rounded-lg bg-brand-50 border border-brand-200 text-xs font-bold text-brand-700 hover:bg-brand-100 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {svc.source === "item" ? t("common.edit") : t("common.manage")}
                    </button>
                    <button
                      disabled={!isApproved}
                      onClick={() => removeUnifiedService(svc)}
                      className="px-2.5 py-1.5 rounded-lg border border-line text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table View (shown on md: and above) */}
          <div className="hidden md:block bg-white rounded-2xl border border-line shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line bg-surface/60 text-xs font-semibold text-muted uppercase tracking-wider">
                    <th className="py-3.5 px-4 md:px-6">{t("vendor.items.colTitleCategory")}</th>
                    <th className="py-3.5 px-4 md:px-6">{t("common.price")}</th>
                    <th className="py-3.5 px-4 md:px-6">{t("common.city")}</th>
                    <th className="py-3.5 px-4 md:px-6">{t("common.active")}</th>
                    <th className="py-3.5 px-4 md:px-6 text-right">{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-sm text-ink">
                  {unifiedServices.map((svc) => (
                    <tr key={svc.key} className="hover:bg-brand-50/30 transition-colors">
                      <td className="py-3.5 px-4 md:px-6 font-medium text-ink">
                        <div className="flex items-center gap-3">
                          {svc.image ? (
                            <img
                              src={cldUrl(svc.image, "f_auto,q_auto,w_200")}
                              alt={svc.title}
                              loading="lazy"
                              decoding="async"
                              width={48}
                              height={48}
                              className="w-12 h-12 rounded-xl object-cover border border-line flex-shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center text-gray-400 text-base flex-shrink-0">
                              {svc.badge.icon}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-ink line-clamp-1">{svc.title}</div>
                            <div className="mt-1 flex items-center gap-2 flex-wrap">
                              <span className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md border ${svc.badge.color}`}>
                                <span>{svc.badge.icon}</span>
                                <span>{svc.badge.label}</span>
                              </span>
                              {svc.subtitle && (
                                <span className="text-[11px] text-muted">• {svc.subtitle}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 md:px-6 font-semibold text-brand-700 whitespace-nowrap">
                        <div>₹{Number(svc.price || 0).toLocaleString("en-IN")}</div>
                        {svc.discount?.hasDiscount && (
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[11px] font-normal text-muted line-through">
                              ₹{svc.discount.mrp.toLocaleString("en-IN")}
                            </span>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {svc.discount.percent}% OFF (Save ₹{svc.discount.savings.toLocaleString("en-IN")})
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 md:px-6 text-muted whitespace-nowrap">{svc.city || "—"}</td>
                      <td className="py-3.5 px-4 md:px-6 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${svc.active
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-gray-100 text-gray-600 border border-gray-200"
                            }`}
                        >
                          {svc.active ? t("common.yes") : t("common.no")}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 md:px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {svc.isHotel && (
                            <button
                              type="button"
                              disabled={!isApproved}
                              onClick={() => {
                                setRoomTargetHotelId(svc.id);
                                setIsRoomModalOpen(true);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 hover:bg-amber-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                            >
                              {t("vendor.items.addRoomsBtn")}
                            </button>
                          )}
                          {(svc.source === "item" || svc.source === "vehicle") && (
                            <button
                              type="button"
                              disabled={!isApproved}
                              onClick={() =>
                                setScheduleTargetItem({
                                  ...svc.raw,
                                  _isVehicle: svc.source === "vehicle",
                                  _categoryIcon: svc.badge?.icon || "📅",
                                })
                              }
                              className="px-3 py-1.5 rounded-lg bg-purple-50 border border-purple-200 text-xs font-bold text-purple-800 hover:bg-purple-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                            >
                              📅 Availability
                            </button>
                          )}
                          {svc.source === "item" && (
                            <button
                              type="button"
                              disabled={!isApproved}
                              onClick={() => setPricingTargetItem(svc.raw)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                            >
                              🏷️ MRP &amp; Discount
                            </button>
                          )}
                          <Link
                            href={svc.viewHref}
                            className="px-3 py-1.5 rounded-lg border border-line text-xs font-medium text-ink hover:text-brand-600 hover:border-brand-600 transition-colors"
                          >
                            {t("common.viewArrow")}
                          </Link>
                          <button
                            disabled={!isApproved}
                            onClick={() =>
                              svc.source === "item" ? handleEdit(svc.raw) : navigate(svc.manageHref)
                            }
                            className="px-3 py-1.5 rounded-lg border border-line text-xs font-medium text-ink hover:text-brand-600 hover:border-brand-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                          >
                            {svc.source === "item" ? t("common.edit") : t("common.manage")}
                          </button>
                          <button
                            disabled={!isApproved}
                            onClick={() => removeUnifiedService(svc)}
                            className="px-3 py-1.5 rounded-lg border border-line text-xs font-medium text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                          >
                            {t("common.delete")}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Client & Vehicle Bookings Section */}
      <div id="bookings" className="pt-4 border-t border-line space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-lg sm:text-xl font-bold text-wine">
              {t("vendor.items.bookingsEnquiriesTitle", { count: bookings.length + vehicleBookings.length })}
            </h2>
            <p className="text-xs text-muted">
              {t("vendor.items.bookingsEnquiriesSubtitle")}
            </p>
          </div>
          {vehicleBookings.length > 0 && (
            <Link
              href="/vendor/vehicle-bookings"
              className="text-xs font-semibold text-brand-700 hover:underline self-start sm:self-auto"
            >
              {t("vendor.items.manageVehicleTripsBtn")}
            </Link>
          )}
        </div>

        {bookings.length === 0 && vehicleBookings.length === 0 ? (
          <div className="bg-white p-6 rounded-2xl border border-line text-center text-xs sm:text-sm text-muted">
            📅 {t("vendor.items.noBookingsYet")}
          </div>
        ) : (
          <div className="space-y-3">
            {bookings.map((b) => (
              <div
                key={b._id}
                className="bg-white p-4 rounded-xl border border-line shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-ink">{b.item?.title || t("vendor.items.bookedServiceDefault")}</span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${b.status === "confirmed"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : b.status === "completed"
                            ? "bg-sky-50 text-sky-700 border border-sky-200"
                            : b.status === "cancelled"
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}
                    >
                      {t(`common.statusMap.${b.status || "pending"}`, { defaultValue: b.status || "pending" })}
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    {t("vendor.bookings.customerLabel")} <b className="text-ink">{b.name}</b> ({b.phone}) · {t("vendor.items.eventLabel")}{" "}
                    {b.eventDate ? new Date(b.eventDate).toLocaleDateString("en-IN") : t("vendor.items.tbd")} ·{" "}
                    <b className="text-brand-700">₹{Number(b.amount || 0).toLocaleString("en-IN")}</b>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    disabled={!isApproved || b.status === "confirmed"}
                    onClick={() => updateBookingStatus(b._id, "confirmed")}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    {t("common.confirm")}
                  </button>
                  <button
                    type="button"
                    disabled={!isApproved || b.status === "completed"}
                    onClick={() => updateBookingStatus(b._id, "completed")}
                    className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    {t("common.complete")}
                  </button>
                  <button
                    type="button"
                    disabled={!isApproved || b.status === "cancelled"}
                    onClick={() => updateBookingStatus(b._id, "cancelled")}
                    className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    {t("common.cancel")}
                  </button>
                </div>
              </div>
            ))}

            {vehicleBookings.map((vb) => (
              <div
                key={vb._id}
                className="bg-white p-4 rounded-xl border border-line shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm">🚗</span>
                    <span className="font-bold text-sm text-ink">
                      {vb.vehicle?.name || t("vendor.items.vehicleBookingDefault")}
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 capitalize">
                      {t(`common.statusMap.${String(vb.status || "pending").toLowerCase()}`, { defaultValue: String(vb.status || "pending").toLowerCase() })}
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    {t("vendor.bookings.customerLabel")} <b className="text-ink">{vb.customerName || vb.customer?.name || t("vendor.bookings.colCustomer")}</b>
                    {vb.customerPhone ? ` (${vb.customerPhone})` : ""} ·{" "}
                    {vb.pickupDate ? new Date(vb.pickupDate).toLocaleDateString("en-IN") : t("vendor.items.dateTbd")}
                  </p>
                </div>
                <Link
                  href="/vendor/vehicle-bookings"
                  className="px-3 py-1.5 rounded-lg border border-line text-xs font-semibold text-ink hover:text-brand-600 hover:border-brand-600 transition-colors self-start sm:self-auto"
                >
                  {t("vendor.items.respondQuoteBtn")}
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Category Picker Modal */}
      {isCategoryPickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2.5 sm:p-4 overflow-y-auto"
          onClick={() => setIsCategoryPickerOpen(false)}
        >
          <div
            className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 md:p-8 relative border border-line animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start sm:items-center justify-between pb-3 sm:pb-4 border-b border-line mb-4 sm:mb-6 gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="font-serif text-xl sm:text-2xl font-bold text-wine tracking-tight">
                  {t("vendor.items.categoryPickerTitle")}
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-muted">
                  {t("vendor.items.categoryPickerSubtitle")}
                </p>
              </div>
              <button
                onClick={() => setIsCategoryPickerOpen(false)}
                className="text-gray-400 hover:text-ink w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center hover:bg-gray-100 transition-colors text-lg cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              {SERVICE_CATEGORY_CARDS.map((cat) => {
                const catTitle = t(`vendor.items.cards.${cat.type}.title`, { defaultValue: cat.title });
                const catBadge = t(`vendor.items.cards.${cat.type}.badge`, { defaultValue: cat.badge });
                const catDesc = t(`vendor.items.cards.${cat.type}.description`, { defaultValue: cat.description });
                return (
                <div
                  key={cat.title || cat.type}
                  onClick={() => {
                    setIsCategoryPickerOpen(false);
                    setEditingItem(null);
                    if (cat.type === "home-setup") {
                      navigate("/vendor/home-setup");
                    } else if (cat.type === "venue") {
                      setSelectedVenueCategory(cat.venueCategory || "Banquet Halls");
                      setActiveCategoryType("venue");
                    } else if (cat.type === "hotel") {
                      setActiveCategoryType("hotel");
                    } else if (cat.type === "transportation") {
                      if (vendorStatus?.isVehicleProvider) {
                        navigate("/vendor/vehicles");
                      } else {
                        setIsVehicleRoleModalOpen(true);
                      }
                    } else {
                      setPendingLocation(null);
                      setPendingLocationCategory({ ...cat, title: catTitle });
                    }
                  }}
                  className={`text-left p-3 sm:p-5 rounded-xl sm:rounded-2xl border-2 border-line/80 bg-gradient-to-br ${cat.bgGradient} ${cat.borderColor} transition-all duration-200 hover:shadow-lg group flex flex-col justify-between cursor-pointer`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5 sm:gap-2 mb-1.5 sm:mb-2">
                      <span className="text-2xl sm:text-3xl group-hover:scale-110 transition-transform">
                        {cat.icon}
                      </span>
                      <span className={`hidden sm:inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${cat.badgeColor}`}>
                        {catBadge}
                      </span>
                    </div>
                    <h4 className="font-serif text-[13px] leading-snug sm:text-lg font-bold text-ink group-hover:text-brand-600 transition-colors line-clamp-2 sm:line-clamp-none">
                      {catTitle}
                    </h4>
                    <p className="hidden sm:block mt-1 text-xs text-muted leading-relaxed">
                      {catDesc}
                    </p>
                  </div>

                  <div className="mt-2 sm:mt-4 pt-2 sm:pt-3 border-t border-line/60">
                    <div className="hidden sm:flex flex-wrap gap-1.5">
                      {cat.highlights.map((h, i) => (
                        <span
                          key={i}
                          onClick={(e) => {
                            if (cat.type === "venue") {
                              e.stopPropagation();
                              setIsCategoryPickerOpen(false);
                              setEditingItem(null);
                              setSelectedVenueCategory(h);
                              setActiveCategoryType("venue");
                            }
                          }}
                          className={`inline-flex items-center text-[10px] font-medium px-2 py-0.5 rounded-md bg-white/80 text-gray-700 border border-line ${cat.type === "venue"
                              ? "hover:bg-brand-600 hover:text-white hover:border-brand-600 transition cursor-pointer"
                              : ""
                            }`}
                        >
                          ✓ {t(`vendor.items.cards.${cat.type}.h${i}`, { defaultValue: h })}
                        </span>
                      ))}
                    </div>
                    <div className="sm:mt-3 text-[11px] sm:text-xs font-semibold text-brand-600 group-hover:translate-x-1 transition-transform inline-flex items-center gap-1">
                      <span className="sm:hidden">{t("vendor.items.addShortArrow")}</span>
                      <span className="hidden sm:inline">{t("vendor.items.addCategoryArrow", { title: catTitle })}</span>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Room Add Modal (triggered from "+ Add Rooms" on any Hotel row) */}
      <RoomFormModal
        isOpen={isRoomModalOpen}
        onClose={() => {
          setIsRoomModalOpen(false);
          setRoomTargetHotelId("");
        }}
        onSaved={() => {
          load(true);
        }}
        hotelItems={roomHotelChoices}
        preselectedHotelId={roomTargetHotelId}
      />

      {/* Universal Availability Calendar Modal (All Service Categories & Vehicles) */}
      {scheduleTargetItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200"
          onClick={() => setScheduleTargetItem(null)}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl border border-purple-200 overflow-hidden my-auto max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-purple-100 bg-gradient-to-r from-indigo-700 via-purple-700 to-brand-600 text-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h3 className="font-serif text-base sm:text-lg font-bold truncate">
                  {scheduleTargetItem._categoryIcon || "📅"} {scheduleTargetItem.title || scheduleTargetItem.name}
                </h3>
                <p className="text-xs text-purple-100 truncate">
                  Mark Available or Busy dates for this listing
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScheduleTargetItem(null)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center text-sm font-bold cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto">
              <MusicAvailabilityCalendar
                itemId={scheduleTargetItem._id}
                endpoint={
                  scheduleTargetItem._isVehicle
                    ? `/api/vehicles/${scheduleTargetItem._id}/schedule`
                    : `/api/items/${scheduleTargetItem._id}/schedule`
                }
                mode="vendor"
                initialAvailability={{
                  busyDates: scheduleTargetItem.unavailableDates || [],
                  bookedDates: scheduleTargetItem.bookedDates || [],
                }}
                onScheduleSaved={() => {
                  dispatch(invalidateVendorServices());
                  load(true);
                }}
              />
            </div>
          </div>
        </div>
      )}

      <MrpDiscountModal
        isOpen={Boolean(pricingTargetItem)}
        item={pricingTargetItem}
        onClose={() => setPricingTargetItem(null)}
        onSaved={() => {
          dispatch(invalidateVendorServices());
          load(true);
        }}
      />

      {/* Transportation / Vehicle Role Modal */}
      {isVehicleRoleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg border border-red-200 overflow-hidden my-auto animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="p-6 border-b border-red-100 bg-gradient-to-r from-red-50 to-rose-50 relative">
              <button
                type="button"
                onClick={() => setIsVehicleRoleModalOpen(false)}
                className="absolute top-5 right-5 w-8 h-8 rounded-full bg-white/80 hover:bg-white text-gray-400 hover:text-gray-700 flex items-center justify-center text-lg transition-colors cursor-pointer shadow-2xs"
              >
                ×
              </button>
              <div className="flex items-center gap-3">
                <span className="text-3xl">🚗</span>
                <div>
                  <h3 className="font-serif text-lg font-bold text-red-950">
                    {t("vendor.items.vehicleRoleTitle")}
                  </h3>
                  <p className="text-xs text-red-700 mt-0.5">
                    {t("vendor.items.vehicleRoleSubtitle")}
                  </p>
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4">
              <p className="text-xs sm:text-sm text-gray-600">
                {t("vendor.items.vehicleRolePrompt")}
              </p>

              <div className="space-y-3">
                {/* Option 1: Vehicle Owner */}
                <div
                  onClick={() => setSelectedVehicleRole("Vehicle Owner")}
                  className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-start gap-3.5 ${selectedVehicleRole === "Vehicle Owner"
                      ? "border-red-500 bg-red-50/60 shadow-xs"
                      : "border-gray-200 hover:border-gray-300 bg-white"
                    }`}
                >
                  <span className="text-2xl mt-0.5">🚗</span>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-ink">{t("vendor.items.vehicleOwnerTitle")}</h4>
                      <input
                        type="radio"
                        checked={selectedVehicleRole === "Vehicle Owner"}
                        onChange={() => setSelectedVehicleRole("Vehicle Owner")}
                        className="accent-red-600 cursor-pointer"
                      />
                    </div>
                    <p className="text-xs text-muted mt-1 leading-relaxed">
                      {t("vendor.items.vehicleOwnerDesc")}
                    </p>
                  </div>
                </div>

                {/* Option 2: Vehicle Provider */}
                <div
                  onClick={() => setSelectedVehicleRole("Vehicle Provider")}
                  className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-start gap-3.5 ${selectedVehicleRole === "Vehicle Provider"
                      ? "border-red-500 bg-red-50/60 shadow-xs"
                      : "border-gray-200 hover:border-gray-300 bg-white"
                    }`}
                >
                  <span className="text-2xl mt-0.5">🏢</span>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-ink">{t("vendor.items.vehicleProviderTitle")}</h4>
                      <input
                        type="radio"
                        checked={selectedVehicleRole === "Vehicle Provider"}
                        onChange={() => setSelectedVehicleRole("Vehicle Provider")}
                        className="accent-red-600 cursor-pointer"
                      />
                    </div>
                    <p className="text-xs text-muted mt-1 leading-relaxed">
                      {t("vendor.items.vehicleProviderDesc")}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsVehicleRoleModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-600 text-sm font-medium transition cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="button"
                  disabled={settingVehicleRole}
                  onClick={handleConfirmVehicleRole}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white text-sm font-semibold transition-all shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  <span>{settingVehicleRole ? t("vendor.items.settingUp") : t("vendor.items.continueFleetBtn")}</span>
                  <span>→</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 0. Home Setup Form Modal (Interactive 7-Group Catalogue & Custom Options) */}
      {activeCategoryType === "home-setup" && (
        <AdminHomeSetupFormModal
          isOpen={true}
          isVendor={true}
          initialData={editingItem}
          onClose={closeModal}
          onSaved={() => {
            load(); // refresh items list silently in background while popup shows
          }}
        />
      )}

      {/* 1. Venue Form Modal (Rich Catalogue & Custom Options) */}
      {activeCategoryType === "venue" && (
        <AdminVenueFormModal
          isOpen={true}
          isVendor={true}
          initialData={editingItem}
          initialCategory={selectedVenueCategory}
          onClose={closeModal}
          onSaved={() => {
            load();
          }}
        />
      )}

      {/* 2. Hotel Form Modal (Hotel creation directly, rooms added afterward) */}
      {activeCategoryType === "hotel" && (
        <AdminHotelFormModal
          isOpen={true}
          isVendor={true}
          initialData={editingItem}
          onClose={closeModal}
          onSaved={() => {
            closeModal();
          }}
        />
      )}

      {/* Pre-Form Service Location Dialog (All categories except Hotel & Venue) */}
      <HotelLocationModal
        isOpen={Boolean(pendingLocationCategory)}
        onClose={() => {
          setPendingLocationCategory(null);
          setPendingLocation(null);
        }}
        onProceed={(loc) => {
          const targetType = pendingLocationCategory?.type;
          setPendingLocation(loc);
          setPendingLocationCategory(null);
          if (targetType) {
            setActiveCategoryType(targetType);
          }
        }}
        icon={pendingLocationCategory?.icon || "📍"}
        title={pendingLocationCategory ? t("vendor.items.locationModalTitle", { title: pendingLocationCategory.title }) : t("vendor.items.locationModalTitleDefault")}
        subtitle={t("vendor.items.locationModalSubtitle")}
        step1Label={t("vendor.items.locationModalStep1")}
        step2Label={t("vendor.items.locationModalStep2")}
        promptText={
          pendingLocationCategory
            ? t("vendor.items.locationModalPrompt", { title: pendingLocationCategory.title })
            : t("vendor.items.locationModalPromptDefault")
        }
        nextButtonLabel={t("vendor.items.locationModalNextBtn")}
      />

      {/* 3. Photography Form Modal (4 Packages, Albums, Videos & Options) */}
      {activeCategoryType === "photography" && (
        <AdminPhotographyFormModal
          isOpen={true}
          isVendor={true}
          initialData={editingItem}
          initialLocation={editingItem ? null : pendingLocation}
          onClose={closeModal}
          onSaved={() => {
            closeModal();
            load();
          }}
        />
      )}

      {/* 4. Mehandi Form Modal (4 Packages, Design Styles & Options) */}
      {activeCategoryType === "mehandi" && (
        <AdminMehandiFormModal
          isOpen={true}
          isVendor={true}
          initialData={editingItem}
          initialLocation={editingItem ? null : pendingLocation}
          onClose={closeModal}
          onSaved={() => {
            closeModal();
            load();
          }}
        />
      )}

      {/* 5. Planning & Decor Form Modal (Themes, Mandaps & Concepts) */}
      {activeCategoryType === "planning-decor" && (
        <AdminPlanningDecorFormModal
          isOpen={true}
          isVendor={true}
          initialData={editingItem}
          initialLocation={editingItem ? null : pendingLocation}
          onClose={closeModal}
          onSaved={() => {
            closeModal();
            load();
          }}
        />
      )}

      {/* 6. Food / Catering Form Modal (Per-Plate Feasts & Live Counters) */}
      {activeCategoryType === "catering" && (
        <AdminCateringFormModal
          isOpen={true}
          isVendor={true}
          initialData={editingItem}
          initialLocation={editingItem ? null : pendingLocation}
          onClose={closeModal}
          onSaved={() => {
            closeModal();
            load();
          }}
        />
      )}

      {/* 7. Makeup & Grooming Form Modal (Bridal Packages, Cosmetics Brands & Portfolio) */}
      {activeCategoryType === "makeup" && (
        <AdminMakeupFormModal
          isOpen={true}
          isVendor={true}
          initialData={editingItem}
          initialLocation={editingItem ? null : pendingLocation}
          onClose={closeModal}
          onSaved={() => {
            closeModal();
            load();
          }}
        />
      )}

      {/* 8. Pandit & Vedic Rituals Form Modal (Vivah Vidhi, Havans & Samagri) */}
      {activeCategoryType === "pandit" && (
        <AdminPanditFormModal
          isOpen={true}
          isVendor={true}
          initialData={editingItem}
          initialLocation={editingItem ? null : pendingLocation}
          onClose={closeModal}
          onSaved={() => {
            closeModal();
            load();
          }}
        />
      )}

      {/* 9. Music, Singers & Live Band Form Modal */}
      {activeCategoryType === "music-singer" && (
        <AdminMusicSingerFormModal
          isOpen={true}
          isVendor={true}
          initialData={editingItem}
          initialLocation={editingItem ? null : pendingLocation}
          onClose={closeModal}
          onSaved={() => {
            closeModal();
            load();
          }}
        />
      )}

      {/* 10. Generic Item Form Modal */}
      {activeCategoryType === "generic" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto"
          onClick={closeModal}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto p-6 md:p-8 relative border border-line"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={closeModal}
              className="absolute top-5 right-5 text-gray-400 hover:text-ink w-8 h-8 rounded-full flex items-center justify-center hover:bg-gray-100 transition-colors text-lg cursor-pointer"
            >
              ✕
            </button>
            <ItemForm
              key={editingItem?._id || "new"}
              initialData={editingItem}
              initialLocation={editingItem ? null : pendingLocation}
              categories={categories}
              onSaved={closeModal}
            />
          </div>
        </div>
      )}
    </div>
  );
}
