import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import Link from "@/compat/Link";
import { Heart, Trash2, MapPin, Compass } from "lucide-react";
import { fetchWishlist, removeWishlistItem, selectWishlist } from "@/store/customerSlice";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/ToastProvider";
import { cldUrl } from "@/lib/cloudinary";
import AddToCartButton from "@/components/AddToCartButton";

export default function SavedServicesSection() {
  const dispatch = useDispatch();
  const { t } = useTranslation("marketplace");
  const { user } = useAuth();
  const { showToast } = useToast();
  const saved = useSelector(selectWishlist);
  const loading = useSelector((s) => s.customer.wishlistLoading);

  useEffect(() => {
    if (user) {
      dispatch(fetchWishlist());
    }
  }, [user, dispatch]);

  const handleRemove = async (itemId, title) => {
    await dispatch(removeWishlistItem(itemId));
    showToast(
      t("customerPortal.saved.toasts.removed", {
        title: title || t("customerPortal.saved.serviceFallbackLower"),
      }),
      "info"
    );
  };

  if (loading && saved.length === 0) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map((n) => (
          <div key={n} className="h-64 rounded-2xl bg-white border border-brand-100 animate-pulse" />
        ))}
      </div>
    );
  }

  if (saved.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-brand-100 p-10 text-center space-y-3">
        <div className="w-14 h-14 mx-auto rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
          <Heart className="w-7 h-7" />
        </div>
        <h3 className="font-serif text-xl font-bold text-ink">
          {t("customerPortal.saved.empty.title")}
        </h3>
        <p className="text-sm text-muted max-w-md mx-auto">
          {t("customerPortal.saved.empty.description")}
        </p>
        <Link
          href="/categories/venues"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 text-white text-xs sm:text-sm font-bold"
        >
          <Compass className="w-4 h-4" /> {t("customerPortal.saved.empty.exploreCta")}
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
      {saved.map((entry) => {
        const item = entry.item;
        if (!item) return null;
        const isVenue =
          (item.category?.slug || "").toLowerCase().includes("venue") || Boolean(item.venueType);
        const detailHref = isVenue ? `/venue_details/${item._id}` : `/product/${item._id}`;
        const price =
          Number(item.rentalPrice) ||
          Number(item.price) ||
          Number(item.pricePerPlateVeg) ||
          0;

        return (
          <div
            key={entry._id}
            className="bg-white rounded-2xl border border-brand-100 overflow-hidden shadow-2xs flex flex-col justify-between"
          >
            <Link href={detailHref} className="block">
              <div className="relative aspect-[16/10] bg-brand-50">
                <img
                  src={
                    item.images?.[0]
                      ? cldUrl(item.images[0], "f_auto,q_auto,w_500")
                      : "/images/categories/venues.webp"
                  }
                  alt={item.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-4 space-y-1.5">
                {item.category?.name && (
                  <span className="text-[10px] font-bold uppercase tracking-wider text-brand-600">
                    {item.category.name}
                  </span>
                )}
                <h4 className="font-serif font-bold text-base text-ink line-clamp-1">{item.title}</h4>
                <div className="text-xs text-muted flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-brand-500" />
                  <span>{item.city || t("customerPortal.saved.indiaFallback")}</span>
                </div>
              </div>
            </Link>

            <div className="px-4 pb-4 pt-2 border-t border-brand-50 flex items-center justify-between gap-2">
              <div className="font-bold text-sm text-brand-700">
                {price > 0 ? `₹${price.toLocaleString("en-IN")}` : t("customerPortal.saved.priceOnRequest")}
              </div>
              <div className="flex items-center gap-1.5">
                <AddToCartButton item={item} price={price} variant="card" />
                <button
                  type="button"
                  onClick={() => handleRemove(item._id, item.title)}
                  aria-label={t("customerPortal.saved.removeAria")}
                  className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
