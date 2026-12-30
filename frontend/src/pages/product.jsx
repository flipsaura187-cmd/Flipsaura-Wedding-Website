"use client";
import { useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import Link from "@/compat/Link";
import { useParams, useRouter } from "@/compat/navigation";
import { useDispatch, useSelector } from "react-redux";
import ServiceAmenities from "@/components/ServiceAmenities";
import HotelRoomsSection from "@/components/HotelRoomsSection";
import VenueOverviewSection from "@/components/VenueOverviewSection";
import PhotographyOverviewSection from "@/components/PhotographyOverviewSection";
import MehandiOverviewSection from "@/components/MehandiOverviewSection";
import HomeSetupOverviewSection from "@/components/HomeSetupOverviewSection";
import MusicSingerServicesSection from "@/components/MusicSingerServicesSection";
import CateringServicesSection from "@/components/CateringServicesSection";
import PlanningDecorOverviewSection from "@/components/PlanningDecorOverviewSection";
import VideoShowcaseSection from "@/components/VideoShowcaseSection";
import AddToCartButton from "@/components/AddToCartButton";
import WishlistButton from "@/components/WishlistButton";
import MusicAvailabilityCalendar from "@/components/MusicAvailabilityCalendar";
import api from "@/api/axios";
import { useAuth } from "@/context/AuthContext";
import { fetchItemDetail, selectItemDetail, selectItemDetailLoading } from "@/store/listingsSlice";
import { cldUrl } from "@/lib/cloudinary";
import { getDiscountSummary } from "@/lib/pricingUtils";
import { computeHotelPaymentBreakdown, isAdvancePaymentCategory } from "@/lib/hotelPaymentUtils";
import {
  filterAuthenticVendorImages,
  getCategoryPlaceholderMeta,
} from "@/lib/categoryFallback";
import { getUniqueVendorFallbackImage } from "@/lib/vendorFallbackImages";
import { CANONICAL_ORIGIN, usePageMeta } from "@/lib/usePageMeta";
import {
  Camera,
  Sparkles,
  Flower2,
  UtensilsCrossed,
  Car,
  Music,
  Building2,
  Flame,
  Home,
} from "lucide-react";

const DETAIL_PLACEHOLDER_ICON_MAP = {
  photography: Camera,
  mehndi: Sparkles,
  makeup: Sparkles,
  decor: Flower2,
  homesetup: Home,
  catering: UtensilsCrossed,
  transport: Car,
  music: Music,
  pandit: Flame,
  hotel: Building2,
  venue: Building2,
};

const WHATSAPP_ADMIN_PHONE = import.meta.env.VITE_WHATSAPP_ADMIN_PHONE || "916202442499";

export default function ProductPage() {
  const { t } = useTranslation("listings");
  const { id } = useParams();
  const router = useRouter();
  const dispatch = useDispatch();

  // ── Redux store: instant item from cache (0ms if already visited via list) ──
  const cachedItem = useSelector(selectItemDetail(id));
  const isItemLoading = useSelector(selectItemDetailLoading(id));

  const [item, setItem] = useState(() => cachedItem || null);
  const [reviews, setReviews] = useState([]);
  const [reviewsLoaded, setReviewsLoaded] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const [brokenGalleryUrls, setBrokenGalleryUrls] = useState(() => new Set());
  const [loading, setLoading] = useState(() => !cachedItem);
  const [showLightbox, setShowLightbox] = useState(false);

  const detailPlaceholderMeta = getCategoryPlaceholderMeta(item?.category);
  const usableGalleryImages = useMemo(() => {
    const authentic = filterAuthenticVendorImages(item?.images).filter(
      (u) => !brokenGalleryUrls.has(u)
    );
    if (authentic.length > 0) return authentic;
    const uniqueFallback = getUniqueVendorFallbackImage(item, {
      isPhotography: detailPlaceholderMeta.kind === "photography",
      isMehandi: detailPlaceholderMeta.kind === "mehndi",
    });
    return uniqueFallback ? [uniqueFallback] : [];
  }, [item, brokenGalleryUrls, detailPlaceholderMeta.kind]);
  const DetailPlaceholderIcon =
    DETAIL_PLACEHOLDER_ICON_MAP[detailPlaceholderMeta.kind] || Building2;

  useEffect(() => {
    setBrokenGalleryUrls(new Set());
  }, [id]);

  useEffect(() => {
    if (activeImage >= usableGalleryImages.length && usableGalleryImages.length > 0) {
      setActiveImage(0);
    }
  }, [activeImage, usableGalleryImages.length]);

  const itemCanonical = item?._id ? `${CANONICAL_ORIGIN}/product/${item._id}` : undefined;
  const itemCatName = item?.category?.name || "Wedding Service";
  const itemCatSlug = item?.category?.slug || "";
  const itemOgImage = usableGalleryImages[0] && /^https?:\/\//i.test(usableGalleryImages[0]) ? usableGalleryImages[0] : undefined;
  usePageMeta(
    item
      ? {
          title: `${item.title}${item.city ? ` in ${item.city}` : ""} — ${itemCatName} | Beplanr`,
          description:
            String(item.about || item.description || "").trim().slice(0, 160) ||
            `Book ${item.title} (${itemCatName})${item.city ? ` in ${item.city}, Bihar` : ""} on Beplanr with transparent packages and pricing.`,
          canonical: itemCanonical,
          ogImage: itemOgImage,
          jsonLdId: "product-schema",
          jsonLd: {
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "BreadcrumbList",
                itemListElement: [
                  { "@type": "ListItem", position: 1, name: "Home", item: `${CANONICAL_ORIGIN}/` },
                  ...(itemCatSlug
                    ? [
                        {
                          "@type": "ListItem",
                          position: 2,
                          name: itemCatName,
                          item: `${CANONICAL_ORIGIN}/categories/${encodeURIComponent(itemCatSlug)}`,
                        },
                      ]
                    : []),
                  {
                    "@type": "ListItem",
                    position: itemCatSlug ? 3 : 2,
                    name: item.title,
                    item: itemCanonical,
                  },
                ],
              },
              {
                "@type": "Service",
                name: item.title,
                serviceType: itemCatName,
                url: itemCanonical,
                ...(item.city ? { areaServed: `${item.city}, Bihar, India` } : {}),
                ...(itemOgImage ? { image: itemOgImage } : {}),
                ...(Number(item.price) > 0
                  ? {
                      offers: {
                        "@type": "Offer",
                        priceCurrency: "INR",
                        price: Number(item.price),
                        availability: "https://schema.org/InStock",
                      },
                    }
                  : {}),
              },
            ],
          },
        }
      : null
  );
  const [isFooterVisible, setIsFooterVisible] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState(null);
  const [quoteForm, setQuoteForm] = useState({ name: "", phone: "", eventDate: "", notes: "" });
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [quoteSent, setQuoteSent] = useState(false);
  const [quoteError, setQuoteError] = useState("");
  const [selectedMusicDate, setSelectedMusicDate] = useState("");
  const [musicDateWarning, setMusicDateWarning] = useState("");
  const [productPaymentOption, setProductPaymentOption] = useState("advance");

  // Review form state
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const { user: authUser } = useAuth();
  const [fetchedUser, setFetchedUser] = useState(null);
  const user = authUser || fetchedUser;

  useEffect(() => {
    if (authUser) {
      setQuoteForm((prev) => ({
        ...prev,
        name: prev.name || authUser.name || "",
        phone: prev.phone || authUser.phone || "",
      }));
    }
  }, [authUser]);

  // ── Reset transient state on ID navigation & sync redux cachedItem ──────
  useEffect(() => {
    setActiveImage(0);
    setReviewsLoaded(false);
    setSelectedMusicDate("");
    setMusicDateWarning("");
  }, [id]);

  useEffect(() => {
    if (cachedItem && !item) {
      setItem(cachedItem);
      setLoading(false);
    }
  }, [cachedItem]);

  // ── Observe footer visibility so mobile sticky bar does not overlap Footer ─
  useEffect(() => {
    const footerEl = document.querySelector("footer");
    if (!footerEl) return;

    const observer = new IntersectionObserver(
      (entries) => {
        setIsFooterVisible(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.05 }
    );
    observer.observe(footerEl);
    return () => observer.disconnect();
  }, [loading, item]);

  // ── Lightbox Escape key closing ──────────────────────────────────────────
  useEffect(() => {
    if (!showLightbox) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setShowLightbox(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showLightbox]);

  // ── Fetch item + reviews + user in parallel ────────────────────────────
  useEffect(() => {
    if (!id) return;
    let active = true;

    (async () => {
      try {
        // Dispatch Redux thunk (fetches full detail whenever cache holds only a list summary)
        const result = await dispatch(fetchItemDetail(id));
        const fetchedItem = result?.payload?.item;

        const [reviewRes, userRes] = await Promise.all([
          api.get(`/api/reviews?itemId=${id}`).catch(() => ({ data: { ok: false } })),
          api.get("/api/auth/me").catch(() => ({ data: { ok: false } })),
        ]);

        if (active) {
          if (fetchedItem) {
            setItem(fetchedItem);
          }
          if (reviewRes.data?.ok) {
            setReviews(reviewRes.data.data?.reviews || reviewRes.data.reviews || []);
            setReviewsLoaded(true);
          }
          if (userRes.data?.ok) {
            const u = userRes.data.data?.user || userRes.data.user || null;
            setFetchedUser(u);
            if (u) {
              setQuoteForm((prev) => ({
                ...prev,
                name: prev.name || u.name || "",
                phone: prev.phone || u.phone || "",
              }));
            }
          }
        }
      } catch (err) {
        console.error("Product fetch error:", err);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [id, dispatch]);

  const isVerifiedVendor = useMemo(() => {
    return Boolean(
      item?.vendor?.vendorProfile?.verificationStatus === "approved" ||
      item?.vendor?.vendorProfile?.approved
    );
  }, [item]);

  const { displayRating, displayReviewsCount } = useMemo(() => {
    if (reviewsLoaded) {
      const count = reviews.length;
      const avg =
        count > 0
          ? Math.round(
            (reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / count) * 10
          ) / 10
          : 0;
      return { displayRating: avg, displayReviewsCount: count };
    }
    const fallbackCount = Number(item?.reviewsCount) || 0;
    const fallbackRating = fallbackCount > 0 ? Number(item?.rating) || 0 : 0;
    return { displayRating: fallbackRating, displayReviewsCount: fallbackCount };
  }, [reviewsLoaded, reviews, item]);

  // Compute resolved facilities for this item/service
  const facilitiesList = useMemo(() => {
    if (!item) return [];
    if (Array.isArray(item.resolvedFacilities) && item.resolvedFacilities.length > 0) {
      return item.resolvedFacilities;
    }
    if (Array.isArray(item.facilities) && item.facilities.length > 0) {
      return item.facilities;
    }
    if (Array.isArray(item.vendor?.vendorProfile?.facilities)) {
      const itemCatId = String(item.category?._id || item.category || "");
      const itemCatSlug = (item.category?.slug || "").toLowerCase().trim();
      const itemCatName = (item.category?.name || "").toLowerCase().trim();

      return item.vendor.vendorProfile.facilities.filter((f) => {
        const fCatId = String(f.category?._id || f.category || "");
        const fCatSlug = (f.category?.slug || "").toLowerCase().trim();
        const fCatName = (f.categoryName || f.category?.name || "").toLowerCase().trim();
        if (!fCatId && !fCatName && !fCatSlug) return true;
        if (itemCatId && fCatId === itemCatId) return true;
        if (itemCatSlug && fCatSlug === itemCatSlug) return true;
        if (itemCatName && fCatName && (itemCatName === fCatName || itemCatName.includes(fCatName) || fCatName.includes(itemCatName))) return true;
        return false;
      });
    }
    return [];
  }, [item]);

  const isHotel = useMemo(() => {
    if (!item) return false;
    const catSlug = (item.category?.slug || "").toLowerCase();
    const catName = (item.category?.name || "").toLowerCase();
    const servCat = (item.categoryService?.category || "").toLowerCase();
    const title = (item.title || "").toLowerCase();

    // Explicit hotel category or room presence
    if (
      catSlug === "hotels" ||
      catName.includes("hotel") ||
      servCat === "hotels" ||
      title.includes("hotel accommodation") ||
      (Array.isArray(item.rooms) && item.rooms.length > 0)
    ) {
      return true;
    }

    // If explicit non-hotel category (like venues, caterers, etc.), do not treat as hotel
    if (catSlug && catSlug !== "hotels") {
      return false;
    }

    return (
      title.includes("hotel") ||
      title.includes("resort") ||
      title.includes("inn")
    );
  }, [item]);

  const isVenue = useMemo(() => {
    if (!item) return false;
    const catSlug = (item.category?.slug || "").toLowerCase();
    const catName = (item.category?.name || "").toLowerCase();
    return catSlug === "venues" || catName.includes("venue") || Boolean(item.venueType);
  }, [item]);

  const isMusicSinger = useMemo(() => {
    if (!item) return false;
    const catSlug = (item.category?.slug || "").toLowerCase();
    const catName = (item.category?.name || "").toLowerCase();
    return (
      catSlug === "music-dance" ||
      catSlug === "orchestra-live-band" ||
      catSlug.includes("music") ||
      catSlug.includes("singer") ||
      catSlug.includes("orchestra") ||
      catSlug.includes("live-band") ||
      catName.includes("music") ||
      catName.includes("singer") ||
      catName.includes("orchestra") ||
      catName.includes("live band")
    );
  }, [item]);

  const isMakeup = useMemo(() => {
    if (!item) return false;
    const catSlug = (item.category?.slug || "").toLowerCase();
    const catName = (item.category?.name || "").toLowerCase();
    return catSlug.includes("makeup") || catName.includes("makeup");
  }, [item]);

  const isPandit = useMemo(() => {
    if (!item) return false;
    const catSlug = (item.category?.slug || "").toLowerCase();
    const catName = (item.category?.name || "").toLowerCase();
    return catSlug.includes("pandit") || catSlug.includes("priest") || catName.includes("pandit");
  }, [item]);

  const isPhotography = useMemo(() => {
    if (!item) return false;
    const catSlug = (item.category?.slug || "").toLowerCase();
    const catName = (item.category?.name || "").toLowerCase();
    if (isMusicSinger || isMakeup || isPandit) return false;
    return (
      catSlug === "photographer-videographer" ||
      catSlug === "photography" ||
      catName.includes("photograph") ||
      Boolean(item.photographyPackages?.basic?.price || item.photographyPackages?.standard?.price) ||
      (Array.isArray(item.albums) && item.albums.length > 0)
    );
  }, [item, isMusicSinger, isMakeup, isPandit]);

  const isMehandi = useMemo(() => {
    if (!item) return false;
    const catSlug = (item.category?.slug || "").toLowerCase();
    const catName = (item.category?.name || "").toLowerCase();
    return (
      catSlug.includes("mehndi") ||
      catSlug.includes("mehandi") ||
      catName.includes("mehndi") ||
      catName.includes("mehandi") ||
      Boolean(item.mehandiPackages?.basic?.price || item.mehandiPackages?.standard?.price)
    );
  }, [item]);

  const isHomeSetup = useMemo(() => {
    if (!item) return false;
    const catSlug = (item.category?.slug || "").toLowerCase();
    const catName = (item.category?.name || "").toLowerCase();
    return (
      catSlug.includes("home-setup") ||
      catName.includes("home setup") ||
      catName.includes("ghar setup")
    );
  }, [item]);

  const isCatering = useMemo(() => {
    if (!item) return false;
    const catSlug = (item.category?.slug || "").toLowerCase();
    const catName = (item.category?.name || "").toLowerCase();
    return (
      catSlug.includes("catering") ||
      catSlug.includes("food") ||
      catName.includes("catering") ||
      catName.includes("food")
    );
  }, [item]);

  const isPlanningDecor = useMemo(() => {
    if (!item) return false;
    const catSlug = (item.category?.slug || "").toLowerCase();
    const catName = (item.category?.name || "").toLowerCase();
    return (
      !catSlug.includes("virtual") &&
      (catSlug.includes("planning-decor") ||
        catSlug.includes("planning") ||
        catSlug.includes("decor") ||
        catName.includes("planning") ||
        catName.includes("decor"))
    );
  }, [item]);

  const cateringOptions = useMemo(() => {
    if (!item || !isCatering) return [];
    const opts = [];
    if (Number(item.pricePerPlateVeg) > 0) {
      opts.push({
        key: "veg_plate",
        label: t("detail.musicAndCatering.pureVegThaliLabel"),
        title: t("detail.musicAndCatering.pureVegThaliTitle"),
        price: Number(item.pricePerPlateVeg),
        unitLabel: t("detail.perPlateUnit"),
        deliverables: Array.isArray(item.vegMenu) ? item.vegMenu : [],
      });
    }
    if (Number(item.pricePerPlateNonVeg) > 0) {
      opts.push({
        key: "nonveg_plate",
        label: t("detail.musicAndCatering.nonVegThaliLabel"),
        title: t("detail.musicAndCatering.nonVegThaliTitle"),
        price: Number(item.pricePerPlateNonVeg),
        unitLabel: t("detail.perPlateUnit"),
        deliverables: Array.isArray(item.nonVegMenu) ? item.nonVegMenu : [],
      });
    }
    if (Number(item.thaliConfig?.fullPlatePrice) > 0) {
      opts.push({
        key: "full_plate",
        label: t("detail.musicAndCatering.fullPlateLabel"),
        title: item.thaliConfig?.fullPlateLabel || t("detail.musicAndCatering.fullFeastTitle"),
        price: Number(item.thaliConfig.fullPlatePrice),
        unitLabel: t("detail.musicAndCatering.perFullPlateUnit"),
        deliverables: Array.isArray(item.thaliConfig?.fullPlateMenu)
          ? item.thaliConfig.fullPlateMenu
          : [],
      });
    }
    if (item.startersConfig?.enabled && Number(item.startersConfig?.price) > 0) {
      opts.push({
        key: "starters",
        label: t("detail.musicAndCatering.startersLabel"),
        title: t("detail.musicAndCatering.startersTitle"),
        price: Number(item.startersConfig.price),
        unitLabel: t("detail.musicAndCatering.perGuestUnit"),
        deliverables: [
          ...(Array.isArray(item.startersConfig?.vegStarters) ? item.startersConfig.vegStarters : []),
          ...(Array.isArray(item.startersConfig?.nonVegStarters) ? item.startersConfig.nonVegStarters : []),
        ],
      });
    }
    return opts;
  }, [item, isCatering, t]);

  const servicePackageTiers = useMemo(() => {
    if (!item || (!isMakeup && !isPandit)) return [];
    const pkgs = item.photographyPackages;
    if (!pkgs) return [];
    return [
      { key: "basic", label: t("detail.tierBasic"), badgeClass: "bg-blue-50 text-blue-700 border-blue-200", data: pkgs.basic },
      { key: "standard", label: t("detail.tierStandard"), badgeClass: "bg-brand-50 text-brand-700 border-brand-200", data: pkgs.standard },
      { key: "premium", label: t("detail.tierPremium"), badgeClass: "bg-purple-50 text-purple-700 border-purple-200", data: pkgs.premium },
      { key: "luxury", label: t("detail.tierLuxury"), badgeClass: "bg-amber-50 text-amber-800 border-amber-200", data: pkgs.luxury },
    ].filter((p) => p.data && (Number(p.data.price) > 0 || p.data.deliverables?.length > 0));
  }, [item, isMakeup, isPandit, t]);

  // Pre-select default package (standard or first valid tier, or catering per-plate option)
  useEffect(() => {
    if (!item) return;
    const pkgs = item.photographyPackages || item.mehandiPackages;
    if (pkgs) {
      const list = [
        { key: "basic", label: t("detail.tierBasic"), data: pkgs.basic },
        { key: "standard", label: t("detail.tierStandard"), data: pkgs.standard },
        { key: "premium", label: t("detail.tierPremium"), data: pkgs.premium },
        { key: "luxury", label: t("detail.tierLuxury"), data: pkgs.luxury },
      ].filter((p) => p.data && (Number(p.data.price) > 0 || p.data.deliverables?.length > 0));

      if (list.length > 0) {
        const defaultPkg = list.find((p) => p.key === "standard") || list[0];
        setSelectedPackage({
          key: defaultPkg.key,
          label: defaultPkg.label,
          title: defaultPkg.data.title || t("detail.packageTitleFallback", { label: defaultPkg.label }),
          price: Number(defaultPkg.data.price) || 0,
          description: defaultPkg.data.description || "",
          deliverables: defaultPkg.data.deliverables || [],
        });
        return;
      }
    }

    if (cateringOptions.length > 0) {
      setSelectedPackage(cateringOptions[0]);
      return;
    }

    setSelectedPackage(null);
  }, [item, cateringOptions, t]);

  // Compute effective price based on package selection, base price, rentalPrice, or plate price
  const effectivePrice = useMemo(() => {
    if (selectedPackage && selectedPackage.price !== undefined && selectedPackage.price !== null && Number(selectedPackage.price) > 0) {
      return Number(selectedPackage.price);
    }
    return (
      Number(item?.price) ||
      Number(item?.rentalPrice) ||
      Number(item?.pricePerPlateVeg) ||
      Number(item?.pricePerPlateNonVeg) ||
      0
    );
  }, [selectedPackage, item]);

  const handleSelectMusicDate = (nextDate) => {
    setSelectedMusicDate(nextDate || "");
    setMusicDateWarning("");
    setQuoteForm((prev) => ({ ...prev, eventDate: nextDate || "" }));
  };

  const scrollToMusicCalendar = () => {
    const el = document.getElementById("music-availability-calendar");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const handleBookingClick = () => {
    if (isMusicSinger && !selectedMusicDate) {
      setMusicDateWarning(t("detail.musicAndCatering.selectDateWarning"));
      scrollToMusicCalendar();
      return;
    }
    let checkoutUrl = `/checkout?itemId=${item?._id}`;
    if (selectedMusicDate) {
      checkoutUrl += `&date=${encodeURIComponent(selectedMusicDate)}`;
    }
    if (selectedPackage && effectivePrice > 0) {
      checkoutUrl += `&price=${encodeURIComponent(effectivePrice)}`;
      checkoutUrl += `&package=${encodeURIComponent(selectedPackage.key)}`;
      checkoutUrl += `&packageName=${encodeURIComponent(selectedPackage.title || `${selectedPackage.label} Package`)}`;
    } else if (effectivePrice > 0) {
      checkoutUrl += `&price=${encodeURIComponent(effectivePrice)}`;
    }
    if (isAdvancePaymentCategory(item) && item?.hotelPaymentConfig?.mode === "advance") {
      checkoutUrl += `&paymentOption=${encodeURIComponent(productPaymentOption)}`;
    }
    if (!user) {
      const returnUrl = encodeURIComponent(checkoutUrl);
      router.push(`/login?next=${returnUrl}`);
    } else {
      router.push(checkoutUrl);
    }
  };

  const handleQuoteSubmit = async (e) => {
    e.preventDefault();
    setQuoteError("");
    setQuoteSent(false);
    if (!quoteForm.name.trim() || !quoteForm.phone.trim()) {
      setQuoteError(t("detail.quoteValidationError"));
      return;
    }
    setQuoteBusy(true);
    try {
      const { data } = await api.post("/api/enquiries", {
        item: item?._id,
        customerName: quoteForm.name.trim(),
        customerPhone: quoteForm.phone.trim(),
        customerEmail: user?.email || "",
        eventDate: quoteForm.eventDate,
        selectedPackage: selectedPackage?.title || "",
        notes: quoteForm.notes.trim(),
      });
      if (!data?.ok) throw new Error(data?.error || t("detail.quoteSendFailed"));
      setQuoteSent(true);
      setQuoteForm((prev) => ({ ...prev, eventDate: "", notes: "" }));
    } catch (err) {
      setQuoteError(err?.response?.data?.error || err.message || t("detail.quoteSendFailed"));
    } finally {
      setQuoteBusy(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!user) {
      router.push("/login?next=" + encodeURIComponent(window.location.pathname));
      return;
    }
    if (rating === 0) {
      setSubmitError(t("detail.reviewSelectRating"));
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    try {
      const { data } = await api.post("/api/reviews", { itemId: id, rating, comment });
      if (!data.ok) throw new Error(data.error || t("detail.reviewSubmitFailed"));
      // Refresh reviews
      const { data: reviewData } = await api.get(`/api/reviews?itemId=${id}`);
      if (reviewData.ok) setReviews(reviewData.data.reviews);
      // Reset form
      setRating(0);
      setComment("");
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-container mx-auto px-4 py-20 text-center">
        <div className="py-20 text-brand-600 font-semibold animate-pulse text-lg">
          {t("detail.loading")}
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="max-w-container mx-auto px-4 py-20 text-center">
        <div className="p-12 bg-brand-50 rounded-2xl border border-brand-100 text-muted text-lg">
          ✨ {t("detail.notFound")}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="py-8 md:py-12 bg-white w-full pb-24 lg:pb-12">
        <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12">
          {/* Breadcrumb */}
          <nav aria-label={t("detail.breadcrumbAria")} className="flex items-center gap-2 text-xs md:text-sm text-muted mb-8 flex-wrap">
            <Link href="/" className="hover:text-brand-600 transition-colors">
              {t("detail.home")}
            </Link>
            <span aria-hidden="true">›</span>
            {item.category?.slug ? (
              <Link
                href={`/categories/${item.category.slug}`}
                className="hover:text-brand-600 transition-colors"
              >
                {item.category?.name || t("detail.listings")}
              </Link>
            ) : (
              <span>{item.category?.name || t("detail.listings")}</span>
            )}
            <span aria-hidden="true">›</span>
            <span aria-current="page" className="font-semibold text-ink truncate max-w-xs">
              {item.title}
            </span>
          </nav>

          {isHotel ? (
            /* HOTEL VIEW: Room Priority Layout (Rooms first, Hotel overview below) */
            <>
              {/* Hotel Header Bar */}
              <div className="mb-8 p-5 sm:p-7 rounded-3xl bg-gradient-to-r from-brand-50/80 via-white to-ivory border border-brand-200/80 shadow-[0_12px_36px_-12px_rgba(184,36,107,0.16),0_4px_14px_-4px_rgba(15,23,42,0.06)] flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span className="text-xs font-semibold text-muted bg-white px-2.5 py-1 rounded-lg border border-brand-100 shadow-2xs">
                      📍 {item.city || t("detail.panIndia")}
                    </span>
                    <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 shadow-2xs">
                      ✓ {t("detail.verifiedHotelPartner")}
                    </span>
                    <span className="text-xs font-semibold text-brand-700 bg-brand-50 px-2.5 py-1 rounded-lg border border-brand-100 shadow-2xs">
                      🔒 {t("detail.directRoomReservation")}
                    </span>
                  </div>
                  <h1 className="font-serif text-3xl md:text-4xl font-bold text-ink leading-tight">
                    {item.title}
                  </h1>
                  <p className="text-xs md:text-sm text-muted mt-1 max-w-2xl">
                    {t("detail.hotelSubtitle")}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0 flex-wrap">
                  <a
                    href={`https://wa.me/${WHATSAPP_ADMIN_PHONE.replace(/[^\d]/g, "")}?text=${encodeURIComponent(
                      `Hello Beplanr! I am inquiring about room booking and tariffs for ${item?.title || "Hotel"}.`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2.5 px-4 rounded-xl text-emerald-800 font-semibold text-xs md:text-sm bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 shadow-sm hover:shadow-md inline-flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    💬 {t("detail.conciergeAssistance")}
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById("hotel-overview-section");
                      if (el) el.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="py-2.5 px-4 rounded-xl text-brand-700 font-semibold text-xs md:text-sm bg-white hover:bg-brand-50 border border-brand-200 shadow-sm hover:shadow-md inline-flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <span>🏨 {t("detail.hotelInfoAmenities")}</span>
                    <span>↓</span>
                  </button>
                </div>
              </div>

              {/* ROOMS PRIORITY: DIRECTLY VISIBLE FIRST AT TOP */}
              <div id="hotel-rooms-section">
                <HotelRoomsSection item={item} isTopPriority={true} />
              </div>

              {/* HOTEL OVERVIEW SECTION: MOVED DOWN BELOW ROOMS WITH SMALL IMAGE & SMALL DESCRIPTION BELOW IT */}
              <section id="hotel-overview-section" className="mt-14 p-5 sm:p-8 rounded-3xl bg-white border border-brand-100 shadow-[0_14px_38px_-14px_rgba(15,23,42,0.1)] scroll-mt-20">
                <div className="mb-6">
                  <span className="text-xs font-bold uppercase tracking-widest text-brand-600 mb-1 block">
                    {t("detail.propertyOverview")}
                  </span>
                  <h2 className="font-serif text-2xl md:text-3xl font-bold text-ink">
                    {t("detail.aboutTitle", { title: item.title })}
                  </h2>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-10 gap-8 items-start">
                  {/* Left Column (40%): Image, Thumbnails & Description */}
                  <div className="lg:col-span-4 w-full space-y-3">
                    <div
                      className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden border border-brand-100 bg-brand-50 shadow-sm cursor-zoom-in group"
                      onClick={() => setShowLightbox(true)}
                    >
                      {item.images?.[activeImage] ? (
                        <img
                          src={cldUrl(item.images[activeImage], "f_auto,q_auto,w_800")}
                          alt={item.title}
                          width={720}
                          height={450}
                          decoding="async"
                          fetchPriority="high"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-muted">
                          📸 {t("detail.noImage")}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowLightbox(true)}
                        aria-label={t("detail.expandHotelAria")}
                        className="absolute bottom-2.5 right-2.5 bg-white/90 backdrop-blur-sm px-2.5 py-1 rounded-lg text-xs font-semibold shadow group-hover:scale-105 transition-transform flex items-center gap-1 text-ink cursor-pointer"
                      >
                        <span>🔍</span> {t("detail.expandBtn")}
                      </button>
                    </div>

                    {/* Small Thumbnails */}
                    {item.images?.length > 1 && (
                      <div className="flex gap-2 overflow-x-auto py-1">
                        {item.images.map((src, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setActiveImage(i)}
                            className={`relative w-14 h-14 rounded-xl overflow-hidden border-2 transition-all shrink-0 ${i === activeImage
                              ? "border-brand-600 shadow-md scale-105"
                              : "border-transparent opacity-70 hover:opacity-100"
                              }`}
                          >
                            <img
                              src={cldUrl(src, "f_auto,q_auto,w_160")}
                              alt={t("detail.thumbnailAlt", { index: i + 1 })}
                              width={56}
                              height={56}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Small description below image */}
                    <div className="p-4 sm:p-5 bg-brand-50/70 rounded-2xl border border-brand-100 shadow-sm space-y-1.5">
                      <h4 className="font-serif font-bold text-ink text-sm">
                        {t("detail.propertyDescription")}
                      </h4>
                      <p className="text-muted text-xs sm:text-sm leading-relaxed whitespace-pre-line">
                        {item.description || item.about || t("detail.defaultHotelDesc")}
                      </p>
                    </div>
                  </div>

                  {/* Right Column (60%): Amenities, Vendor Info */}
                  <div className="lg:col-span-6 w-full min-w-0 space-y-6">
                    {/* Vendor / Business Details Card */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white rounded-2xl border border-brand-100 shadow-md shadow-brand-500/5">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-brand-50 border border-brand-100 flex items-center justify-center text-xl text-brand-700 shrink-0">
                          🏨
                        </div>
                        <div>
                          <h4 className="font-bold text-ink text-base">
                            {item.vendor?.vendorProfile?.businessName || item.vendor?.businessName || item.vendor?.name || item.title}
                          </h4>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                              ✓ {t("detail.verifiedHotelPartner")}
                            </span>
                            <span className="text-muted text-xs">•</span>
                            <span className="text-xs text-brand-700 font-medium">
                              {t("detail.directRoomBooking")}
                            </span>
                          </div>
                        </div>
                      </div>

                      <a
                        href={`https://wa.me/${WHATSAPP_ADMIN_PHONE.replace(/[^\d]/g, "")}?text=${encodeURIComponent(
                          `Hello Beplanr! I would like to book a stay at ${item?.title || "Hotel"}.`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-4 py-2.5 rounded-xl text-emerald-800 font-semibold text-xs sm:text-sm bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-all inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                      >
                        💬 {t("detail.chatWithConcierge")}
                      </a>
                    </div>


                    {/* Categorized Hotel Amenities & Facilities */}
                    <ServiceAmenities
                      facilities={facilitiesList}
                      categoryName={item.category?.name || t("detail.hotelsFallback")}
                    />
                  </div>
                </div>
              </section>
            </>
          ) : (
            /* NON-HOTEL VIEW: Standard Service Layout */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Gallery (Left: 7 cols) */}
              <div className="lg:col-span-7 space-y-4">
                <div className="relative w-full aspect-[4/3] max-h-[480px] rounded-2xl overflow-hidden border border-brand-100 bg-stone-100 shadow-sm group">
                  {usableGalleryImages[activeImage] ? (
                    <>
                      <img
                        src={cldUrl(usableGalleryImages[activeImage], "f_auto,q_auto,w_400")}
                        alt=""
                        aria-hidden="true"
                        decoding="async"
                        className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-30 pointer-events-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLightbox(true)}
                        aria-label={t("detail.viewFullPhotoAria", { current: activeImage + 1, total: usableGalleryImages.length, title: item.title })}
                        className="relative z-10 w-full h-full flex items-center justify-center cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                      >
                        <img
                          src={cldUrl(usableGalleryImages[activeImage], "f_auto,q_auto,w_1000")}
                          alt={item.title}
                          loading="eager"
                          decoding="sync"
                          fetchPriority="high"
                          onError={() => {
                            const failedUrl = usableGalleryImages[activeImage];
                            if (failedUrl) {
                              setBrokenGalleryUrls((prev) => {
                                const next = new Set(prev);
                                next.add(failedUrl);
                                return next;
                              });
                            }
                          }}
                          className="w-full h-full object-contain group-hover:scale-[1.02] transition-transform duration-500"
                        />
                      </button>
                    </>
                  ) : (
                    <div
                      data-testid="detail-neutral-placeholder"
                      className="w-full h-full flex flex-col items-center justify-center px-6 text-center bg-gradient-to-br from-[#FCF8F3] via-[#F9EFF2] to-[#F3E4E8]"
                    >
                      <div className="w-16 h-16 rounded-2xl bg-white/90 border border-brand-200/70 shadow-sm flex items-center justify-center text-brand-700 mb-3">
                        <DetailPlaceholderIcon className="w-8 h-8" aria-hidden="true" />
                      </div>
                      <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-brand-700">
                        {detailPlaceholderMeta.label}
                      </span>
                      <span className="text-xs sm:text-sm text-muted mt-1">
                        Portfolio photo coming soon
                      </span>
                    </div>
                  )}
                  {usableGalleryImages.length > 1 && (
                    <span className="absolute top-3 left-3 z-20 bg-black/65 backdrop-blur-sm text-white px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums">
                      {activeImage + 1} / {usableGalleryImages.length}
                    </span>
                  )}
                  {usableGalleryImages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowLightbox(true)}
                      aria-label={t("detail.expandGalleryAria")}
                      className="absolute bottom-3 right-3 z-20 bg-white/95 hover:bg-white backdrop-blur-sm px-3 py-1.5 rounded-xl text-xs font-semibold shadow-md group-hover:scale-105 transition-transform flex items-center gap-1.5 text-ink cursor-pointer"
                    >
                      <span>🔍</span> {t("detail.expandBtn")}
                    </button>
                  )}
                </div>

                {/* Thumbnails */}
                {usableGalleryImages.length > 1 && (
                  <div className="flex gap-3 overflow-x-auto py-2">
                    {usableGalleryImages.map((src, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setActiveImage(i)}
                        className={`relative w-20 h-20 rounded-xl overflow-hidden border-2 transition-all shrink-0 ${i === activeImage
                          ? "border-brand-600 shadow-md scale-105"
                          : "border-transparent opacity-70 hover:opacity-100"
                          }`}
                      >
                        <img
                          src={cldUrl(src, "f_auto,q_auto,w_200")}
                          alt={t("detail.thumbnailAlt", { index: i + 1 })}
                          width={80}
                          height={80}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}

                {/* Info Details below gallery on larger screens */}
                <div className="pt-6 space-y-6">
                  {isVenue && <VenueOverviewSection item={item} />}
                  {isPhotography && (
                    <PhotographyOverviewSection
                      item={item}
                      selectedPkgKey={selectedPackage?.key}
                      onSelectPackage={setSelectedPackage}
                    />
                  )}
                  {isMehandi && (
                    <MehandiOverviewSection
                      item={item}
                      selectedPkgKey={selectedPackage?.key}
                      onSelectPackage={setSelectedPackage}
                    />
                  )}
                  {isHomeSetup && <HomeSetupOverviewSection item={item} />}
                  {isMusicSinger && (
                    <>
                      <MusicSingerServicesSection
                        item={item}
                        selectedPkgKey={selectedPackage?.key}
                        onSelectPackage={setSelectedPackage}
                      />
                      <div id="music-availability-calendar" className="scroll-mt-24">
                        <MusicAvailabilityCalendar
                          itemId={item._id}
                          endpoint={`/api/items/${item._id}/schedule`}
                          mode="customer"
                          selectedDate={selectedMusicDate}
                          onSelectDate={handleSelectMusicDate}
                          initialAvailability={item.scheduleAvailability || item.musicAvailability || null}
                        />
                      </div>
                    </>
                  )}

                  {isCatering && (
                    <CateringServicesSection
                      item={item}
                      cateringOptions={cateringOptions}
                      selectedPkgKey={selectedPackage?.key}
                      onSelectPackage={setSelectedPackage}
                    />
                  )}

                  {isPlanningDecor && (
                    <PlanningDecorOverviewSection item={item} />
                  )}

                  {(isMakeup || isPandit) && servicePackageTiers.length > 0 && (
                    <section className="space-y-4 pt-2" data-testid="service-package-tiers">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-bold uppercase tracking-widest text-brand-700 block">
                            {isMakeup ? "💄" : "🪔"} {servicePackageTiers.length} {servicePackageTiers.length === 1 ? "Package" : "Package Tiers"}
                          </span>
                          <h3 className="font-serif text-2xl font-bold text-ink">
                            {t("detail.choosePackage", { defaultValue: "Available Packages" })}
                          </h3>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {servicePackageTiers.map(({ key, label, badgeClass, data }) => {
                          const isSelected = selectedPackage?.key === key;
                          const selectThis = () =>
                            setSelectedPackage({
                              key,
                              label,
                              title: data.title || t("detail.packageTitleFallback", { label }),
                              price: Number(data.price) || 0,
                              description: data.description || "",
                              deliverables: data.deliverables || [],
                            });

                          return (
                            <div
                              key={key}
                              onClick={selectThis}
                              className={`p-5 rounded-2xl border bg-white shadow-xs transition-all cursor-pointer relative flex flex-col justify-between ${
                                isSelected
                                  ? "border-brand-600 ring-2 ring-brand-600 shadow-md bg-brand-50/10"
                                  : "border-brand-100 hover:border-brand-300 hover:shadow"
                              }`}
                            >
                              <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider border ${badgeClass}`}>
                                    {label}
                                  </span>
                                  {isSelected && (
                                    <span className="text-[11px] font-bold text-brand-700 bg-brand-100/80 border border-brand-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                                      <span>✓</span> {t("common.selected", { defaultValue: "Selected" })}
                                    </span>
                                  )}
                                </div>

                                <div>
                                  <h4 className="font-serif font-bold text-lg text-ink">
                                    {data.title || t("detail.packageTitleFallback", { label })}
                                  </h4>
                                  {data.description && (
                                    <p className="text-xs text-muted mt-1 leading-relaxed">
                                      {data.description}
                                    </p>
                                  )}
                                </div>

                                <div className="pt-2 border-t border-brand-50">
                                  <div className="flex items-baseline gap-1.5">
                                    <span className="text-2xl font-bold text-brand-700">
                                      {Number(data.price) > 0
                                        ? `₹${Number(data.price).toLocaleString("en-IN")}`
                                        : t("common.priceOnRequest", { defaultValue: "Price on request" })}
                                    </span>
                                    {Number(data.price) > 0 && (
                                      <span className="text-xs text-muted font-normal">
                                        {t("detail.planPriceAllInclusive")}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {Array.isArray(data.deliverables) && data.deliverables.length > 0 && (
                                  <div className="pt-2 space-y-1.5">
                                    {data.deliverables.map((dItem, dIdx) => (
                                      <div key={dIdx} className="text-xs text-ink/80 flex items-start gap-2">
                                        <span className="text-brand-600 font-bold mt-0.5">✓</span>
                                        <span>{dItem}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>

                              <div className="pt-4 mt-4 border-t border-brand-50">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    selectThis();
                                  }}
                                  className={`w-full py-2.5 px-3 rounded-xl text-center text-xs font-bold transition-all cursor-pointer ${
                                    isSelected
                                      ? "bg-brand-600 text-white shadow-sm ring-2 ring-brand-600"
                                      : "bg-brand-50 text-brand-700 border border-brand-200 hover:bg-brand-100"
                                  }`}
                                >
                                  {isSelected
                                    ? `✓ ${t("common.selected", { defaultValue: "Selected" })}`
                                    : t("detail.selectPackage", { defaultValue: "Select Package" })}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {!isHomeSetup && !isVenue && !isCatering && !isMusicSinger && !isPlanningDecor && !isPhotography && (item.mainCategories?.length > 0 || item.subcategories?.length > 0) && (
                    <section className="p-5 rounded-2xl border border-brand-100 bg-brand-50/40 space-y-3">
                      <h3 className="font-serif text-lg font-bold text-ink">
                        {t("detail.servicesSpecializations")}
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {(item.mainCategories || []).map((cat, idx) => (
                          <span key={`mc-${idx}`} className="text-xs font-semibold px-3 py-1 rounded-full bg-brand-100 text-brand-800 border border-brand-200">
                            {cat}
                          </span>
                        ))}
                        {(item.subcategories || []).map((sub, idx) => (
                          <span key={`sc-${idx}`} className="text-xs font-medium px-3 py-1 rounded-full bg-white text-ink border border-brand-100">
                            ✓ {sub}
                          </span>
                        ))}
                      </div>
                    </section>
                  )}

                  {!isMusicSinger && !isPlanningDecor && (item.description || item.about) && (
                    <div className="space-y-2">
                      <h3 className="font-serif text-xl font-bold text-ink">
                        {t("detail.aboutThisService")}
                      </h3>
                      {item.about && (
                        <p className="text-muted text-sm md:text-base leading-relaxed whitespace-pre-line">
                          {item.about}
                        </p>
                      )}
                      {item.description && item.description.trim() !== (item.about || "").trim() && (
                        <p className="text-muted text-sm md:text-base leading-relaxed whitespace-pre-line">
                          {item.description}
                        </p>
                      )}
                    </div>
                  )}


                  {/* Categorized Amenities & Facilities */}
                  <ServiceAmenities
                    facilities={facilitiesList}
                    categoryName={item.category?.name || t("detail.serviceFallback")}
                  />

                  {/* Event Videos & Walkthroughs (for Planning & Decor, Catering, Venues, Makeup, Pandit, etc.) */}
                  {!isMusicSinger && !isPhotography && !isMehandi && (
                    <VideoShowcaseSection
                      videos={item.videos}
                      title={
                        isCatering
                          ? t("detail.musicAndCatering.cateringVideosTitle")
                          : isVenue
                            ? t("detail.musicAndCatering.venueVideosTitle")
                            : t("detail.musicAndCatering.defaultVideosTitle")
                      }
                    />
                  )}

                  {/* Live Availability Schedule for all non-music categories */}
                  {!isMusicSinger && item?._id && (
                    <div id="music-availability-calendar" className="scroll-mt-24">
                      <MusicAvailabilityCalendar
                        itemId={item._id}
                        endpoint={`/api/items/${item._id}/schedule`}
                        mode="customer"
                        selectedDate={selectedMusicDate}
                        onSelectDate={handleSelectMusicDate}
                        initialAvailability={item.scheduleAvailability || null}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Sidebar Details & Booking (Right: 5 cols) */}
              <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
                <div className="bg-white p-6 sm:p-8 rounded-2xl border border-brand-100 shadow-xl shadow-brand-500/5 space-y-5">
                  <div>
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className="text-xs font-semibold text-muted bg-brand-50 px-2.5 py-1 rounded-lg">
                        📍 {item.city || t("detail.panIndia")}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-700 font-bold text-xs rounded-lg border border-amber-200/60">
                        {displayReviewsCount > 0 && displayRating > 0 ? (
                          <>★ {displayRating.toFixed(1)} ({displayReviewsCount})</>
                        ) : (
                          <>★ {t("detail.newNoReviews")}</>
                        )}
                      </span>
                      {(item.guestCapacity > 0 || item.capacity > 0) && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-brand-50 text-brand-800 font-semibold text-xs rounded-lg border border-brand-200/60">
                          👥{" "}
                          {isCatering
                            ? t("detail.musicAndCatering.minGuestsBadge", { count: item.guestCapacity || item.capacity })
                            : t("detail.musicAndCatering.guestsBadge", { count: item.guestCapacity || item.capacity })}
                        </span>
                      )}
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <h1 className="font-serif text-2xl md:text-3xl font-bold text-ink leading-snug">
                        {item.title}
                      </h1>
                      <WishlistButton itemId={item._id} variant="pill" className="shrink-0 mt-1" />
                    </div>
                  </div>

                  {effectivePrice > 0 ? (
                    <div className="pt-2 border-t border-brand-50 space-y-2">
                      {(() => {
                        const discount = getDiscountSummary(item, effectivePrice);
                        return (
                          <>
                            <div className="flex items-baseline flex-wrap gap-2">
                              <span className="text-3xl font-bold text-brand-700">
                                ₹{effectivePrice.toLocaleString("en-IN")}
                              </span>
                              {discount.hasDiscount && (
                                <>
                                  <span className="text-base text-muted line-through font-medium">
                                    ₹{discount.mrp.toLocaleString("en-IN")}
                                  </span>
                                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-xs font-bold">
                                    {discount.percent}% OFF
                                  </span>
                                </>
                              )}
                              <span className="text-xs text-muted font-medium">
                                {selectedPackage?.unitLabel || (selectedPackage ? t("detail.planPriceAllInclusive") : t("detail.startingPrice"))}
                              </span>
                            </div>
                            {discount.hasDiscount && (
                              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                                <span>🏷️ You Save ₹{discount.savings.toLocaleString("en-IN")}</span>
                                <span>({discount.percent}% off on MRP ₹{discount.mrp.toLocaleString("en-IN")})</span>
                              </div>
                            )}
                          </>
                        );
                      })()}
                      {selectedPackage && (
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-brand-50 border border-brand-200 text-xs font-bold text-brand-700">
                          <span>✓ {t("detail.selectedPlanLabel")}</span>
                          <span>{selectedPackage.title || t("detail.packageTitleFallback", { label: selectedPackage.label })}</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-baseline gap-2 pt-2 border-t border-brand-50">
                      <span className="text-2xl font-bold text-brand-700">
                        {t("detail.priceOnRequest")}
                      </span>
                      <span className="text-xs text-muted font-medium">{t("detail.contactVendorPackages")}</span>
                    </div>
                  )}

                  {item.resolvedCategoryService?.priceRange && (
                    <p className="text-xs text-muted font-medium -mt-2">
                      {t("detail.pricingModelLabel")} <b className="text-ink font-semibold">{item.resolvedCategoryService.priceRange}</b>
                    </p>
                  )}

                  {item.resolvedCategoryService?.additionalServices?.length > 0 && (
                    <div className="pt-2">
                      <span className="text-xs font-bold text-ink uppercase tracking-wider block mb-1.5">
                        {t("detail.includedWithService")}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {item.resolvedCategoryService.additionalServices.map((inc, idx) => (
                          <span key={idx} className="text-xs px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium">
                            ✓ {inc}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {!isMusicSinger && item.about && (
                    <p className="text-muted text-sm leading-relaxed">
                      {item.about}
                    </p>
                  )}

                  {/* Vendor Chip */}
                  <div className="flex items-center gap-3 p-3.5 bg-brand-50/70 rounded-xl border border-brand-100">
                    <div className="w-10 h-10 rounded-full bg-brand-200/60 flex items-center justify-center text-lg text-brand-700 shrink-0">
                      👤
                    </div>
                    <div>
                      <h4 className="font-bold text-ink text-sm leading-tight">
                        {item.vendor?.vendorProfile?.businessName || item.vendor?.businessName || item.vendor?.name || t("detail.trustedPartner")}
                      </h4>
                      {isVerifiedVendor ? (
                        <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                          ✓ {t("detail.verifiedVendor")}
                        </span>
                      ) : (
                        <span className="text-xs text-brand-600 font-medium flex items-center gap-1">
                          📍 {t("detail.publicListing")}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Booking buttons or Price-on-Request Quote Form */}
                  <div className="space-y-3 pt-2">
                    <div
                      className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${selectedMusicDate
                          ? "bg-emerald-50/70 border-emerald-200 text-emerald-900"
                          : musicDateWarning
                            ? "bg-rose-50 border-rose-200 text-rose-800"
                            : "bg-purple-50/70 border-purple-200 text-purple-900"
                        }`}
                    >
                      <div className="min-w-0">
                        <span className="font-bold block">
                          {selectedMusicDate
                            ? `📅 ${t("detail.musicAndCatering.dateSelected", { date: selectedMusicDate })}`
                            : isMusicSinger
                              ? `📅 ${t("detail.musicAndCatering.performanceDateRequired")}`
                              : `📅 ${t("musicCalendar.customerTitle")}`}
                        </span>
                        <span className="text-[11px] opacity-90 block">
                          {musicDateWarning ||
                            (selectedMusicDate
                              ? t("detail.musicAndCatering.availableForBooking")
                              : isMusicSinger
                                ? t("detail.musicAndCatering.chooseGreenDate")
                                : t("musicCalendar.pickPrompt"))}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={scrollToMusicCalendar}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-purple-200 text-purple-800 font-bold text-[11px] hover:bg-purple-50 shrink-0 cursor-pointer"
                      >
                        {selectedMusicDate
                          ? t("detail.musicAndCatering.changeDateBtn")
                          : t("detail.musicAndCatering.pickDateBtn")}
                      </button>
                    </div>

                    {effectivePrice > 0 ? (() => {
                      const showAdvanceOptions =
                        isAdvancePaymentCategory(item) &&
                        item?.hotelPaymentConfig?.mode === "advance";
                      const advPreview = showAdvanceOptions
                        ? computeHotelPaymentBreakdown({
                            hotelPaymentConfig: item.hotelPaymentConfig,
                            totalAmount: effectivePrice,
                            paymentOption: "advance",
                          })
                        : null;
                      const activeBd = showAdvanceOptions
                        ? computeHotelPaymentBreakdown({
                            hotelPaymentConfig: item.hotelPaymentConfig,
                            totalAmount: effectivePrice,
                            paymentOption: productPaymentOption,
                          })
                        : null;
                      const hasSplit = Boolean(advPreview && advPreview.remainingAmount > 0);
                      return (
                      <div className="space-y-2.5">
                        {hasSplit && (
                          <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 space-y-2 text-xs">
                            <div className="font-bold text-amber-900">
                              Payment Option (Advance Available)
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => setProductPaymentOption("advance")}
                                className={`p-2 rounded-lg border text-left transition cursor-pointer ${
                                  productPaymentOption !== "full"
                                    ? "border-brand-600 bg-white ring-1 ring-brand-500 shadow-2xs"
                                    : "border-amber-200 bg-white/70"
                                }`}
                              >
                                <div className="font-bold text-ink flex items-center justify-between gap-1">
                                  <span>Advance</span>
                                  <span className="text-brand-700">₹{advPreview.advanceAmount.toLocaleString("en-IN")}</span>
                                </div>
                                <div className="text-[10px] text-muted mt-0.5">
                                  Rest ₹{advPreview.remainingAmount.toLocaleString("en-IN")} later
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => setProductPaymentOption("full")}
                                className={`p-2 rounded-lg border text-left transition cursor-pointer ${
                                  productPaymentOption === "full"
                                    ? "border-brand-600 bg-white ring-1 ring-brand-500 shadow-2xs"
                                    : "border-amber-200 bg-white/70"
                                }`}
                              >
                                <div className="font-bold text-ink flex items-center justify-between gap-1">
                                  <span>Full 100%</span>
                                  <span className="text-emerald-700">₹{effectivePrice.toLocaleString("en-IN")}</span>
                                </div>
                                <div className="text-[10px] text-muted mt-0.5">
                                  Nothing due later
                                </div>
                              </button>
                            </div>
                            {activeBd && activeBd.remainingAmount > 0 && (
                              <div className="flex justify-between items-center text-[11px] font-semibold text-amber-900 pt-1 border-t border-amber-200/70">
                                <span>Pay Now: ₹{activeBd.advanceAmount.toLocaleString("en-IN")}</span>
                                <span>Remaining: ₹{activeBd.remainingAmount.toLocaleString("en-IN")}</span>
                              </div>
                            )}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={handleBookingClick}
                          className="w-full py-3.5 px-4 rounded-xl text-white font-bold text-base bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 shadow-lg shadow-brand-500/25 transition-all cursor-pointer"
                        >
                          {user
                            ? hasSplit && activeBd && activeBd.remainingAmount > 0
                              ? `Book Now (Pay Advance ₹${activeBd.advanceAmount.toLocaleString("en-IN")})`
                              : selectedPackage
                              ? t("detail.confirmBookingPkg", {
                                plan: selectedPackage.label || t("detail.planFallback"),
                                price: effectivePrice.toLocaleString("en-IN"),
                                unit: selectedPackage.unitLabel || "",
                              })
                              : t("detail.confirmBooking")
                            : t("detail.loginToBook")}
                        </button>
                        <AddToCartButton
                          item={item}
                          packageKey={selectedPackage?.key || ""}
                          packageName={selectedPackage?.title || selectedPackage?.label || ""}
                          serviceDate={selectedMusicDate}
                          price={effectivePrice}
                        />
                      </div>
                      );
                    })() : (
                      <form onSubmit={handleQuoteSubmit} className="p-4 rounded-xl bg-brand-50/70 border border-brand-200 space-y-2.5">
                        <div className="text-xs font-bold uppercase tracking-wider text-brand-800">
                          {t("detail.requestCustomQuote")}
                        </div>
                        {quoteSent && (
                          <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                            ✓ {t("detail.quoteSentMsg")}
                          </div>
                        )}
                        {quoteError && (
                          <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                            {quoteError}
                          </div>
                        )}
                        <input
                          required
                          placeholder={t("detail.quoteNamePlaceholder")}
                          value={quoteForm.name}
                          onChange={(e) => setQuoteForm((p) => ({ ...p, name: e.target.value }))}
                          className="w-full px-3 py-2 rounded-lg border border-brand-200 bg-white text-xs text-ink"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            required
                            type="tel"
                            placeholder={t("detail.quotePhonePlaceholder")}
                            value={quoteForm.phone}
                            onChange={(e) => setQuoteForm((p) => ({ ...p, phone: e.target.value }))}
                            className="w-full px-3 py-2 rounded-lg border border-brand-200 bg-white text-xs text-ink"
                          />
                          {isMusicSinger ? (
                            <button
                              type="button"
                              onClick={scrollToMusicCalendar}
                              className="w-full px-3 py-2 rounded-lg border border-purple-200 bg-white text-xs text-left font-medium text-ink hover:bg-purple-50 cursor-pointer"
                            >
                              {quoteForm.eventDate
                                ? `📅 ${t("detail.musicAndCatering.dateAvailableOption", { date: quoteForm.eventDate })}`
                                : `📅 ${t("detail.musicAndCatering.selectAvailableDate")}`}
                            </button>
                          ) : (
                            <input
                              type="date"
                              value={quoteForm.eventDate}
                              onChange={(e) => setQuoteForm((p) => ({ ...p, eventDate: e.target.value }))}
                              className="w-full px-3 py-2 rounded-lg border border-brand-200 bg-white text-xs text-ink"
                            />
                          )}
                        </div>
                        <textarea
                          rows={2}
                          placeholder={t("detail.quoteNotesPlaceholder")}
                          value={quoteForm.notes}
                          onChange={(e) => setQuoteForm((p) => ({ ...p, notes: e.target.value }))}
                          className="w-full px-3 py-2 rounded-lg border border-brand-200 bg-white text-xs text-ink"
                        />
                        <button
                          type="submit"
                          disabled={quoteBusy}
                          className="w-full py-3 px-4 rounded-xl text-white font-bold text-sm bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 shadow-md disabled:opacity-50 cursor-pointer"
                        >
                          {quoteBusy ? t("detail.sendingRequest") : t("detail.requestFreeQuote")}
                        </button>
                      </form>
                    )}
                  </div>

                  <div className="text-center text-xs text-muted pt-2 border-t border-brand-50">
                    {isVerifiedVendor
                      ? t("detail.trustBadgeVerified")
                      : t("detail.trustBadgeRazorpay")}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Reviews Section */}
          <section className="mt-16 pt-12 border-t border-brand-100">
            <div className="max-w-3xl mb-10">
              <span className="text-xs font-bold uppercase tracking-widest text-brand-600 mb-1 block">
                {t("detail.feedbackEyebrow")}
              </span>
              <h2 className="font-serif text-2xl md:text-3xl font-bold text-ink">
                ❤️ {t("detail.realCouplesTitle")}
              </h2>
            </div>

            {/* Review Form Card */}
            <div className="bg-brand-50/60 p-6 sm:p-8 rounded-2xl border border-brand-100 mb-10 max-w-2xl">
              <h3 className="font-serif text-lg font-bold text-ink mb-4">{t("detail.shareExperience")}</h3>
              {user ? (
                <form onSubmit={handleSubmitReview} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-2">
                      {t("detail.yourRating")}
                    </label>
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          className={`w-10 h-10 rounded-xl text-xl flex items-center justify-center transition-all ${star <= rating
                            ? "bg-amber-400 text-white shadow"
                            : "bg-white text-slate-300 border border-brand-200 hover:border-amber-400"
                            }`}
                          onClick={() => setRating(star)}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1.5">
                      {t("detail.yourReview")}
                    </label>
                    <textarea
                      rows={3}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder={t("detail.reviewPlaceholder")}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  </div>

                  {submitError && (
                    <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
                      {submitError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-2.5 rounded-xl text-white font-bold text-sm bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 shadow-md shadow-brand-500/20 disabled:opacity-50 transition-all cursor-pointer"
                  >
                    {submitting ? t("detail.submittingReview") : t("detail.submitReview")}
                  </button>
                </form>
              ) : (
                <div className="p-4 bg-white rounded-xl border border-brand-200 text-sm text-muted flex items-center gap-2">
                  <span>🔐</span>
                  <span>
                    {t("detail.please")}{" "}
                    <button
                      onClick={() => router.push("/login?next=" + encodeURIComponent(window.location.pathname))}
                      className="text-brand-700 font-bold underline cursor-pointer"
                    >
                      {t("detail.logInLink")}
                    </button>{" "}
                    {t("detail.toLeaveReview")}
                  </span>
                </div>
              )}
            </div>

            {/* Existing Reviews */}
            {reviews.length === 0 ? (
              <div className="p-8 text-center bg-brand-50/40 rounded-2xl border border-brand-100 text-muted text-sm">
                ✨ {t("detail.noReviewsYet")}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {reviews.map((r) => (
                  <div
                    key={r._id}
                    className="bg-white p-6 rounded-2xl border border-brand-100 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow"
                  >
                    <div>
                      <div className="flex gap-1 text-amber-400 text-sm mb-3">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <span key={i} className={i < r.rating ? "text-amber-400" : "text-slate-200"}>
                            ★
                          </span>
                        ))}
                      </div>
                      <p className="text-muted italic text-sm leading-relaxed">
                        “{r.comment}”
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-brand-50 flex items-center gap-2 text-xs font-bold text-ink">
                      <span>👰</span>
                      <span>{r.name || t("detail.happyCouple")}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Mobile Sticky Booking Bar (Visible on < 1024px screens; retracts cleanly and becomes non-focusable when Footer enters view) */}
      {!isHotel && (
        <aside
          aria-label={t("detail.mobileBarAria")}
          aria-hidden={isFooterVisible ? "true" : "false"}
          inert={isFooterVisible}
          className={`lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-brand-200 px-4 py-2.5 shadow-2xl shadow-brand-900/20 flex items-center justify-between gap-3 transition-all duration-200 ${isFooterVisible
            ? "translate-y-full opacity-0 pointer-events-none invisible"
            : "translate-y-0 opacity-100 visible"
            }`}
        >
          <div className="min-w-0 flex-1">
            <span className="text-[10px] text-muted font-medium block truncate">
              {selectedPackage
                ? t("detail.mobilePlanLabel", {
                  plan: selectedPackage.title || t("detail.packageTitleFallback", { label: selectedPackage.label }),
                })
                : t("detail.startingTariff")}
            </span>
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-xl font-bold text-brand-700">
                {effectivePrice > 0 ? `₹${effectivePrice.toLocaleString("en-IN")}` : t("detail.onRequestShort")}
              </span>
              {(() => {
                const d = getDiscountSummary(item, effectivePrice);
                if (!d.hasDiscount) return null;
                return (
                  <>
                    <span className="text-xs text-muted line-through">
                      ₹{d.mrp.toLocaleString("en-IN")}
                    </span>
                    <span className="text-[10px] font-bold bg-emerald-600 text-white px-1.5 py-0.5 rounded">
                      {d.percent}% OFF
                    </span>
                  </>
                );
              })()}
              {selectedPackage && (
                <span className="text-[10px] text-brand-700 font-bold bg-brand-50 px-1.5 py-0.2 rounded border border-brand-200">
                  {selectedPackage.label}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              tabIndex={isFooterVisible ? -1 : undefined}
              onClick={handleBookingClick}
              className="py-2.5 px-4 rounded-xl text-white font-bold text-xs sm:text-sm bg-gradient-to-r from-brand-600 to-brand-700 shadow-md shadow-brand-500/25 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
            >
              {user ? t("detail.bookNowBtn") : t("detail.loginBookBtn")}
            </button>
          </div>
        </aside>
      )}

      {/* Lightbox Modal */}
      {showLightbox && usableGalleryImages[activeImage] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("detail.lightboxAria", { title: item.title })}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowLightbox(false)}
        >
          <div className="relative max-w-4xl max-h-[90vh] flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
            <img
              src={cldUrl(usableGalleryImages[activeImage], "f_auto,q_auto,w_1200")}
              alt={item.title}
              loading="lazy"
              decoding="async"
              className="max-h-[80vh] w-auto object-contain rounded-2xl shadow-2xl"
            />
            <button
              type="button"
              aria-label={t("detail.closeGalleryAria")}
              onClick={() => setShowLightbox(false)}
              className="absolute -top-12 right-0 text-white hover:text-brand-300 text-2xl font-bold p-2 cursor-pointer"
            >
              ✕
            </button>
            <div className="flex items-center gap-4 mt-4">
              {activeImage > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveImage((prev) => prev - 1)}
                  className="px-4 py-2 bg-white/20 hover:bg-white/30 text-white font-bold text-sm rounded-xl backdrop-blur-sm cursor-pointer"
                >
                  {t("detail.lightboxPrev")}
                </button>
              )}
              {usableGalleryImages.length > 1 && (
                <span className="text-xs font-semibold text-white/80 tabular-nums">
                  {activeImage + 1} / {usableGalleryImages.length}
                </span>
              )}
              {activeImage < usableGalleryImages.length - 1 && (
                <button
                  type="button"
                  onClick={() => setActiveImage((prev) => prev + 1)}
                  className="px-4 py-2 bg-white/20 hover:bg-white/30 text-white font-bold text-sm rounded-xl backdrop-blur-sm cursor-pointer"
                >
                  {t("detail.lightboxNext")}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
