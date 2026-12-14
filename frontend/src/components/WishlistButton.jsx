import React, { useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { useRouter } from "@/compat/navigation";
import { Heart } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/ToastProvider";
import { selectIsWishlisted, toggleWishlistItem } from "@/store/customerSlice";

export default function WishlistButton({
  itemId,
  packageKey = "",
  packageName = "",
  variant = "icon", // "icon" | "pill" | "button"
  className = "",
}) {
  const { t } = useTranslation("common");
  const dispatch = useDispatch();
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();

  const savedSelector = useMemo(() => selectIsWishlisted(itemId), [itemId]);
  const isSaved = useSelector(savedSelector);

  if (!itemId) return null;

  const handleToggle = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!user) {
      showToast(t("wishlistBtn.signInRequired"), "info");
      const current =
        typeof window !== "undefined" ? window.location.pathname + window.location.search : "/";
      router.push(`/login?next=${encodeURIComponent(current)}`);
      return;
    }

    const res = await dispatch(toggleWishlistItem({ itemId, packageKey, packageName }));
    if (toggleWishlistItem.fulfilled.match(res)) {
      showToast(
        res.payload?.saved ? t("wishlistBtn.savedToast") : t("wishlistBtn.removedToast"),
        res.payload?.saved ? "success" : "info"
      );
    } else {
      showToast(t("wishlistBtn.updateError"), "error");
    }
  };

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={handleToggle}
        aria-label={isSaved ? t("wishlistBtn.removeAria") : t("wishlistBtn.saveAria")}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
          isSaved
            ? "bg-rose-50 text-rose-700 border-rose-200 shadow-2xs"
            : "bg-white/95 text-ink/80 border-gray-200 hover:border-rose-200 hover:text-rose-600"
        } ${className}`}
      >
        <Heart className={`w-3.5 h-3.5 ${isSaved ? "fill-rose-500 text-rose-500" : ""}`} />
        <span>{isSaved ? t("wishlistBtn.saved") : t("wishlistBtn.save")}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={isSaved ? t("wishlistBtn.removeAria") : t("wishlistBtn.saveAria")}
      title={isSaved ? t("wishlistBtn.savedTitle") : t("wishlistBtn.saveTitle")}
      className={`w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-sm border transition-all cursor-pointer ${
        isSaved
          ? "bg-rose-500/95 border-rose-400 text-white shadow-md scale-105"
          : "bg-white/90 border-white/80 text-gray-700 hover:text-rose-600 hover:scale-105 shadow-xs"
      } ${className}`}
    >
      <Heart className={`w-4 h-4 ${isSaved ? "fill-current" : ""}`} />
    </button>
  );
}
