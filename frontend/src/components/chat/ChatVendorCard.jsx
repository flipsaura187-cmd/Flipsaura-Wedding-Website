import React from "react";
import { useTranslation } from "react-i18next";
import { BadgeCheck, ExternalLink, GitCompareArrows, MapPin, MessageSquarePlus, Star } from "lucide-react";
import Link from "@/compat/Link";
import { cldUrl } from "@/lib/cloudinary";
import { getCategoryFallbackImage, isBlockedExternalImage } from "@/lib/categoryFallback";
import AddToCartButton from "@/components/AddToCartButton";

export default function ChatVendorCard({
  vendor,
  isSelectedForCompare = false,
  onToggleCompare,
  onOpenEnquiry,
  onVendorClick,
}) {
  const { t } = useTranslation("common");
  if (!vendor) return null;

  const isSelectedKey = `${vendor.source || "item"}:${vendor.id}`;
  const fallbackImg = getCategoryFallbackImage(vendor.categorySlug, vendor.categoryName);
  const usableVendorImg =
    vendor.image && !isBlockedExternalImage(vendor.image) ? vendor.image : "";
  const imgSrc =
    usableVendorImg && usableVendorImg.includes("res.cloudinary.com")
      ? cldUrl(usableVendorImg, "f_auto,q_auto,w_400")
      : usableVendorImg || fallbackImg;

  const cartItemAdapter =
    vendor.source === "item" && vendor.supportsDirectBooking && vendor.startingPrice > 0
      ? {
          _id: vendor.id,
          title: vendor.name,
          price: vendor.startingPrice,
          images: [vendor.image],
          city: vendor.city,
          category: { slug: vendor.categorySlug, name: vendor.categoryName },
        }
      : null;

  return (
    <div
      data-testid="chat-vendor-card"
      className="rounded-xl border border-brand-100 bg-white shadow-xs overflow-hidden transition hover:border-brand-300"
    >
      <div className="flex gap-2.5 p-2.5">
        <Link
          href={vendor.profileUrl || "/venues"}
          onClick={() => onVendorClick?.(vendor)}
          className="w-20 h-20 rounded-lg overflow-hidden bg-stone-100 shrink-0 block"
        >
          <img
            src={imgSrc}
            alt={vendor.name}
            loading="lazy"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = fallbackImg;
            }}
            className="w-full h-full object-cover"
          />
        </Link>

        <div className="min-w-0 flex-1 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-1.5">
              <Link
                href={vendor.profileUrl || "/venues"}
                onClick={() => onVendorClick?.(vendor)}
                className="font-serif font-bold text-xs sm:text-sm text-ink leading-snug line-clamp-2 hover:text-wine transition-colors"
              >
                {vendor.name}
              </Link>
              {vendor.verified && (
                <span
                  title={t("aiChat.vendorCard.verified")}
                  className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 shrink-0"
                >
                  <BadgeCheck className="w-3 h-3" />
                  <span className="hidden sm:inline">{t("aiChat.vendorCard.verified")}</span>
                </span>
              )}
            </div>

            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted">
              <span className="font-medium text-wine/90 truncate max-w-[140px]">
                {vendor.categoryName}
              </span>
              <span className="inline-flex items-center gap-0.5 truncate max-w-[150px]">
                <MapPin className="w-3 h-3 shrink-0 text-brand-600" />
                <span className="truncate">{vendor.locationLabel}</span>
              </span>
            </div>
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-bold text-brand-700">
              {vendor.isPriceOnRequest
                ? t("aiChat.vendorCard.priceOnRequest")
                : vendor.priceRangeLabel}
            </span>

            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200/70 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
              <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
              {vendor.reviewsCount > 0 && vendor.rating > 0
                ? `${Number(vendor.rating).toFixed(1)} (${t("aiChat.vendorCard.reviews", { count: vendor.reviewsCount })})`
                : t("aiChat.vendorCard.newListing")}
            </span>
          </div>
        </div>
      </div>

      {vendor.shortDescription && (
        <p className="px-2.5 pb-1.5 text-[11px] text-muted line-clamp-2 leading-relaxed">
          {vendor.shortDescription}
        </p>
      )}

      <div className="px-2.5 py-2 bg-surface border-t border-brand-50 flex flex-wrap items-center gap-1.5">
        <Link
          href={vendor.profileUrl || "/venues"}
          onClick={() => onVendorClick?.(vendor)}
          data-testid="chat-vendor-view-profile"
          className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-brand-50 hover:text-wine transition-colors"
        >
          <span>{t("aiChat.vendorCard.viewProfile")}</span>
          <ExternalLink className="w-3 h-3" />
        </Link>

        {vendor.supportsEnquiry && (
          <button
            type="button"
            data-testid="chat-vendor-send-enquiry"
            onClick={() => onOpenEnquiry?.(vendor)}
            className="inline-flex items-center gap-1 rounded-lg bg-wine px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-brand-700 transition-colors"
          >
            <MessageSquarePlus className="w-3 h-3" />
            <span>{t("aiChat.vendorCard.sendEnquiry")}</span>
          </button>
        )}

        {cartItemAdapter && (
          <AddToCartButton
            item={cartItemAdapter}
            price={vendor.startingPrice}
            variant="compact"
          />
        )}

        {onToggleCompare && (
          <button
            type="button"
            data-testid="chat-vendor-compare-toggle"
            onClick={() => onToggleCompare(isSelectedKey, vendor)}
            className={`ml-auto inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
              isSelectedForCompare
                ? "border-wine bg-brand-50 text-wine font-semibold"
                : "border-stone-200 bg-white text-muted hover:text-ink"
            }`}
          >
            <GitCompareArrows className="w-3 h-3" />
            <span>
              {isSelectedForCompare
                ? t("aiChat.vendorCard.selectedCompare")
                : t("aiChat.vendorCard.selectCompare")}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
