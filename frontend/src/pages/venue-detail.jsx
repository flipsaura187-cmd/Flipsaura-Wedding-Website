"use client";
import React, { useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useParams, useRouter } from "@/compat/navigation";
import Link from "@/compat/Link";
import api from "@/api/axios";
import { useDispatch, useSelector } from "react-redux";
import VenueOverviewSection, { VenueFacilitiesCard } from "@/components/VenueOverviewSection";
import VenueMenuSection from "@/components/VenueMenuSection";
import VenueServicesAccordion from "@/components/VenueServicesAccordion";
import VideoShowcaseSection from "@/components/VideoShowcaseSection";
import MusicAvailabilityCalendar from "@/components/MusicAvailabilityCalendar";
import WishlistButton from "@/components/WishlistButton";
import { fetchItemDetail, selectItemDetail } from "@/store/listingsSlice";
import { cldUrl } from "@/lib/cloudinary";
import { getVenueServiceGroups } from "@/lib/venueUtils";
import { computeHotelPaymentBreakdown } from "@/lib/hotelPaymentUtils";
import { CANONICAL_ORIGIN, usePageMeta } from "@/lib/usePageMeta";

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

  const [selectedVenueDate, setSelectedVenueDate] = useState("");
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [venuePaymentOption, setVenuePaymentOption] = useState("advance");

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

  const hasServiceGroups = useMemo(
    () => getVenueServiceGroups(venue).length > 0,
    [venue]
  );

  const rental = venue?.rentalPrice || venue?.price || 0;
  const vegPlate = venue?.pricePerPlateVeg || 0;
  const nonVegPlate = venue?.pricePerPlateNonVeg || 0;

  const venueSeoMeta = useMemo(() => {
    if (error && !venue) {
      return {
        title: "Venue Not Found | Beplanr",
        description: "The requested wedding venue could not be found on Beplanr.",
        noindex: true,
      };
    }
    if (!venue) return null;
    const cityLabel = [venue.locality, venue.city].filter(Boolean).join(", ") || "Bihar";
    const canonical = `${CANONICAL_ORIGIN}/venue_details/${venue._id}`;
    const rawDesc = venue.about || venue.description || "";
    const description =
      rawDesc.trim().slice(0, 160) ||
      `Book ${venue.title} in ${cityLabel} on Beplanr. Compare verified guest capacity, venue spaces, veg/non-veg menus, and transparent wedding pricing.`;
    const firstImg = Array.isArray(venue.images) && venue.images[0] ? venue.images[0] : "";
    const ogImage = firstImg.startsWith("http")
      ? firstImg
      : firstImg.startsWith("/")
      ? `${CANONICAL_ORIGIN}${firstImg}`
      : `${CANONICAL_ORIGIN}/images/categories/venues.jpg`;
    const eventVenueSchema = {
      "@type": "EventVenue",
      name: venue.title,
      description,
      url: canonical,
      image: ogImage,
      address: {
        "@type": "PostalAddress",
        ...(venue.address ? { streetAddress: venue.address } : {}),
        ...(venue.city ? { addressLocality: venue.city } : {}),
        addressRegion: venue.state || "Bihar",
        addressCountry: "IN",
      },
    };
    if (rental > 0 || vegPlate > 0) {
      eventVenueSchema.offers = {
        "@type": "Offer",
        priceCurrency: "INR",
        price: rental > 0 ? rental : vegPlate,
      };
    }
    return {
      title: `${venue.title}${venue.city ? `, ${venue.city}` : ""} — Wedding Venue & Banquet | Beplanr`,
      description,
      canonical,
      ogImage,
      jsonLdId: "venue-detail-schema",
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: `${CANONICAL_ORIGIN}/` },
              { "@type": "ListItem", position: 2, name: "Venues", item: `${CANONICAL_ORIGIN}/categories/venues` },
              { "@type": "ListItem", position: 3, name: venue.title, item: canonical },
            ],
          },
          eventVenueSchema,
        ],
      },
    };
  }, [venue, error, rental, vegPlate]);

  usePageMeta(venueSeoMeta);

  const handleProceedToCheckout = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!venue?._id) return;

    const chosenPrice = rental > 0 ? rental : vegPlate > 0 ? vegPlate : 0;
    const chosenPackageKey = rental > 0 ? "rental" : vegPlate > 0 ? "veg_plate" : "";

    const query = new URLSearchParams({
      itemId: String(venue._id),
    });
    if (chosenPrice > 0) query.set("price", String(chosenPrice));
    if (chosenPackageKey) query.set("package", chosenPackageKey);
    if (selectedVenueDate) query.set("date", selectedVenueDate);
    if (venue?.hotelPaymentConfig?.mode === "advance") {
      query.set("paymentOption", venuePaymentOption);
    }

    router.push(`/checkout?${query.toString()}`);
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
    <div className="min-h-screen bg-slate-50/50 pb-28 lg:pb-20 w-full">
      {/* TOP BREADCRUMB */}
      <div className="bg-white border-b border-brand-100 w-full">
        <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 py-3 flex items-center gap-2 text-xs text-muted truncate">
          <Link href="/" className="hover:text-brand-600 transition">{t("common.home")}</Link>
          <span>/</span>
          <Link href="/venues" className="hover:text-brand-600 transition">{t("venueDetail.weddingVenues")}</Link>
          <span>/</span>
          <span className="text-brand-700 font-semibold truncate">{venue.title}</span>
        </div>
      </div>

      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 pt-6">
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
              className="p-2.5 rounded-2xl bg-white border border-brand-200 text-brand-700 hover:bg-brand-50 text-sm font-semibold shadow-sm hover:shadow-md transition-all cursor-pointer"
              title={t("venueDetail.shareVenue")}
            >
              📤
            </button>
          </div>
        </div>

        {/* ROW 1: COMPACT PHOTO GALLERY (LEFT) + OVERVIEW & ABOUT VENUE (RIGHT) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start mb-8">
          {/* Left (5 cols): Compact Photo Gallery + Location */}
          <div className="lg:col-span-5 space-y-4">
            <div className="relative aspect-[16/10] max-h-[320px] w-full rounded-2xl overflow-hidden bg-slate-100 border border-brand-100/90 ring-1 ring-brand-100/60 shadow-lg shadow-brand-900/10 group">
              <img
                src={cldUrl(images[activeImgIndex] || images[0], "f_auto,q_auto,w_900")}
                alt={venue.title}
                width={900}
                height={560}
                decoding="async"
                fetchPriority="high"
                className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-500"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = "/images/categories/venues.webp";
                }}
              />
              <div className="absolute bottom-3 left-3 bg-ink/75 backdrop-blur-xs text-white text-[11px] px-2.5 py-1 rounded-lg font-medium shadow-md">
                {venue.title} • {t("common.photoOf", { current: activeImgIndex + 1, total: images.length })}
              </div>
            </div>

            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImgIndex(idx)}
                    className={`relative rounded-xl overflow-hidden border-2 shrink-0 h-14 w-20 transition-all cursor-pointer ${
                      idx === activeImgIndex
                        ? "border-brand-600 shadow-md ring-2 ring-brand-400/30"
                        : "border-transparent opacity-75 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={cldUrl(img, "f_auto,q_auto,w_200")}
                      alt={t("venueDetail.extras.thumbnailAlt", { index: idx + 1 })}
                      width={80}
                      height={56}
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
            )}

            {/* Compact Location Card */}
            <div className="bg-white p-4 rounded-2xl border border-brand-100/90 shadow-md shadow-brand-500/5 hover:shadow-lg transition-shadow space-y-1">
              <h3 className="font-serif text-sm font-bold text-ink flex items-center gap-1.5">
                <span>📍</span> {t("venueDetail.location.title")}
              </h3>
              <p className="text-xs text-ink/85 leading-relaxed">
                {venue.address || t("venueDetail.location.mainRoadFallback")} •{" "}
                {venue.locality ? `${venue.locality}, ` : ""}
                {venue.city || "Aurangabad"}, {venue.state || "Bihar"}
                {venue.pincode ? ` - ${venue.pincode}` : ""}
              </p>
            </div>

            {/* Facilities & Wedding Policies (moved under Location & Address) */}
            <VenueFacilitiesCard item={venue} />

            {/* About Venue (moved to Left Column below Facilities with graceful truncation) */}
            {(venue.description || venue.about) && (() => {
              const aboutText = String(venue.description || venue.about || "").trim();
              const isLongAbout = aboutText.length > 260;

              return (
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-brand-100/90 shadow-md shadow-brand-500/5 hover:shadow-lg transition-shadow space-y-2">
                  <h3 className="font-serif text-sm sm:text-base font-bold text-ink flex items-center gap-2">
                    <span>🏛️</span> {t("venueDetail.aboutVenue", { title: venue.title })}
                  </h3>
                  <p
                    className={`text-ink/80 text-xs sm:text-sm leading-relaxed whitespace-pre-line break-words ${
                      isLongAbout && !aboutExpanded ? "line-clamp-5" : ""
                    }`}
                  >
                    {aboutText}
                  </p>
                  {isLongAbout && (
                    <button
                      type="button"
                      onClick={() => setAboutExpanded((prev) => !prev)}
                      className="text-xs font-bold text-brand-700 hover:underline cursor-pointer"
                    >
                      {aboutExpanded ? t("venueOverview.showLess") : t("venueOverview.readMore")}
                    </button>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Right (7 cols): Venue Guests, Area, & Menu */}
          <div className="lg:col-span-7 space-y-4">
            <VenueOverviewSection item={venue} showFeatures={false} />

            {/* FOOD & CATERING MENU (VEG & NON-VEG) */}
            <VenueMenuSection venue={venue} />
          </div>
        </div>

        {/* ROW 2: COLLAPSIBLE SERVICE CATEGORIES (LEFT) + AVAILABILITY CALENDAR & VIDEOS (RIGHT) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start mb-8">
          {hasServiceGroups && (
            <div className="lg:col-span-6">
              <VenueServicesAccordion venue={venue} />
            </div>
          )}

          <div
            className={`${
              hasServiceGroups ? "lg:col-span-6" : "lg:col-span-12 max-w-4xl mx-auto w-full"
            } space-y-6 empty:hidden`}
          >
            {venue?._id && (
              <div id="venue-availability-calendar" className="scroll-mt-24 rounded-2xl shadow-md shadow-purple-500/8 hover:shadow-lg transition-shadow">
                <MusicAvailabilityCalendar
                  itemId={venue._id}
                  endpoint={`/api/items/${venue._id}/schedule`}
                  mode="customer"
                  compact={true}
                  selectedDate={selectedVenueDate}
                  onSelectDate={(d) => setSelectedVenueDate(d || "")}
                  initialAvailability={venue.scheduleAvailability || null}
                />
              </div>
            )}

            <VideoShowcaseSection
              videos={venue.videos}
              title={t("venueDetail.extras.videosTitle")}
              subtitle={t("venueDetail.extras.videosSubtitle")}
            />
          </div>
        </div>

        {/* ROW 3: PROMINENT BOOK NOW CTA CENTERED AT BOTTOM (Desktop & Tablet) */}
        {(() => {
          const baseVenueTariff = rental > 0 ? rental : vegPlate > 0 ? vegPlate : 0;
          const isVenueAdvance =
            venue?.hotelPaymentConfig?.mode === "advance" && baseVenueTariff > 0;
          const advOnly = isVenueAdvance
            ? computeHotelPaymentBreakdown({
                hotelPaymentConfig: venue.hotelPaymentConfig,
                totalAmount: baseVenueTariff,
                paymentOption: "advance",
              })
            : null;
          const showVenueSplit = Boolean(advOnly && advOnly.remainingAmount > 0);
          return (
            <div className="hidden lg:flex flex-col items-center gap-3 pt-2">
              {showVenueSplit && (
                <div className="w-full max-w-xl p-4 rounded-2xl bg-amber-50/75 border border-amber-200 space-y-2.5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-bold text-amber-900">
                    <span>Venue Payment Policy: Advance + Remaining Balance</span>
                    <span>Total: ₹{baseVenueTariff.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setVenuePaymentOption("advance")}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        venuePaymentOption !== "full"
                          ? "border-brand-600 bg-white ring-1 ring-brand-500 shadow-xs"
                          : "border-amber-200 bg-white/70 hover:bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold text-ink">
                        <span>Pay Advance Now</span>
                        <span className="text-brand-700">₹{advOnly.advanceAmount.toLocaleString("en-IN")}</span>
                      </div>
                      <div className="text-[11px] text-muted mt-0.5">
                        Remaining ₹{advOnly.remainingAmount.toLocaleString("en-IN")} at venue / later
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setVenuePaymentOption("full")}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        venuePaymentOption === "full"
                          ? "border-brand-600 bg-white ring-1 ring-brand-500 shadow-xs"
                          : "border-amber-200 bg-white/70 hover:bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold text-ink">
                        <span>Pay 100% Full</span>
                        <span className="text-emerald-700">₹{baseVenueTariff.toLocaleString("en-IN")}</span>
                      </div>
                      <div className="text-[11px] text-muted mt-0.5">Nothing due later</div>
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleProceedToCheckout}
                className="min-w-[300px] px-12 py-4 rounded-2xl bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 text-white font-bold text-base shadow-xl shadow-brand-600/30 hover:shadow-2xl hover:shadow-brand-600/35 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2.5 cursor-pointer transform active:scale-98"
              >
                <span>
                  {showVenueSplit && venuePaymentOption !== "full"
                    ? `${t("product.mobileBar.bookNow")} (Advance ₹${advOnly.advanceAmount.toLocaleString("en-IN")})`
                    : t("product.mobileBar.bookNow")}
                </span>
              </button>
              {selectedVenueDate && (
                <span className="text-xs font-semibold text-purple-800 bg-purple-50 border border-purple-200 px-3 py-1 rounded-full">
                  📅 {selectedVenueDate}
                </span>
              )}
            </div>
          );
        })()}

        {/* STICKY MOBILE / TABLET BOOKING BAR */}
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-brand-200 px-4 py-3 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted block truncate">
              {selectedVenueDate || t("venueDetail.sidebar.rentalTariff")}
            </span>
            <div className="text-base font-extrabold text-brand-700 truncate">
              {rental > 0 ? (
                <>
                  ₹{rental.toLocaleString("en-IN")}{" "}
                  <span className="text-[11px] font-normal text-muted">{t("common.perDay")}</span>
                </>
              ) : (
                t("common.priceOnRequest")
              )}
            </div>
            {venue?.hotelPaymentConfig?.mode === "advance" && (rental > 0 || vegPlate > 0) && (() => {
              const mBd = computeHotelPaymentBreakdown({
                hotelPaymentConfig: venue.hotelPaymentConfig,
                totalAmount: rental > 0 ? rental : vegPlate,
                paymentOption: "advance",
              });
              if (mBd.remainingAmount <= 0) return null;
              return (
                <span className="text-[10px] font-bold text-amber-800 block truncate">
                  Book with ₹{mBd.advanceAmount.toLocaleString("en-IN")} Advance
                </span>
              );
            })()}
          </div>

          <button
            type="button"
            onClick={handleProceedToCheckout}
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 text-white font-bold text-sm shadow-lg shadow-brand-500/25 transition-all shrink-0 cursor-pointer active:scale-98"
          >
            {t("product.mobileBar.bookNow")}
          </button>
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
                  className="group bg-white rounded-2xl border border-brand-100/90 overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all"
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

