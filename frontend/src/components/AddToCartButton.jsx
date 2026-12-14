import React, { useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { useRouter } from "@/compat/navigation";
import { ShoppingBag, Check } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/ToastProvider";
import { addToCart, selectCartMutating, selectIsInCart } from "@/store/cartSlice";

function inferLowestPrice(item, explicitPrice = null) {
  if (explicitPrice !== null && explicitPrice !== undefined && !Number.isNaN(Number(explicitPrice))) {
    return Number(explicitPrice);
  }
  if (!item) return 0;
  if (Number(item.price) > 0) return Number(item.price);
  if (Number(item.rentalPrice) > 0) return Number(item.rentalPrice);
  const pkgBags = [item.photographyPackages, item.mehandiPackages].filter(Boolean);
  for (const bag of pkgBags) {
    for (const k of ["basic", "standard", "premium", "luxury"]) {
      if (Number(bag?.[k]?.price) > 0) return Number(bag[k].price);
    }
  }
  if (Number(item.pricePerPlateVeg) > 0) return Number(item.pricePerPlateVeg);
  if (Number(item.pricePerPlateNonVeg) > 0) return Number(item.pricePerPlateNonVeg);
  return 0;
}

export default function AddToCartButton({
  item,
  roomId = null,
  packageKey = "",
  packageName = "",
  serviceDate = "",
  endDate = "",
  quantity = 1,
  notes = "",
  price = null,
  variant = "button", // "card" | "compact" | "button"
  className = "",
  label = "",
}) {
  const { t } = useTranslation("common");
  const dispatch = useDispatch();
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();

  const itemId = item?._id || item;
  const effectivePrice = useMemo(() => inferLowestPrice(item, price), [item, price]);
  const mutating = useSelector(selectCartMutating);
  const inCartSelector = useMemo(
    () => selectIsInCart(itemId, roomId, packageKey),
    [itemId, roomId, packageKey]
  );
  const alreadyInCart = useSelector(inCartSelector);

  // Price-on-Request listings (tariff === 0) are quote-only and cannot be directly added to cart
  if (!itemId || effectivePrice <= 0) {
    return null;
  }

  const handleClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!user) {
      showToast(t("cartBtn.signInRequired"), "info");
      const current =
        typeof window !== "undefined" ? window.location.pathname + window.location.search : "/";
      router.push(`/login?next=${encodeURIComponent(current)}`);
      return;
    }

    if (alreadyInCart) {
      router.push("/cart");
      return;
    }

    const res = await dispatch(
      addToCart({
        itemId: String(itemId),
        roomId: roomId ? String(roomId) : null,
        packageKey: packageKey || undefined,
        quantity: Math.max(1, Number(quantity) || 1),
        serviceDate: serviceDate || undefined,
        endDate: endDate || undefined,
        notes: notes || undefined,
      })
    );

    if (addToCart.fulfilled.match(res)) {
      const displayName = `${packageName ? `${packageName} — ` : ""}${item?.title || t("cartBtn.defaultService")}`;
      showToast(t("cartBtn.addedToast", { item: displayName }), "success");
    } else {
      const payload = res.payload;
      if (payload?.duplicate) {
        showToast(t("cartBtn.alreadyInCartToast"), "info");
      } else {
        showToast(payload?.error || t("cartBtn.addError"), "error");
      }
    }
  };

  if (variant === "card") {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={mutating}
        aria-label={alreadyInCart ? t("cartBtn.viewInCartAria") : t("cartBtn.addToCartAria")}
        className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer shrink-0 ${
          alreadyInCart
            ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
            : "bg-brand-600 text-white hover:bg-brand-700 shadow-xs active:scale-95"
        } ${className}`}
      >
        {alreadyInCart ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5" />}
        <span>{alreadyInCart ? t("cartBtn.inCartShort") : label || t("cartBtn.addShort")}</span>
      </button>
    );
  }

  if (variant === "compact") {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={mutating}
        className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
          alreadyInCart
            ? "bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
            : "bg-brand-50 text-brand-700 border border-brand-200 hover:bg-brand-100"
        } ${className}`}
      >
        {alreadyInCart ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5" />}
        <span>{alreadyInCart ? t("cartBtn.addedToCart") : label || t("cartBtn.addToCart")}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={mutating}
      className={`w-full py-3 px-4 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
        alreadyInCart
          ? "bg-emerald-50 text-emerald-800 border-2 border-emerald-300 hover:bg-emerald-100"
          : "bg-white text-brand-700 border-2 border-brand-600 hover:bg-brand-50 shadow-xs"
      } ${className}`}
    >
      {alreadyInCart ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
      <span>{alreadyInCart ? t("cartBtn.inCartCheckout") : label || t("cartBtn.addToCart")}</span>
    </button>
  );
}
