"use client";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Link from "@/compat/Link";
import { useRouter } from "@/compat/navigation";
import {
  ShoppingBag,
  Trash2,
  Calendar,
  Plus,
  Minus,
  Tag,
  ArrowRight,
  Sparkles,
  Store,
  AlertTriangle,
  Compass,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/ToastProvider";
import { cldUrl } from "@/lib/cloudinary";
import MusicAvailabilityCalendar, { isMusicSingerCategory } from "@/components/MusicAvailabilityCalendar";
import {
  fetchCart,
  updateCartItem,
  removeCartItem,
  clearCart,
  applyCartCoupon,
  selectCart,
} from "@/store/cartSlice";

export default function CartPage() {
  const dispatch = useDispatch();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { showToast, confirm } = useToast();
  const cart = useSelector(selectCart);

  const [couponInput, setCouponInput] = useState("");
  const [notesDraft, setNotesDraft] = useState({});
  const [openCalendarId, setOpenCalendarId] = useState(null);

  const todayStr = new Date().toISOString().split("T")[0];

  useEffect(() => {
    if (user && !cart.hydrated && !cart.loading) {
      dispatch(fetchCart());
    }
  }, [user, cart.hydrated, cart.loading, dispatch]);

  useEffect(() => {
    if (cart.couponCode) setCouponInput(cart.couponCode);
  }, [cart.couponCode]);

  const handleQtyChange = async (entry, nextQty) => {
    if (nextQty < 1 || nextQty > 10000) return;
    const res = await dispatch(
      updateCartItem({
        cartItemId: entry._id,
        updates: { quantity: nextQty },
      })
    );
    if (updateCartItem.rejected.match(res)) {
      showToast(res.payload || "Could not update quantity.", "error");
    }
  };

  const handleDateChange = async (entry, nextDate, field = "serviceDate") => {
    if (!nextDate) return;
    const res = await dispatch(
      updateCartItem({
        cartItemId: entry._id,
        updates: { [field]: nextDate },
      })
    );
    if (updateCartItem.fulfilled.match(res)) {
      showToast("Service date updated.", "success", 2000);
    } else {
      showToast(res.payload || "Selected date is unavailable.", "error");
    }
  };

  const handleNotesBlur = async (entry) => {
    const draft = notesDraft[entry._id];
    if (draft === undefined || draft === entry.notes) return;
    await dispatch(
      updateCartItem({
        cartItemId: entry._id,
        updates: { notes: draft },
      })
    );
  };

  const handleRemove = async (entry) => {
    const ok = await confirm({
      title: "Remove Service?",
      message: `Remove "${entry.title}" from your wedding cart?`,
      confirmLabel: "Remove",
      danger: true,
    });
    if (!ok) return;

    const res = await dispatch(removeCartItem(entry._id));
    if (removeCartItem.fulfilled.match(res)) {
      showToast("Service removed from cart.", "info");
    } else {
      showToast(res.payload || "Could not remove item.", "error");
    }
  };

  const handleClearCart = async () => {
    const ok = await confirm({
      title: "Clear Entire Cart?",
      message: "This will remove all wedding services currently saved in your cart.",
      confirmLabel: "Clear Cart",
      danger: true,
    });
    if (!ok) return;
    await dispatch(clearCart());
    showToast("Cart cleared.", "info");
  };

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    const res = await dispatch(applyCartCoupon(couponInput.trim()));
    if (applyCartCoupon.fulfilled.match(res)) {
      showToast(res.payload.message || "Promo code updated!", "success");
    } else {
      showToast(res.payload || "Invalid promo code.", "error");
    }
  };

  const handleProceedToCheckout = () => {
    const unavailable = cart.items.find((i) => !i.available);
    if (unavailable) {
      showToast(`Please remove unavailable service "${unavailable.title}" first.`, "error");
      return;
    }
    const missingDate = cart.items.find((i) => !i.serviceDate);
    if (missingDate) {
      showToast(`Please choose a service date for "${missingDate.title}".`, "error");
      return;
    }
    router.push("/checkout?mode=cart");
  };

  if (authLoading) {
    return (
      <div className="max-w-container mx-auto px-4 py-12 space-y-4">
        <div className="h-8 w-56 rounded-xl bg-brand-100/60 animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-4">
            {[1, 2].map((n) => (
              <div key={n} className="h-36 rounded-2xl bg-white border border-brand-100 animate-pulse" />
            ))}
          </div>
          <div className="lg:col-span-4 h-72 rounded-2xl bg-white border border-brand-100 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <section className="py-16 bg-surface min-h-[75vh]">
        <div className="max-w-xl mx-auto px-4 text-center">
          <div className="bg-white rounded-3xl border border-brand-100 shadow-sm p-8 sm:p-10 space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center">
              <ShoppingBag className="w-8 h-8" />
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink">
              Sign In to View Your Cart
            </h1>
            <p className="text-sm text-muted leading-relaxed">
              Your curated wedding venues, photographers, makeup artists, and services stay safely synced to your account across devices.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <Link
                href="/login?next=/cart"
                className="px-6 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm transition shadow-sm"
              >
                Sign In to Continue →
              </Link>
              <Link
                href="/listings"
                className="px-6 py-3 rounded-xl border border-brand-200 text-ink font-semibold text-sm hover:bg-brand-50 transition"
              >
                Explore Services
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const vendorCount = new Set(
    cart.items.map((i) => i.vendorName || i.vendorId || i.itemId)
  ).size;

  return (
    <section className="py-8 sm:py-12 bg-surface min-h-[82vh]">
      <div className="max-w-container mx-auto px-4 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-brand-100">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-brand-600 inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Multi-Vendor Wedding Planner
            </span>
            <h1 className="font-serif text-2xl sm:text-4xl font-bold text-ink mt-1">
              Your Wedding Cart
            </h1>
            {cart.items.length > 0 && (
              <p className="text-xs sm:text-sm text-muted mt-1">
                {cart.items.length} {cart.items.length === 1 ? "service" : "services"} across{" "}
                <span className="font-semibold text-ink">{vendorCount}</span>{" "}
                {vendorCount === 1 ? "vendor" : "vendors"}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/listings"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-brand-200 bg-white text-ink text-xs sm:text-sm font-semibold hover:bg-brand-50 transition"
            >
              <Compass className="w-4 h-4 text-brand-600" /> Continue Exploring
            </Link>
            {cart.items.length > 0 && (
              <button
                type="button"
                onClick={handleClearCart}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50/70 text-rose-700 text-xs sm:text-sm font-semibold hover:bg-rose-100 transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" /> Clear
              </button>
            )}
          </div>
        </div>

        {/* Loading skeleton */}
        {cart.loading && !cart.hydrated ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-4">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-2xl border border-brand-100 p-5 h-36 animate-pulse"
                />
              ))}
            </div>
            <div className="lg:col-span-4 bg-white rounded-2xl border border-brand-100 p-6 h-80 animate-pulse" />
          </div>
        ) : cart.items.length === 0 ? (
          /* Empty Cart State */
          <div className="bg-white rounded-3xl border border-brand-100 shadow-xs p-8 sm:p-14 text-center max-w-2xl mx-auto">
            <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-brand-50 to-rose-100 text-brand-600 flex items-center justify-center mb-5 shadow-inner">
              <ShoppingBag className="w-9 h-9" />
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-ink">
              Your Wedding Cart is Empty
            </h2>
            <p className="text-sm text-muted mt-2 max-w-md mx-auto leading-relaxed">
              Start building your dream celebration! Add venues, photography packages, makeup artists, caterers, mehndi artists, and hotel stays from multiple vendors and check out in one seamless payment.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-w-lg mx-auto mt-6">
              {[
                { label: "Venues", href: "/category/venues", icon: "🏛️" },
                { label: "Photography", href: "/category/photography", icon: "📷" },
                { label: "Makeup", href: "/category/makeup-grooming", icon: "💄" },
                { label: "Hotels", href: "/category/hotels", icon: "🏨" },
              ].map((cat) => (
                <Link
                  key={cat.href}
                  href={cat.href}
                  className="p-3 rounded-2xl border border-brand-100 bg-brand-50/40 hover:bg-brand-50 hover:border-brand-300 transition text-xs font-bold text-ink flex flex-col items-center gap-1"
                >
                  <span className="text-xl">{cat.icon}</span>
                  <span>{cat.label}</span>
                </Link>
              ))}
            </div>
            <div className="mt-7">
              <Link
                href="/listings"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 text-white font-bold text-sm shadow-lg shadow-brand-500/20 transition"
              >
                Explore All Services <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        ) : (
          /* Cart Items + Summary Grid */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Items List */}
            <div className="lg:col-span-8 space-y-4">
              {cart.items.map((entry) => {
                const detailHref =
                  (entry.categorySlug || "").toLowerCase().includes("venue")
                    ? `/venue_details/${entry.itemId}`
                    : `/product/${entry.itemId}`;

                return (
                  <div
                    key={entry._id}
                    className={`bg-white rounded-2xl border p-4 sm:p-5 shadow-2xs transition-all ${
                      entry.available
                        ? "border-brand-100 hover:border-brand-200"
                        : "border-rose-200 bg-rose-50/20"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row gap-4">
                      {/* Service Image */}
                      <Link
                        href={detailHref}
                        className="w-full sm:w-32 h-40 sm:h-32 rounded-xl overflow-hidden bg-brand-50 shrink-0 border border-brand-100"
                      >
                        <img
                          src={
                            entry.image
                              ? cldUrl(entry.image, "f_auto,q_auto,w_400")
                              : "/images/categories/venues.webp"
                          }
                          alt={entry.title}
                          className="w-full h-full object-cover"
                        />
                      </Link>

                      {/* Service Details */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap mb-1">
                              {entry.categoryName && (
                                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200/70">
                                  {entry.categoryName}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink/80 bg-slate-50 px-2 py-0.5 rounded-full border border-slate-200">
                                <Store className="w-3 h-3 text-brand-600" />
                                {entry.vendorName || "Verified Partner"}
                              </span>
                            </div>

                            <Link
                              href={detailHref}
                              className="font-serif text-base sm:text-lg font-bold text-ink hover:text-brand-600 transition line-clamp-1"
                            >
                              {entry.title}
                            </Link>

                            <div className="text-xs text-muted mt-0.5 flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-brand-700">
                                Package: {entry.packageName || "Standard"}
                              </span>
                              {entry.city && <span>• 📍 {entry.city}</span>}
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-base sm:text-lg font-extrabold text-brand-700">
                              ₹{Number(entry.lineTotal || 0).toLocaleString("en-IN")}
                            </div>
                            <div className="text-[11px] text-muted">
                              ₹{Number(entry.unitPrice || 0).toLocaleString("en-IN")} / unit
                            </div>
                          </div>
                        </div>

                        {!entry.available && (
                          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>{entry.unavailableReason || "This service is no longer available."}</span>
                          </div>
                        )}

                        {/* Date + Quantity + Actions Controls */}
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-brand-50 items-end">
                          <div className={entry.itemType === "room" ? "sm:col-span-4" : "sm:col-span-5"}>
                            <label className="text-[10px] font-bold uppercase tracking-wider text-muted flex items-center gap-1 mb-1">
                              <Calendar className="w-3 h-3 text-brand-600" />
                              {entry.itemType === "room" ? "Check-In Date *" : "Event Date *"}
                            </label>
                            {isMusicSingerCategory(entry) ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenCalendarId((prev) => (prev === entry._id ? null : entry._id))
                                }
                                className={`w-full px-3 py-1.5 rounded-xl border text-xs font-semibold text-left flex items-center justify-between gap-2 cursor-pointer ${
                                  !entry.serviceDate || !entry.available
                                    ? "border-amber-300 bg-amber-50/50 text-amber-900"
                                    : "border-purple-200 bg-purple-50/40 text-purple-900"
                                }`}
                              >
                                <span className="truncate">
                                  {entry.serviceDate || "Pick Available Date"}
                                </span>
                                <span className="text-[10px] font-bold text-purple-700 shrink-0">
                                  {openCalendarId === entry._id ? "Hide ▲" : "Calendar ▼"}
                                </span>
                              </button>
                            ) : (
                              <input
                                type="date"
                                min={todayStr}
                                value={entry.serviceDate || ""}
                                onChange={(e) => handleDateChange(entry, e.target.value, "serviceDate")}
                                className={`w-full px-3 py-1.5 rounded-xl border text-xs font-medium text-ink focus:outline-none focus:ring-2 focus:ring-brand-500/20 ${
                                  !entry.serviceDate
                                    ? "border-amber-300 bg-amber-50/40"
                                    : "border-brand-200 bg-white"
                                }`}
                              />
                            )}
                          </div>

                          {entry.itemType === "room" && (
                            <div className="sm:col-span-3">
                              <label className="text-[10px] font-bold uppercase tracking-wider text-muted block mb-1">
                                Check-Out
                              </label>
                              <input
                                type="date"
                                min={entry.serviceDate || todayStr}
                                value={entry.endDate || ""}
                                onChange={(e) => handleDateChange(entry, e.target.value, "endDate")}
                                className="w-full px-2.5 py-1.5 rounded-xl border border-brand-200 bg-white text-xs font-medium text-ink focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                              />
                            </div>
                          )}

                          <div className={entry.itemType === "room" ? "sm:col-span-3" : "sm:col-span-4"}>
                            <label className="text-[10px] font-bold uppercase tracking-wider text-muted block mb-1">
                              {entry.packageKey?.includes("plate")
                                ? "Plates / Guests"
                                : entry.itemType === "room"
                                ? "Nights / Qty"
                                : "Quantity"}
                            </label>
                            <div className="inline-flex items-center rounded-xl border border-brand-200 bg-white overflow-hidden">
                              <button
                                type="button"
                                onClick={() => handleQtyChange(entry, entry.quantity - 1)}
                                disabled={entry.quantity <= 1 || cart.mutating}
                                aria-label="Decrease quantity"
                                className="px-2.5 py-1.5 text-ink/70 hover:bg-brand-50 disabled:opacity-40 cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <input
                                type="number"
                                min={1}
                                max={10000}
                                value={entry.quantity}
                                onChange={(e) => {
                                  const v = parseInt(e.target.value, 10);
                                  if (!Number.isNaN(v) && v >= 1) handleQtyChange(entry, v);
                                }}
                                className="w-12 text-center text-xs font-bold text-ink focus:outline-none py-1"
                              />
                              <button
                                type="button"
                                onClick={() => handleQtyChange(entry, entry.quantity + 1)}
                                disabled={cart.mutating}
                                aria-label="Increase quantity"
                                className="px-2.5 py-1.5 text-ink/70 hover:bg-brand-50 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="sm:col-span-2 sm:text-right flex sm:justify-end">
                            <button
                              type="button"
                              onClick={() => handleRemove(entry)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>

                        {/* Optional item note */}
                        <input
                          type="text"
                          value={notesDraft[entry._id] !== undefined ? notesDraft[entry._id] : entry.notes || ""}
                          onChange={(e) =>
                            setNotesDraft((prev) => ({ ...prev, [entry._id]: e.target.value }))
                          }
                          onBlur={() => handleNotesBlur(entry)}
                          placeholder="Add special note for vendor (e.g., ceremony timing, venue preference)..."
                          className="w-full px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50/50 text-xs text-ink placeholder:text-muted/70 focus:outline-none focus:border-brand-300"
                        />

                        {isMusicSingerCategory(entry) && openCalendarId === entry._id && (
                          <div className="pt-2">
                            <MusicAvailabilityCalendar
                              itemId={entry.itemId}
                              mode="customer"
                              compact={true}
                              selectedDate={entry.serviceDate || ""}
                              onSelectDate={async (pickedDate) => {
                                if (!pickedDate) return;
                                await handleDateChange(entry, pickedDate, "serviceDate");
                                setOpenCalendarId(null);
                              }}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Order Summary Sticky Box */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
              <div className="bg-white rounded-3xl border border-brand-200 shadow-lg shadow-brand-500/5 p-5 sm:p-6 space-y-5">
                <h2 className="font-serif text-xl font-bold text-ink border-b border-brand-100 pb-3">
                  Order Summary
                </h2>

                {/* Coupon Box */}
                <form onSubmit={handleApplyCoupon} className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-muted flex items-center gap-1">
                    <Tag className="w-3.5 h-3.5 text-brand-600" /> Promo Code (Try: WEDDING5)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Enter coupon code"
                      className="flex-1 px-3 py-2 rounded-xl border border-brand-200 text-xs font-semibold uppercase tracking-wide focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                    />
                    <button
                      type="submit"
                      disabled={cart.mutating}
                      className="px-4 py-2 rounded-xl bg-ink text-white text-xs font-bold hover:bg-brand-700 transition cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                  {cart.couponCode && cart.discountAmount > 0 && (
                    <div className="text-[11px] font-semibold text-emerald-700 flex items-center justify-between">
                      <span>✓ {cart.couponCode} applied</span>
                      <button
                        type="button"
                        onClick={() => {
                          setCouponInput("");
                          dispatch(applyCartCoupon(""));
                        }}
                        className="text-rose-600 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </form>

                {/* Price Breakdown */}
                <div className="space-y-2.5 text-sm border-t border-brand-50 pt-3">
                  <div className="flex justify-between text-muted">
                    <span>Services Subtotal ({cart.items.length})</span>
                    <span className="font-semibold text-ink">
                      ₹{Number(cart.subtotal || 0).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted">
                    <span>Platform &amp; Booking Protection</span>
                    <span className="font-semibold text-emerald-700">
                      {cart.platformFee > 0 ? `₹${cart.platformFee.toLocaleString("en-IN")}` : "FREE"}
                    </span>
                  </div>
                  {cart.gstAmount > 0 && (
                    <div className="flex justify-between text-muted">
                      <span>Taxes &amp; GST</span>
                      <span className="font-semibold text-ink">
                        ₹{Number(cart.gstAmount).toLocaleString("en-IN")}
                      </span>
                    </div>
                  )}
                  {cart.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Bundle Discount</span>
                      <span>-₹{Number(cart.discountAmount).toLocaleString("en-IN")}</span>
                    </div>
                  )}

                  <div className="flex justify-between items-baseline border-t border-brand-100 pt-3">
                    <span className="font-serif font-bold text-base text-ink">Final Payable</span>
                    <span className="font-serif font-extrabold text-2xl text-brand-700">
                      ₹{Number(cart.totalAmount || 0).toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>

                {/* CTAs */}
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={handleProceedToCheckout}
                    disabled={cart.mutating || cart.items.length === 0}
                    className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 text-white font-bold text-sm shadow-lg shadow-brand-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <span>Proceed to Checkout</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <Link
                    href="/listings"
                    className="w-full py-2.5 px-4 rounded-2xl border border-brand-200 text-ink font-semibold text-xs sm:text-sm hover:bg-brand-50 transition flex items-center justify-center gap-2"
                  >
                    Continue Exploring Services
                  </Link>
                </div>

                <div className="flex items-start gap-2 p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-[11px] text-emerald-900 leading-snug">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <span>
                    Prices are validated securely with verified vendors. Individual bookings are dispatched to each vendor automatically upon payment verification.
                  </span>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}
