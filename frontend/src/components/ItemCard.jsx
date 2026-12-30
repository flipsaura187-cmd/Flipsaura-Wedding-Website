import { useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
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
import Link from "@/compat/Link";
import { cldUrl } from "@/lib/cloudinary";
import AddToCartButton from "@/components/AddToCartButton";
import WishlistButton from "@/components/WishlistButton";
import { getVenueCapacityStats } from "@/lib/venueUtils";
import { getDiscountSummary } from "@/lib/pricingUtils";
import {
  filterAuthenticVendorImages,
  getCategoryPlaceholderMeta,
} from "@/lib/categoryFallback";
import { getUniqueVendorFallbackImage } from "@/lib/vendorFallbackImages";

const PLACEHOLDER_ICON_MAP = {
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

export default function ItemCard({ item }) {
  const { t } = useTranslation("common");
  const isHotel =
    item.category?.slug === "hotels" ||
    (typeof item.category === "string" && item.category.toLowerCase().includes("hotel")) ||
    (item.category?.name || "").toLowerCase().includes("hotel") ||
    (item.title || "").toLowerCase().includes("hotel accommodation");

  const isVenue =
    item.category?.slug === "venues" ||
    (typeof item.category === "string" && item.category.toLowerCase().includes("venue")) ||
    (item.category?.name || "").toLowerCase().includes("venue") ||
    Boolean(item.venueType);

  const isMusicSinger =
    item.category?.slug === "music-dance" ||
    item.category?.slug === "orchestra-live-band" ||
    item.category?.slug?.includes("music") ||
    item.category?.slug?.includes("singer") ||
    item.category?.slug?.includes("orchestra") ||
    (item.category?.name || "").toLowerCase().includes("music") ||
    (item.category?.name || "").toLowerCase().includes("singer") ||
    (item.category?.name || "").toLowerCase().includes("orchestra");

  const isMakeup =
    item.category?.slug?.includes("makeup") ||
    (item.category?.name || "").toLowerCase().includes("makeup");

  const isPandit =
    item.category?.slug?.includes("pandit") ||
    (item.category?.name || "").toLowerCase().includes("pandit");

  const isPhotography =
    !isMusicSinger &&
    !isMakeup &&
    !isPandit &&
    (item.category?.slug === "photographer-videographer" ||
      item.category?.slug === "photography" ||
      (item.category?.name || "").toLowerCase().includes("photograph") ||
      Boolean(item.photographyPackages?.basic?.price || item.photographyPackages?.standard?.price));

  const isMehandi =
    item.category?.slug?.includes("mehndi") ||
    item.category?.slug?.includes("mehandi") ||
    (item.category?.name || "").toLowerCase().includes("mehndi") ||
    (item.category?.name || "").toLowerCase().includes("mehandi") ||
    Boolean(item.mehandiPackages?.basic?.price || item.mehandiPackages?.standard?.price);

  const isHomeSetup =
    item.category?.slug?.includes("home-setup") ||
    (item.category?.name || "").toLowerCase().includes("home setup") ||
    (item.category?.name || "").toLowerCase().includes("ghar setup");

  const isVirtualPlanning =
    item.category?.slug?.includes("virtual") ||
    (item.category?.name || "").toLowerCase().includes("virtual");

  const isPlanningDecor =
    !isVirtualPlanning &&
    (item.category?.slug?.includes("planning-decor") ||
      (item.category?.name || "").toLowerCase().includes("planning") ||
      (item.category?.name || "").toLowerCase().includes("decor"));

  const isCatering =
    item.category?.slug?.includes("catering") ||
    (item.category?.name || "").toLowerCase().includes("catering") ||
    (item.category?.name || "").toLowerCase().includes("food");

  const {
    guestCapacity: guestCap,
    seating: venueSeating,
    floating: venueFloating,
    allSpaces: venueSpaces,
  } = getVenueCapacityStats(item);
  const rental = item.rentalPrice || (isVenue ? item.price : 0);

  const getMinPackagePrice = (pkgs) => {
    if (!pkgs) return 0;
    const positivePrices = ["basic", "standard", "premium", "luxury"]
      .map((tier) => Number(pkgs[tier]?.price) || 0)
      .filter((p) => p > 0);
    return positivePrices.length > 0 ? Math.min(...positivePrices) : 0;
  };

  const isPackageService = Boolean(
    item.photographyPackages &&
      ["basic", "standard", "premium", "luxury"].some(
        (k) => Number(item.photographyPackages[k]?.price) > 0 || item.photographyPackages[k]?.deliverables?.length > 0
      )
  );
  const activeTierCount = isPackageService
    ? ["basic", "standard", "premium", "luxury"].filter(
        (k) => Number(item.photographyPackages[k]?.price) > 0 || item.photographyPackages[k]?.deliverables?.length > 0
      ).length
    : 0;
  const activeMehandiCount = item.mehandiPackages
    ? ["basic", "standard", "premium", "luxury"].filter(
        (k) => Number(item.mehandiPackages[k]?.price) > 0 || item.mehandiPackages[k]?.deliverables?.length > 0
      ).length
    : 0;

  const packageStartingPrice = isPhotography || isMusicSinger || isMakeup
    ? getMinPackagePrice(item.photographyPackages) || Number(item.startingPrice) || Number(item.price) || 0
    : isMehandi
    ? getMinPackagePrice(item.mehandiPackages) || Number(item.price) || 0
    : Number(item.price) || 0;

  const cateringPrice =
    Number(item.pricePerPlateVeg) ||
    Number(item.pricePerPlateNonVeg) ||
    Number(item.thaliConfig?.fullPlatePrice) ||
    Number(item.startersConfig?.price) ||
    Number(item.price) ||
    0;

  const cateringPkgKey =
    Number(item.pricePerPlateVeg) > 0
      ? "veg_plate"
      : Number(item.pricePerPlateNonVeg) > 0
      ? "nonveg_plate"
      : Number(item.thaliConfig?.fullPlatePrice) > 0
      ? "full_plate"
      : Number(item.startersConfig?.price) > 0
      ? "starters"
      : "";

  const cardDisplayPrice = isHotel
    ? Number(item.price) || 0
    : isVenue
    ? rental || Number(item.pricePerPlateVeg) || Number(item.price) || 0
    : isPhotography || isMehandi || isMusicSinger
    ? packageStartingPrice
    : isCatering
    ? cateringPrice
    : Number(item.price) || 0;

  const cardPkgKey = isVenue
    ? rental > 0
      ? "rental"
      : Number(item.pricePerPlateVeg) > 0
      ? "veg_plate"
      : ""
    : isCatering
    ? cateringPkgKey
    : "";

  const detailHref = isVenue ? `/venue_details/${item._id}` : `/product/${item._id}`;
  const discount = getDiscountSummary(item, cardDisplayPrice);

  // Only render authentic vendor-specific photos; skip generic category stock photos and known
  // ORB-blocked external hosts (e.g. cdn0.weddingwire.in) immediately so cards show a clean
  // category-specific neutral placeholder without retry delays or failed network requests.
  const authenticImages = useMemo(
    () => filterAuthenticVendorImages(item.images),
    [item.images]
  );
  const [imgAttemptIdx, setImgAttemptIdx] = useState(0);
  useEffect(() => {
    setImgAttemptIdx(0);
  }, [item._id]);
  const activeVendorImg = authenticImages[imgAttemptIdx] || null;
  const uniqueFallbackImg = getUniqueVendorFallbackImage(item, {
    isPhotography,
    isMehandi,
  });
  const cardImgSrc = activeVendorImg
    ? cldUrl(activeVendorImg, "f_auto,q_auto,w_600")
    : uniqueFallbackImg;
  const placeholderMeta = getCategoryPlaceholderMeta(
    isPhotography ? "photographer-videographer" : item.category
  );
  const PlaceholderIcon = PLACEHOLDER_ICON_MAP[placeholderMeta.kind] || Building2;
  const hasDoubleTopBadges = Boolean(item.featured && discount.hasDiscount);
  const hasAnyTopBadge = Boolean(item.featured || discount.hasDiscount);

  return (
    <div className="group flex flex-col justify-between bg-white rounded-2xl overflow-hidden border border-brand-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
      <Link href={detailHref} className="block">
        <div className="relative aspect-[4/3] bg-stone-100 overflow-hidden">
          {cardImgSrc ? (
            <img
              src={cardImgSrc}
              alt={item.title || t("itemCard.weddingListingAlt")}
              width={600}
              height={450}
              loading="lazy"
              decoding="async"
              onError={
                activeVendorImg
                  ? () => {
                      setImgAttemptIdx((prev) => prev + 1);
                    }
                  : undefined
              }
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          ) : (
            <div
              data-testid="category-neutral-placeholder"
              className={`w-full h-full flex flex-col items-center px-2 sm:px-5 text-center bg-gradient-to-br from-[#FCF8F3] via-[#F9EFF2] to-[#F3E4E8] border-b border-brand-100/60 sm:justify-center sm:py-0 ${
                hasDoubleTopBadges
                  ? "justify-end pb-1 pt-10"
                  : hasAnyTopBadge
                  ? "justify-center pt-7 pb-1.5"
                  : "justify-center py-2"
              }`}
            >
              <div
                data-testid="placeholder-icon-box"
                className={`${
                  hasDoubleTopBadges
                    ? "w-5 h-5 rounded-md mb-0.5"
                    : "w-8 h-8 rounded-xl mb-1.5"
                } sm:w-12 sm:h-12 sm:rounded-2xl sm:mb-2.5 bg-white/90 border border-brand-200/70 shadow-xs flex items-center justify-center text-brand-700 shrink-0`}
              >
                <PlaceholderIcon
                  className={`${
                    hasDoubleTopBadges ? "w-3 h-3" : "w-4 h-4"
                  } sm:w-6 sm:h-6`}
                  aria-hidden="true"
                />
              </div>
              <span
                className={`${
                  hasDoubleTopBadges ? "text-[7.5px] leading-none" : "text-[8.5px] leading-tight"
                } sm:text-[11px] sm:leading-tight font-bold uppercase tracking-wider text-brand-700`}
              >
                {placeholderMeta.label}
              </span>
              <span
                className={`${
                  hasDoubleTopBadges ? "text-[7.5px] leading-none mt-0.5" : "text-[8.5px] leading-tight mt-0.5"
                } sm:text-[11px] sm:leading-tight text-muted sm:mt-1`}
              >
                Portfolio photo coming soon
              </span>
            </div>
          )}
          {hasAnyTopBadge && (
            <div
              data-testid="card-top-badges"
              className={`absolute ${
                hasDoubleTopBadges ? "top-1 left-1 gap-0.5" : "top-1.5 left-1.5 gap-1"
              } sm:top-3 sm:left-3 sm:gap-1 z-10 flex flex-col items-start max-w-[calc(100%-2.75rem)] sm:max-w-[calc(100%-3.5rem)]`}
            >
              {item.featured && (
                <span
                  className={`bg-gradient-to-r from-brand-600 to-brand-500 text-white ${
                    hasDoubleTopBadges ? "text-[8px] px-1.5 py-[1px]" : "text-[9px] px-2 py-0.5"
                  } sm:text-xs font-semibold sm:px-2.5 sm:py-1 rounded-full shadow-md uppercase tracking-wider leading-tight`}
                >
                  {t("itemCard.featured")}
                </span>
              )}
              {discount.hasDiscount && (
                <span
                  className={`bg-emerald-600 text-white ${
                    hasDoubleTopBadges ? "text-[8px] px-1.5 py-[1px]" : "text-[9px] px-2 py-0.5"
                  } sm:text-xs font-bold sm:px-2.5 sm:py-1 rounded-full shadow-md leading-tight truncate max-w-full`}
                >
                  {discount.percent}% OFF · Save ₹{discount.savings.toLocaleString("en-IN")}
                </span>
              )}
            </div>
          )}
          <div className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 z-10">
            <WishlistButton itemId={item._id} variant="icon" />
          </div>
          {isVenue && item.venueType && (
            <span className="absolute bottom-3 left-3 bg-ink/80 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs">
              {item.venueType}
            </span>
          )}
        </div>
        <div className="p-2.5 sm:p-4 pb-1 sm:pb-2 flex flex-col gap-1 sm:gap-1.5">
          <h3 className="font-serif font-bold text-ink text-xs sm:text-base leading-snug line-clamp-2 min-h-[2.25rem] sm:min-h-[2.75rem] group-hover:text-brand-600 transition-colors">
            {item.title}
          </h3>
          <div className="text-[11px] sm:text-xs text-muted flex items-center gap-1 truncate">
            <span>📍</span>
            <span className="truncate">
              {item.locality ? `${item.locality}, ` : ""}{item.city || t("itemCard.india")}
            </span>
          </div>

          {item.nearMeMatch?.matchedLocality && (
            <div className="pt-0.5">
              <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] px-2 py-0.5 rounded-full font-semibold">
                <span>📍</span> {t("itemCard.sameLocality")}
              </span>
            </div>
          )}

          {isVenue && (guestCap > 0 || venueSeating > 0 || venueFloating > 0 || item.roomCount > 0) && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink/70 font-medium pt-0.5">
              {guestCap > 0 && (
                <span className="inline-flex items-center gap-1 bg-brand-50 text-brand-800 px-1.5 py-0.5 rounded">
                  <span>👥</span> {t("itemCard.upTo", { count: guestCap })}
                </span>
              )}
              {(venueSeating > 0 || venueFloating > 0) && (
                <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-900 px-1.5 py-0.5 rounded">
                  <span>🪑</span>
                  {[
                    venueSeating > 0 ? t("itemCard.seat", { count: venueSeating }) : "",
                    venueFloating > 0 ? t("itemCard.float", { count: venueFloating }) : "",
                  ]
                    .filter(Boolean)
                    .join(" / ")}
                </span>
              )}
              {item.roomCount > 0 && (
                <span className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-800 px-1.5 py-0.5 rounded">
                  <span>🛏️</span> {t("itemCard.roomsCount", { count: item.roomCount })}
                </span>
              )}
            </div>
          )}

          {isVenue && venueSpaces.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 text-[10px] text-ink/75 pt-0.5">
              {venueSpaces.slice(0, 3).map((sp) => (
                <span
                  key={sp.spaceId}
                  className="inline-flex items-center gap-1 bg-surface border border-brand-100 px-1.5 py-0.5 rounded"
                >
                  <span>{sp.icon}</span>
                  <span>
                    {sp.areaName}
                    {sp.seating > 0 || sp.floating > 0
                      ? ` (${sp.seating > 0 ? `${sp.seating}S` : ""}${sp.seating > 0 && sp.floating > 0 ? "/" : ""}${sp.floating > 0 ? `${sp.floating}F` : ""})`
                      : ""}
                  </span>
                </span>
              ))}
            </div>
          )}

          {isVenue && Array.isArray(item.subcategories) && item.subcategories.length > 0 && (
            <div className="pt-0.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full">
                <span>🎪</span> {t("itemCard.setupsIncluded", { count: item.subcategories.length })}
              </span>
            </div>
          )}

          {((isPackageService && activeTierCount > 0) ||
            (isPhotography && (item.subcategories?.length > 0 || item.albums?.length > 0 || item.videos?.length > 0))) && (
            <div className="pt-0.5 flex flex-wrap gap-1">
              {isPackageService && activeTierCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-purple-50 text-purple-800 border border-purple-200 px-2 py-0.5 rounded-full">
                  <span>{isMakeup ? "💄" : isPandit ? "🪔" : isMusicSinger ? "🎵" : "📷"}</span>{" "}
                  {activeTierCount === 1
                    ? t("itemCard.packageSingle", { count: activeTierCount })
                    : t("itemCard.packageTiers", { count: activeTierCount })}
                </span>
              )}
              {isPhotography && Array.isArray(item.subcategories) && item.subcategories.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-brand-50 text-brand-800 border border-brand-200 px-2 py-0.5 rounded-full">
                  <span>🎥</span> {t("itemCard.stylesAndGear", { count: item.subcategories.length })}
                </span>
              )}
              {isPhotography && Array.isArray(item.albums) && item.albums.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full">
                  <span>📖</span> {t("itemCard.albumsCount", { count: item.albums.length })}
                </span>
              )}
              {isPhotography && Array.isArray(item.videos) && item.videos.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-rose-50 text-rose-800 border border-rose-200 px-2 py-0.5 rounded-full">
                  <span>🎬</span> {t("itemCard.videosCount", { count: item.videos.length })}
                </span>
              )}
            </div>
          )}

          {isMusicSinger && (Array.isArray(item.subcategories) && item.subcategories.length > 0 || (Array.isArray(item.videos) && item.videos.length > 0)) && (
            <div className="pt-0.5 flex flex-wrap gap-1">
              {Array.isArray(item.subcategories) && item.subcategories.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 px-2 py-0.5 rounded-full">
                  <span>🎤</span> {t("itemCard.servicesOffered", { count: item.subcategories.length })}
                </span>
              )}
              {Array.isArray(item.videos) && item.videos.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-rose-50 text-rose-800 border border-rose-200 px-2 py-0.5 rounded-full">
                  <span>🎬</span> {t("itemCard.videosCount", { count: item.videos.length })}
                </span>
              )}
            </div>
          )}

          {isMehandi && (
            <div className="pt-0.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full">
                <span>🌿</span> {activeMehandiCount > 0 ? t("itemCard.packageTiers", { count: activeMehandiCount }) : t("itemCard.bridalMehndi")}
              </span>
            </div>
          )}

          {isHomeSetup && Array.isArray(item.subcategories) && item.subcategories.length > 0 && (
            <div className="pt-0.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full">
                <span>🎪</span> {t("itemCard.homeSetupsBadge", { count: item.subcategories.length })}
              </span>
            </div>
          )}

          {isPlanningDecor && Array.isArray(item.subcategories) && item.subcategories.length > 0 && (
            <div className="pt-0.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-rose-50 text-rose-800 border border-rose-200 px-2 py-0.5 rounded-full">
                <span>🎨</span> {t("itemCard.decorThemes", { count: item.subcategories.length })}
              </span>
            </div>
          )}

          {isCatering && (
            <div className="pt-0.5 flex flex-wrap gap-1">
              {(item.startersConfig?.enabled || item.cateringSubcategories?.includes("Starters")) && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-orange-50 text-orange-800 border border-orange-200 px-2 py-0.5 rounded-full">
                  <span>🍢</span> {t("itemCard.starters")}
                </span>
              )}
              {(item.thaliConfig?.enabled ||
                item.cateringSubcategories?.includes("Thali") ||
                item.pricePerPlateVeg > 0 ||
                item.pricePerPlateNonVeg > 0) && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full">
                  <span>🍛</span> {t("itemCard.thali")}
                </span>
              )}
              {!item.startersConfig?.enabled &&
                !item.thaliConfig?.enabled &&
                !item.cateringSubcategories?.length &&
                !item.pricePerPlateVeg &&
                !item.pricePerPlateNonVeg && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-orange-50 text-orange-800 border border-orange-200 px-2 py-0.5 rounded-full">
                    <span>🍽️</span> {t("itemCard.buffetRoyalFeast")}
                  </span>
                )}
            </div>
          )}
        </div>
      </Link>

      <div className="px-2.5 sm:px-4 pb-2.5 sm:pb-4 pt-1.5 border-t border-brand-50 flex items-center justify-between gap-1.5">
        <Link href={detailHref} className="min-w-0 flex-1">
          {isHotel ? (
            <div className="leading-tight">
              {item.price && item.price > 0 ? (
                <>
                  <span className="text-[10px] text-muted font-medium block">{t("itemCard.roomsFrom")}</span>
                  <span className="text-sm font-bold text-brand-700">
                    ₹{item.price.toLocaleString("en-IN")}
                    <span className="text-[10px] text-muted font-normal"> {t("itemCard.perNight")}</span>
                  </span>
                </>
              ) : (
                <span className="text-xs font-bold text-brand-700">{t("itemCard.viewRoomsRates")}</span>
              )}
            </div>
          ) : isVenue ? (
            <div className="leading-tight">
              {rental > 0 ? (
                <>
                  <span className="text-[10px] text-muted font-medium block">{t("itemCard.rentalTariff")}</span>
                  <span className="text-sm font-bold text-brand-700">
                    ₹{rental.toLocaleString("en-IN")}
                    <span className="text-[10px] text-muted font-normal"> {t("itemCard.perDay")}</span>
                  </span>
                </>
              ) : item.pricePerPlateVeg > 0 ? (
                <>
                  <span className="text-[10px] text-muted font-medium block">{t("itemCard.foodPerPlate")}</span>
                  <span className="text-sm font-bold text-emerald-700">
                    ₹{item.pricePerPlateVeg}
                    <span className="text-[10px] text-muted font-normal"> {t("itemCard.perPlate")}</span>
                  </span>
                </>
              ) : item.price && item.price > 0 ? (
                <span className="text-base font-bold text-brand-700">
                  ₹{item.price.toLocaleString("en-IN")}
                </span>
              ) : (
                <span className="text-xs font-semibold text-brand-600 bg-brand-50 px-2.5 py-1 rounded-full">
                  {t("itemCard.priceOnRequest")}
                </span>
              )}
            </div>
          ) : isPhotography || isMehandi || isMusicSinger || isMakeup ? (
            <div className="leading-tight">
              {packageStartingPrice > 0 ? (
                <>
                  <span className="text-[10px] text-muted font-medium block">{t("itemCard.packagesFrom")}</span>
                  <span className="text-sm font-bold text-brand-700">
                    ₹{packageStartingPrice.toLocaleString("en-IN")}
                  </span>
                </>
              ) : (
                <span className="text-xs font-semibold text-brand-600 bg-brand-50 px-2.5 py-1 rounded-full">
                  {t("itemCard.priceOnRequest")}
                </span>
              )}
            </div>
          ) : isCatering && cardDisplayPrice > 0 ? (
            <div className="leading-tight">
              <span className="text-[10px] text-muted font-medium block">
                {item.pricePerPlateVeg > 0 || item.pricePerPlateNonVeg > 0 || item.thaliConfig?.fullPlatePrice > 0
                  ? t("itemCard.thaliPlateFrom")
                  : t("itemCard.startersFrom")}
              </span>
              <span className="text-sm font-bold text-orange-700">
                ₹{cardDisplayPrice.toLocaleString("en-IN")}
                <span className="text-[10px] text-muted font-normal"> {t("itemCard.perPlate")}</span>
              </span>
            </div>
          ) : item.price && item.price > 0 ? (
            <div className="leading-tight">
              <span className="text-[10px] text-muted font-medium block">{t("itemCard.tariffFrom")}</span>
              <span className="text-base font-bold text-brand-700">
                ₹{item.price.toLocaleString("en-IN")}
              </span>
            </div>
          ) : (
            <span className="text-xs font-semibold text-brand-600 bg-brand-50 px-2.5 py-1 rounded-full">
              {t("itemCard.priceOnRequest")}
            </span>
          )}
          {discount.hasDiscount && (
            <div className="mt-1 flex items-center flex-wrap gap-1.5 leading-none">
              <span className="text-[11px] text-muted line-through">
                ₹{discount.mrp.toLocaleString("en-IN")}
              </span>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                Save ₹{discount.savings.toLocaleString("en-IN")} ({discount.percent}% OFF)
              </span>
            </div>
          )}
        </Link>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isVenue && cardDisplayPrice <= 0 && (
            <span className="text-xs font-medium text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
              {Number(item.reviewsCount) > 0 && Number(item.rating) > 0 ? (
                <>
                  ★ {Number(item.rating).toFixed(1)}{" "}
                  <span className="text-[10px] text-amber-700/80">({item.reviewsCount})</span>
                </>
              ) : (
                <>★ {t("itemCard.newBadge")}</>
              )}
            </span>
          )}
          {!isHotel && cardDisplayPrice > 0 && (
            <AddToCartButton
              item={item}
              packageKey={cardPkgKey}
              price={cardDisplayPrice}
              variant="card"
            />
          )}
        </div>
      </div>
    </div>
  );
}

