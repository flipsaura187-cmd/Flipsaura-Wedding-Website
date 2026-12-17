"use client";
import React, { useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useParams, useRouter } from "@/compat/navigation";
import Link from "@/compat/Link";
import api from "@/api/axios";
import { useDispatch, useSelector } from "react-redux";
import VenueOverviewSection from "@/components/VenueOverviewSection";
import VideoShowcaseSection from "@/components/VideoShowcaseSection";
import AddToCartButton from "@/components/AddToCartButton";
import MusicAvailabilityCalendar from "@/components/MusicAvailabilityCalendar";
import WishlistButton from "@/components/WishlistButton";
import { CATALOGUE_GROUPS } from "@/constants/catalogue";
import { fetchItemDetail, selectItemDetail } from "@/store/listingsSlice";
import { cldUrl } from "@/lib/cloudinary";
import { getVenueCapacityStats } from "@/lib/venueUtils";
import { getDiscountSummary } from "@/lib/pricingUtils";

export default function VenueDetailPage() {
  const { t } = useTranslation("listings");
  const { id } = useParams();
  const router = useRouter();
  const dispatch = useDispatch();

  // ── Instant from Redux store (0ms if already loaded via venue list) ────
  const cachedVenue = useSelector(selectItemDetail(id));

  const [venue, setVenue] = useState(() => cachedVenue || null);
  const [loading, setLoading] = useState(() => !cachedVenue);
  const [error, setError] = useState("");
  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const [similarVenues, setSimilarVenues] = useState([]);

  // Inquiry modal / state
  const [inquiryName, setInquiryName] = useState("");
  const [inquiryPhone, setInquiryPhone] = useState("");
  const [inquiryDate, setInquiryDate] = useState("");
  const [selectedVenueDate, setSelectedVenueDate] = useState("");
  const [inquiryGuests, setInquiryGuests] = useState("");
  const [inquirySent, setInquirySent] = useState(false);

  // Sync redux state into local state
  useEffect(() => {
    if (cachedVenue && !venue) {
      setVenue(cachedVenue);
      setLoading(false);
    }
  }, [cachedVenue]);

  useEffect(() => {
    if (!id) return;
    let active = true;

    const fetchVenue = async () => {
      try {
        if (!cachedVenue) setLoading(true);
        setError("");

        // Dispatch Redux thunk (skips API if still fresh in store)
        const result = await dispatch(fetchItemDetail(id));
        const loadedVenue = result?.payload?.item;

        if (active && loadedVenue) {
          setVenue(loadedVenue);

          // Fetch similar venues
          try {
            const simRes = await api.get(`/api/items?category=venues&limit=4`);
            if (active && simRes.data?.ok) {
              const list = simRes.data.data.items || [];
              setSimilarVenues(list.filter((item) => String(item._id) !== String(id)).slice(0, 3));
            }
          } catch {
            // Ignore similar error
          }
        } else if (active && !loadedVenue && !cachedVenue) {
          setError(t("venueDetail.notFoundTitle"));
        }
      } catch (err) {
        console.error("Failed to load venue:", err);
        if (active) setError(err.response?.data?.error || t("venueDetail.loadFailed"));
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchVenue();
    return () => {
      active = false;
    };
  }, [id, dispatch]);

  const images = useMemo(() => {
    if (Array.isArray(venue?.images) && venue.images.length > 0) {
      return venue.images;
    }
    return ["/images/categories/venues.webp"];
  }, [venue]);

  const rental = venue?.rentalPrice || venue?.price || 0;
  const vegPlate = venue?.pricePerPlateVeg || 0;
  const nonVegPlate = venue?.pricePerPlateNonVeg || 0;
  const {
    guestCapacity: effectiveGuestCap,
    seating,
    floating,
    rooms,
    allSpaces,
    spacesWithCapacity,
  } = getVenueCapacityStats(venue);

  const WHATSAPP_ADMIN_PHONE =
    import.meta.env.VITE_WHATSAPP_ADMIN_PHONE || "916202442499";

  const handleSendWhatsAppInquiry = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const details = [];
    if (inquiryName.trim()) details.push(`Name: ${inquiryName.trim()}`);
    if (inquiryPhone.trim()) details.push(`Contact: ${inquiryPhone.trim()}`);
    if (inquiryDate) details.push(`Event Date: ${inquiryDate}`);
    if (inquiryGuests) details.push(`Expected Guests: ${inquiryGuests}`);

    const detailsText = details.length > 0 ? `\n${details.join("\n")}\n` : "\n";
    const msg = `Hello Beplanr! I am inquiring about ${venue?.title || "Venue"} (${venue?.locality ? `${venue.locality}, ` : ""}${venue?.city || ""}).${detailsText}Please assist with booking & best pricing.`;

    const cleanPhone = WHATSAPP_ADMIN_PHONE.replace(/[^\d]/g, "");
    window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`, "_blank");
    setInquirySent(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-surface flex flex-col items-center justify-center p-6">
        <div className="w-12 h-12 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin mb-4" />
        <p className="font-serif text-lg text-ink font-semibold animate-pulse">
          {t("venueDetail.loading")}
        </p>
      </div>
    );
  }

  if (error || !venue) {
    return (
      <div className="min-h-[70vh] bg-surface flex flex-col items-center justify-center p-6 text-center">
        <div className="text-5xl mb-4">🏛️</div>
        <h2 className="font-serif text-2xl font-bold text-ink mb-2">{t("venueDetail.notFoundTitle")}</h2>
        <p className="text-muted text-sm max-w-md mb-6">
          {error || t("venueDetail.notFoundDesc")}
        </p>
        <Link
          href="/venues"
          className="px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-md transition"
        >
          ← {t("venueDetail.browseAllVenues")}
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50 pb-20">
      {/* TOP BREADCRUMB */}
      <div className="bg-white border-b border-brand-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-2 text-xs text-muted truncate">
          <Link href="/" className="hover:text-brand-600 transition">{t("common.home")}</Link>
          <span>/</span>
          <Link href="/venues" className="hover:text-brand-600 transition">{t("venueDetail.weddingVenues")}</Link>
          <span>/</span>
          <span className="text-brand-700 font-semibold truncate">{venue.title}</span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        {/* HEADER SECTION */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-brand-50 text-brand-800 border border-brand-200 text-xs font-bold uppercase tracking-wider">
                🏛️ {venue.venueType || t("venueDetail.venueFallback")}
              </span>

              {venue.featured && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold uppercase tracking-wider">
                  ★ {t("common.featuredProperty")}
                </span>
              )}

              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold">
                ✓ {t("common.verifiedPartner")}
              </span>
            </div>

            <h1 className="font-serif text-2xl sm:text-4xl font-bold text-ink">
              {venue.title}
            </h1>

            <p className="text-sm text-muted flex items-center gap-1.5 mt-1.5">
              <span>📍</span>
              <span>
                {[venue.locality, venue.city, venue.state].filter(Boolean).join(", ") || t("venueDetail.extras.locationFallback")}
              </span>
              {venue.pincode && <span>- {venue.pincode}</span>}
            </p>
          </div>

          <div className="flex items-center gap-3 self-start md:self-end">
            <WishlistButton itemId={venue._id} variant="pill" />
            <button
              type="button"
              onClick={() => {
                if (navigator.share) {
                  navigator.share({
                    title: venue.title,
                    text: t("venueDetail.extras.shareText", { title: venue.title }),
                    url: window.location.href,
                  });
                } else {
                  navigator.clipboard.writeText(window.location.href);
                  alert(t("venueDetail.linkCopied"));
                }
              }}
              className="p-2.5 rounded-2xl bg-white border border-brand-200 text-brand-700 hover:bg-brand-50 text-sm font-semibold transition cursor-pointer"
              title={t("venueDetail.shareVenue")}
            >
              📤
            </button>
          </div>
        </div>

        {/* PHOTO GALLERY */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-8">
          {/* Main Large Image */}
          <div className="md:col-span-8 lg:col-span-9 aspect-[16/10] sm:aspect-[16/9] rounded-3xl overflow-hidden bg-slate-100 border border-brand-100 shadow-sm relative group">
            <img
              src={cldUrl(images[activeImgIndex] || images[0], "f_auto,q_auto,w_1000")}
              alt={venue.title}
              width={1000}
              height={563}
              decoding="async"
              fetchPriority="high"
              className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-500"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = "/images/categories/venues.webp";
              }}
            />
            <div className="absolute bottom-4 left-4 bg-ink/75 backdrop-blur-xs text-white text-xs px-3 py-1.5 rounded-xl font-medium shadow-md">
              {venue.title} • {t("common.photoOf", { current: activeImgIndex + 1, total: images.length })}
            </div>
          </div>

          {/* Thumbnail list */}
          <div className="md:col-span-4 lg:col-span-3 flex md:flex-col gap-2.5 overflow-x-auto md:overflow-y-auto max-h-[440px] pb-2 md:pb-0 scrollbar-thin">
            {images.map((img, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveImgIndex(idx)}
                className={`relative rounded-2xl overflow-hidden border-2 shrink-0 h-20 md:h-24 w-32 md:w-full transition-all cursor-pointer ${
                  idx === activeImgIndex
                    ? "border-brand-600 shadow-md ring-2 ring-brand-400/30 scale-102"
                    : "border-transparent opacity-75 hover:opacity-100"
                }`}
              >
                <img
                  src={cldUrl(img, "f_auto,q_auto,w_240")}
                  alt={t("venueDetail.extras.thumbnailAlt", { index: idx + 1 })}
                  width={240}
                  height={96}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/images/categories/venues.webp";
                  }}
                />
              </button>
            ))}
          </div>
        </div>

        {/* MAIN CONTENT + STICKY SIDEBAR */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT COLUMN: 8 COLS */}
          <div className="lg:col-span-8 space-y-8">
            {/* Rich Overview Section */}
            <VenueOverviewSection item={venue} />

            {/* DESCRIPTION & ABOUT */}
            {(venue.description || venue.about) && (
              <div className="bg-white p-6 sm:p-7 rounded-3xl border border-brand-100 shadow-xs space-y-3">
                <h3 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
                  <span>🏛️</span> {t("venueDetail.aboutVenue", { title: venue.title })}
                </h3>
                <p className="text-ink/80 text-sm sm:text-base leading-relaxed whitespace-pre-line">
                  {venue.description || venue.about}
                </p>
              </div>
            )}

            {/* EVENT SERVICES & CATALOGUE SETUPS (Only shown when vendor selected setups) */}
            {(() => {
              const configuredGroups = CATALOGUE_GROUPS.map((group) => {
                const customItemsForGroup = Array.isArray(venue.customSubcategoriesMap?.[group.name])
                  ? venue.customSubcategoriesMap[group.name]
                  : [];
                const allGroupKnown = [...group.subcategories, ...customItemsForGroup];
                const selectedInGroup = Array.from(
                  new Set((venue.subcategories || []).filter((sub) => allGroupKnown.includes(sub)))
                );
                const isCatIncluded =
                  (venue.mainCategories || []).includes(group.name) || selectedInGroup.length > 0;
                if (!isCatIncluded || selectedInGroup.length === 0) return null;
                return { group, selectedInGroup };
              }).filter(Boolean);

              if (configuredGroups.length === 0) return null;

              const totalConfiguredCount = configuredGroups.reduce(
                (acc, g) => acc + g.selectedInGroup.length,
                0
              );

              return (
                <div className="bg-white p-6 sm:p-7 rounded-3xl border border-brand-100 shadow-xs space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-brand-100 pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">🎪</span>
                        <h3 className="font-serif text-xl sm:text-2xl font-bold text-ink">
                          {t("venueDetail.catalogue.title")}
                        </h3>
                      </div>
                      <p className="text-xs sm:text-sm text-muted mt-1">
                        {t("venueDetail.extras.catalogueSubtitle")}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 self-start sm:self-auto">
                      <span className="px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold shrink-0">
                        ✓ {t("venueDetail.catalogue.setupsConfigured", { count: totalConfiguredCount })}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {configuredGroups.map(({ group, selectedInGroup }, groupIdx) => (
                      <div
                        key={group.key}
                        className="p-4 sm:p-5 rounded-2xl border bg-sand-50/40 border-brand-200 shadow-2xs transition-all"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-brand-100/60 pb-2.5">
                          <div className="flex items-center gap-2.5">
                            <span className="text-xl p-1.5 bg-white rounded-xl shadow-2xs border border-brand-100">
                              {group.icon}
                            </span>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="font-bold text-sm sm:text-base text-ink">
                                  {String.fromCharCode(65 + groupIdx)}. {group.name}
                                </h4>
                                <span className="text-[11px] px-2.5 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
                                  ✓ {t("venueDetail.catalogue.includedCount", { count: selectedInGroup.length })}
                                </span>
                              </div>
                              <p className="text-[11px] sm:text-xs text-muted mt-0.5">
                                {group.description}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-3">
                          {selectedInGroup.map((sub) => (
                            <div
                              key={sub}
                              className="flex items-center gap-2 p-2.5 rounded-xl bg-white border border-brand-200/80 text-xs font-semibold text-ink shadow-2xs"
                            >
                              <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
                                ✓
                              </span>
                              <span className="truncate">{sub}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* FOOD & CATERING MENU (VEG & NON-VEG) */}
            {(vegPlate > 0 ||
              nonVegPlate > 0 ||
              (Array.isArray(venue.vegMenu) && venue.vegMenu.length > 0) ||
              (Array.isArray(venue.nonVegMenu) && venue.nonVegMenu.length > 0) ||
              venue.vegMenuDescription ||
              venue.nonVegMenuDescription) && (() => {
              const showVegCard =
                vegPlate > 0 ||
                (Array.isArray(venue.vegMenu) && venue.vegMenu.length > 0) ||
                Boolean(venue.vegMenuDescription);
              const showNonVegCard =
                nonVegPlate > 0 ||
                (Array.isArray(venue.nonVegMenu) && venue.nonVegMenu.length > 0) ||
                Boolean(venue.nonVegMenuDescription);

              return (
              <div id="catering-menu" className="bg-white p-6 sm:p-7 rounded-3xl border border-brand-100 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-brand-100 pb-3">
                  <div>
                    <h3 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
                      <span>🍽️</span> {t("venueDetail.menu.title")}
                    </h3>
                    <p className="text-xs text-muted mt-0.5">
                      {t("venueDetail.menu.subtitle")}
                    </p>
                  </div>
                </div>

                <div className={`grid grid-cols-1 ${showVegCard && showNonVegCard ? "md:grid-cols-2" : ""} gap-5 pt-1`}>
                  {/* VEG MENU CARD */}
                  {showVegCard && (
                  <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50/70 to-white border border-emerald-200/90 space-y-3.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full bg-emerald-600 inline-block ring-2 ring-emerald-200"></span>
                        <h4 className="font-serif font-bold text-base text-emerald-950">
                          {t("venueDetail.menu.pureVegMenu")}
                        </h4>
                      </div>
                      {vegPlate > 0 && (
                        <span className="text-xs font-bold text-emerald-800 bg-emerald-100/80 px-2.5 py-1 rounded-full border border-emerald-200">
                          ₹{vegPlate.toLocaleString("en-IN")} {t("common.perPlate")}
                        </span>
                      )}
                    </div>

                    {venue.vegMenuDescription && (
                      <p className="text-xs text-emerald-900 bg-white/70 p-2.5 rounded-xl border border-emerald-100 italic">
                        "{venue.vegMenuDescription}"
                      </p>
                    )}

                    {Array.isArray(venue.vegMenu) && venue.vegMenu.length > 0 ? (
                      <div className="space-y-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-900/80 block">
                          {t("venueDetail.menu.includedDishes", { count: venue.vegMenu.length })}
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {venue.vegMenu.map((item, idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-2 p-2 rounded-xl bg-white border border-emerald-100 text-xs font-medium text-emerald-950 shadow-2xs"
                            >
                              <span className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] shrink-0 font-bold">
                                ✓
                              </span>
                              <span className="truncate">{item}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-muted italic">{t("venueDetail.menu.vegFallback")}</p>
                    )}
                  </div>
                  )}

                  {/* NON-VEG MENU CARD */}
                  {showNonVegCard && (
                  <div className="p-5 rounded-2xl bg-gradient-to-br from-rose-50/70 to-white border border-rose-200/90 space-y-3.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full bg-rose-600 inline-block ring-2 ring-rose-200"></span>
                        <h4 className="font-serif font-bold text-base text-rose-950">
                          {t("venueDetail.menu.nonVegMenu")}
                        </h4>
                      </div>
                      {nonVegPlate > 0 && (
                        <span className="text-xs font-bold text-rose-800 bg-rose-100/80 px-2.5 py-1 rounded-full border border-rose-200">
                          ₹{nonVegPlate.toLocaleString("en-IN")} {t("common.perPlate")}
                        </span>
                      )}
                    </div>

                    {venue.nonVegMenuDescription && (
                      <p className="text-xs text-rose-900 bg-white/70 p-2.5 rounded-xl border border-rose-100 italic">
                        "{venue.nonVegMenuDescription}"
                      </p>
                    )}

                    {Array.isArray(venue.nonVegMenu) && venue.nonVegMenu.length > 0 ? (
                      <div className="space-y-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-rose-900/80 block">
                          {t("venueDetail.menu.includedDishes", { count: venue.nonVegMenu.length })}
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {venue.nonVegMenu.map((item, idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-2 p-2 rounded-xl bg-white border border-rose-100 text-xs font-medium text-rose-950 shadow-2xs"
                            >
                              <span className="w-4 h-4 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center text-[10px] shrink-0 font-bold">
                                ✓
                              </span>
                              <span className="truncate">{item}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-muted italic">{t("venueDetail.menu.nonVegFallback")}</p>
                    )}
                  </div>
                  )}
                </div>
              </div>
              );
            })()}

            {/* VENUE VIDEOS & WALKTHROUGHS */}
            <VideoShowcaseSection
              videos={venue.videos}
              title={t("venueDetail.extras.videosTitle")}
              subtitle={t("venueDetail.extras.videosSubtitle")}
            />

            {/* LIVE AVAILABILITY CALENDAR */}
            {venue?._id && (
              <div id="venue-availability-calendar" className="scroll-mt-24">
                <MusicAvailabilityCalendar
                  itemId={venue._id}
                  endpoint={`/api/items/${venue._id}/schedule`}
                  mode="customer"
                  selectedDate={selectedVenueDate}
                  onSelectDate={(d) => {
                    setSelectedVenueDate(d || "");
                    if (d) setInquiryDate(d);
                  }}
                  initialAvailability={venue.scheduleAvailability || null}
                />
              </div>
            )}

            {/* LOCATION DETAILS */}
            <div className="bg-white p-6 sm:p-7 rounded-3xl border border-brand-100 shadow-xs space-y-3">
              <h3 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
                <span>📍</span> {t("venueDetail.location.title")}
              </h3>
              <p className="text-sm text-ink/90 font-medium">
                {venue.address || t("venueDetail.location.mainRoadFallback")}
                <br />
                {venue.locality ? `${venue.locality}, ` : ""}
                {venue.city || "Aurangabad"}, {venue.state || "Bihar"}
                {venue.pincode ? ` - ${venue.pincode}` : ""}
              </p>
            </div>
          </div>

          {/* RIGHT COLUMN: 4 COLS STICKY INQUIRY BOX */}
          <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
            <div className="bg-white p-6 rounded-3xl border border-brand-200 shadow-xl shadow-brand-500/5 space-y-5">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted block">
                  {t("venueDetail.sidebar.rentalTariff")}
                </span>
                <div className="flex items-baseline flex-wrap gap-2 mt-1">
                  <span className="text-3xl font-extrabold text-brand-700">
                    {rental > 0 ? `₹${rental.toLocaleString("en-IN")}` : t("common.priceOnRequest")}
                  </span>
                  {(() => {
                    const discount = getDiscountSummary(venue, rental);
                    if (!discount.hasDiscount) return null;
                    return (
                      <>
                        <span className="text-base text-muted line-through font-medium">
                          ₹{discount.mrp.toLocaleString("en-IN")}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-xs font-bold">
                          {discount.percent}% OFF · Save ₹{discount.savings.toLocaleString("en-IN")}
                        </span>
                      </>
                    );
                  })()}
                  {rental > 0 && <span className="text-xs text-muted">{t("common.perDay")}</span>}
                </div>
              </div>

              {/* Capacity & Rooms Quick Summary */}
              {(effectiveGuestCap > 0 || seating > 0 || floating > 0 || rooms > 0 || allSpaces.length > 0) && (
                <div className="p-3.5 rounded-2xl bg-brand-50/40 border border-brand-100 space-y-2 text-xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-brand-900 block">
                    👥 {t("venueDetail.extras.capacitySpaceTitle")}
                  </span>
                  <div className="flex flex-wrap gap-1.5 font-semibold">
                    {effectiveGuestCap > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-white border border-brand-200 text-ink">
                        {t("venueDetail.extras.maxGuests", { count: effectiveGuestCap })}
                      </span>
                    )}
                    {seating > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-white border border-brand-200 text-ink">
                        🪑 {t("venueDetail.extras.seatingCap", { count: seating })}
                      </span>
                    )}
                    {floating > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-white border border-brand-200 text-brand-800">
                        👥 {t("venueDetail.extras.floatingCap", { count: floating })}
                      </span>
                    )}
                    {rooms > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-white border border-indigo-200 text-indigo-900">
                        🛏️ {t("venueDetail.extras.roomsCap", { count: rooms })}
                      </span>
                    )}
                  </div>
                  {spacesWithCapacity.length > 0 && (
                    <div className="pt-1.5 border-t border-brand-100 space-y-1 text-[11px] text-ink/80">
                      {spacesWithCapacity.map((det) => (
                        <div key={det.spaceId} className="flex items-center justify-between gap-2">
                          <span className="font-medium truncate">{det.areaName}</span>
                          <span className="font-bold text-brand-800 shrink-0">
                            {[
                              det.seating > 0 ? t("venueDetail.extras.seatShort", { count: det.seating }) : "",
                              det.floating > 0 ? t("venueDetail.extras.floatShort", { count: det.floating }) : "",
                            ]
                              .filter(Boolean)
                              .join(" / ")}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* PRIMARY BOOKING BUTTON AT TOP */}
              <div className="space-y-2.5">
                {(rental > 0 || vegPlate > 0) && (
                  <AddToCartButton
                    item={venue}
                    packageKey={rental > 0 ? "rental" : "veg_plate"}
                    packageName={rental > 0 ? t("venueDetail.extras.fullVenueRental") : t("venueDetail.extras.vegCateringPerPlate")}
                    serviceDate={selectedVenueDate}
                    price={rental > 0 ? rental : vegPlate}
                  />
                )}
                <button
                  type="button"
                  onClick={handleSendWhatsAppInquiry}
                  className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-lg shadow-emerald-700/20 hover:shadow-emerald-700/30 transition-all flex items-center justify-center gap-2 cursor-pointer transform active:scale-98"
                >
                  <span className="text-base">💬</span> {t("venueDetail.sidebar.inquireWhatsApp")}
                </button>
              </div>

              {inquirySent && (
                <p className="text-center text-xs font-semibold text-emerald-700 bg-emerald-50 py-2 rounded-xl border border-emerald-200">
                  ✓ {t("venueDetail.sidebar.whatsappOpened")}
                </p>
              )}

              {/* Plate Pricing preview */}
              {(vegPlate > 0 || nonVegPlate > 0) && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">
                      {t("venueDetail.sidebar.foodPackages")}
                    </span>
                    {((Array.isArray(venue.vegMenu) && venue.vegMenu.length > 0) ||
                      (Array.isArray(venue.nonVegMenu) && venue.nonVegMenu.length > 0)) && (
                      <a href="#catering-menu" className="text-[10px] font-bold text-brand-600 hover:underline">
                        {t("venueDetail.sidebar.viewMenuItems")}
                      </a>
                    )}
                  </div>
                  <div className="flex items-center justify-between font-bold gap-2 flex-wrap">
                    {vegPlate > 0 && (
                      <span className="text-emerald-800 flex items-center gap-1">
                        <span>🥦 {t("venueDetail.sidebar.vegLabel")}</span> ₹{vegPlate.toLocaleString("en-IN")}{t("common.perPlate")}
                      </span>
                    )}
                    {nonVegPlate > 0 && (
                      <span className="text-rose-800 flex items-center gap-1">
                        <span>🍗 {t("venueDetail.sidebar.nonVegLabel")}</span> ₹{nonVegPlate.toLocaleString("en-IN")}{t("common.perPlate")}
                      </span>
                    )}
                  </div>
                  {((Array.isArray(venue.vegMenu) && venue.vegMenu.length > 0) ||
                    (Array.isArray(venue.nonVegMenu) && venue.nonVegMenu.length > 0)) && (
                    <div className="text-[10px] text-muted flex items-center gap-2 pt-1 border-t border-slate-200/60 font-medium">
                      {Array.isArray(venue.vegMenu) && venue.vegMenu.length > 0 && (
                        <span>• {t("venueDetail.sidebar.vegDishesCount", { count: venue.vegMenu.length })}</span>
                      )}
                      {Array.isArray(venue.nonVegMenu) && venue.nonVegMenu.length > 0 && (
                        <span>• {t("venueDetail.sidebar.nonVegDishesCount", { count: venue.nonVegMenu.length })}</span>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* OPTIONAL QUICK INQUIRY DETAILS */}
              <div className="pt-2 border-t border-brand-100">
                <p className="text-[11px] font-semibold text-muted mb-2.5">
                  {t("venueDetail.sidebar.optionalPrompt")}
                </p>
                <form onSubmit={handleSendWhatsAppInquiry} className="space-y-3">
                  <div>
                    <label className="text-[11px] font-bold text-muted block mb-1">{t("venueDetail.sidebar.fullName")}</label>
                    <input
                      type="text"
                      value={inquiryName}
                      onChange={(e) => setInquiryName(e.target.value)}
                      placeholder={t("venueDetail.sidebar.fullNamePlaceholder")}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-muted block mb-1">{t("venueDetail.sidebar.whatsappPhone")}</label>
                    <input
                      type="tel"
                      value={inquiryPhone}
                      onChange={(e) => setInquiryPhone(e.target.value)}
                      placeholder={t("venueDetail.sidebar.phonePlaceholder")}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-bold text-muted block mb-1">{t("venueDetail.sidebar.eventDate")}</label>
                      <input
                        type="date"
                        value={inquiryDate}
                        onChange={(e) => setInquiryDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-brand-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-muted block mb-1">{t("venueDetail.sidebar.guests")}</label>
                      <input
                        type="number"
                        value={inquiryGuests}
                        onChange={(e) => setInquiryGuests(e.target.value)}
                        placeholder={t("venueDetail.sidebar.guestsPlaceholder")}
                        className="w-full px-3 py-2 rounded-xl border border-brand-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-ink/80 font-semibold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>💬</span> {t("venueDetail.sidebar.sendWhatsApp")}
                  </button>
                </form>
              </div>
            </div>

            {/* TRUST BADGE */}
            <div className="bg-brand-50/50 p-4 rounded-2xl border border-brand-100 text-xs text-ink/80 space-y-2">
              <div className="font-bold text-brand-900 flex items-center gap-1.5">
                <span>🛡️</span> {t("venueDetail.sidebar.guaranteeTitle")}
              </div>
              <p className="text-[11px] text-muted leading-relaxed">
                {t("venueDetail.sidebar.guaranteeDesc")}
              </p>
            </div>
          </div>
        </div>

        {/* SIMILAR VENUES */}
        {similarVenues.length > 0 && (
          <div className="mt-14 pt-10 border-t border-brand-100">
            <h3 className="font-serif text-2xl font-bold text-ink mb-6">
              {t("venueDetail.similar.title", { city: venue.city || "Bihar" })}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
              {similarVenues.map((sv) => (
                <Link
                  key={sv._id}
                  href={`/venue_details/${sv._id}`}
                  className="group bg-white rounded-2xl border border-brand-100 overflow-hidden shadow-xs hover:shadow-lg transition-all"
                >
                  <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                    <img
                      src={sv.images?.[0] ? cldUrl(sv.images[0], "f_auto,q_auto,w_600") : "/images/categories/venues.webp"}
                      alt={sv.title}
                      width={600}
                      height={375}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div className="p-4 space-y-1">
                    <p className="text-[10px] font-bold text-brand-600 uppercase tracking-wider">
                      {sv.venueType || t("venueDetail.similar.banquetHallFallback")}
                    </p>
                    <h4 className="font-serif font-bold text-base text-ink line-clamp-1 group-hover:text-brand-600 transition-colors">
                      {sv.title}
                    </h4>
                    <p className="text-xs text-muted truncate">📍 {sv.locality || sv.city || "Bihar"}</p>
                    <p className="text-sm font-bold text-brand-700 pt-1">
                      ₹{(sv.rentalPrice || sv.price || 0).toLocaleString("en-IN")} {t("common.perDay")}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

