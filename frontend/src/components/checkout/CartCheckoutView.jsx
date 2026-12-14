"use client";
import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Link from "@/compat/Link";
import { useRouter } from "@/compat/navigation";
import { ShieldCheck, Lock, Store, Calendar, ArrowLeft, AlertCircle, CreditCard } from "lucide-react";
import api from "@/api/axios";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/ToastProvider";
import { cldUrl } from "@/lib/cloudinary";
import { fetchCart, selectCart } from "@/store/cartSlice";
import { fetchCustomerDashboard, fetchCustomerProfile, selectCustomerProfile } from "@/store/customerSlice";
import MusicAvailabilityCalendar, { isMusicSingerCategory } from "@/components/MusicAvailabilityCalendar";

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export default function CartCheckoutView() {
  const dispatch = useDispatch();
  const router = useRouter();
  const { user } = useAuth();
  const { showToast } = useToast();
  const cart = useSelector(selectCart);
  const profile = useSelector(selectCustomerProfile);

  const [billing, setBilling] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
    notes: "",
  });
  const [dateOverrides, setDateOverrides] = useState({});
  const [openCalendarId, setOpenCalendarId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [idempotencyKey] = useState(() => `chk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);

  const todayStr = useMemo(() => new Date().toISOString().split("T")[0], []);

  useEffect(() => {
    if (user && !cart.hydrated) dispatch(fetchCart());
    if (user && !profile) dispatch(fetchCustomerProfile());
  }, [user, cart.hydrated, profile, dispatch]);

  useEffect(() => {
    if (user || profile) {
      setBilling((prev) => ({
        name: prev.name || profile?.fullName || user?.name || "",
        email: prev.email || profile?.email || user?.email || "",
        phone: prev.phone || profile?.phone || user?.phone || "",
        address: prev.address || profile?.formattedAddress || "",
        notes: prev.notes || "",
      }));
    }
  }, [user, profile]);

  const handlePayNow = async (e) => {
    e.preventDefault();
    setError("");

    if (!user) {
      router.push("/login?next=/checkout?mode=cart");
      return;
    }

    const activeItems = cart.items.filter((i) => i.available !== false);
    if (activeItems.length === 0) {
      setError("No available services in your cart.");
      return;
    }

    for (const item of activeItems) {
      const chosenDate = dateOverrides[item._id] || item.serviceDate;
      if (!chosenDate) {
        setError(`Please select a service date for "${item.title}".`);
        return;
      }
    }

    setBusy(true);
    try {
      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded || !window.Razorpay) {
        throw new Error("Razorpay SDK failed to load. Check your network connection.");
      }

      const { data: createRes } = await api.post("/api/payment/checkout/create-order", {
        source: "cart",
        couponCode: cart.couponCode || "",
        idempotencyKey,
        billingDetails: {
          name: billing.name.trim(),
          email: billing.email.trim(),
          phone: billing.phone.trim(),
          address: billing.address.trim(),
          notes: billing.notes.trim(),
        },
        dateOverrides,
      });

      if (!createRes?.ok) {
        throw new Error(createRes?.error || "Could not create Razorpay checkout order.");
      }

      const orderData = createRes.data;

      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        order_id: orderData.orderId,
        name: "Beplanr (FlipsAura)",
        description: `Wedding Booking (${orderData.summary?.itemsCount || activeItems.length} Services)`,
        prefill: {
          name: billing.name.trim(),
          email: billing.email.trim(),
          contact: billing.phone.trim(),
        },
        theme: { color: "#e63f87" },
        handler: async (resp) => {
          try {
            const { data: verifyRes } = await api.post("/api/payment/checkout/verify", {
              checkoutOrderId: orderData.checkoutOrderId,
              razorpay_order_id: resp.razorpay_order_id,
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_signature: resp.razorpay_signature,
            });
            if (verifyRes?.ok) {
              await Promise.all([
                dispatch(fetchCart()),
                dispatch(fetchCustomerDashboard()),
              ]);
              showToast("Payment verified! Bookings confirmed with vendors.", "success");
              router.push(`/booking-success?orderId=${orderData.checkoutOrderId}`);
            } else {
              setError(verifyRes?.error || "Payment verification failed.");
            }
          } catch (err) {
            setError(err?.response?.data?.error || err.message || "Payment verification failed.");
          } finally {
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => setBusy(false),
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", async (resp) => {
        const reason = resp?.error?.description || "Payment declined or failed.";
        try {
          await api.post("/api/payment/checkout/fail", {
            checkoutOrderId: orderData.checkoutOrderId,
            razorpay_order_id: orderData.orderId,
            reason,
          });
        } catch {
          // ignore logging error
        }
        setError(`${reason} Your cart items are preserved — you can safely retry payment.`);
        showToast("Payment failed. Cart items preserved.", "error");
        setBusy(false);
      });
      rzp.open();
    } catch (err) {
      setError(err?.response?.data?.error || err.message || "Checkout initialization failed.");
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="font-serif text-2xl font-bold text-ink">Please Sign In to Checkout</h2>
        <p className="text-sm text-muted">Authenticate first to complete multi-vendor wedding payments.</p>
        <Link
          href="/login?next=/checkout?mode=cart"
          className="inline-block px-6 py-3 rounded-xl bg-brand-600 text-white font-bold text-sm"
        >
          Sign In →
        </Link>
      </div>
    );
  }

  if (cart.loading && !cart.hydrated) {
    return (
      <div className="max-w-container mx-auto px-4 py-16 text-center text-brand-600 font-semibold animate-pulse">
        Validating services &amp; preparing secure checkout...
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="font-serif text-2xl font-bold text-ink">Your Cart is Empty</h2>
        <p className="text-sm text-muted">Explore wedding venues and services to add items to your cart.</p>
        <Link
          href="/listings"
          className="inline-block px-6 py-3 rounded-xl bg-brand-600 text-white font-bold text-sm"
        >
          Browse Services →
        </Link>
      </div>
    );
  }

  return (
    <section className="py-8 sm:py-12 bg-surface min-h-[82vh]">
      <div className="max-w-container mx-auto px-4 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <Link
              href="/cart"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:text-brand-900 mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Cart
            </Link>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink">
              Multi-Vendor Secure Checkout
            </h1>
            <p className="text-xs sm:text-sm text-muted">
              Review your contact details and pay once via Razorpay. Each vendor receives their individual booking immediately.
            </p>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
            <Lock className="w-3.5 h-3.5" /> 256-Bit Secured by Razorpay
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-medium flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handlePayNow} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Billing Details + Service Review */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-3xl border border-brand-100 p-5 sm:p-7 shadow-2xs space-y-4">
              <h2 className="font-serif text-xl font-bold text-ink border-b border-brand-50 pb-3">
                1. Customer &amp; Event Contact Details
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-ink block mb-1">Full Name *</label>
                  <input
                    required
                    type="text"
                    value={billing.name}
                    onChange={(e) => setBilling((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Your full name"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-ink block mb-1">Mobile / WhatsApp *</label>
                  <input
                    required
                    type="tel"
                    value={billing.phone}
                    onChange={(e) => setBilling((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="10-digit mobile number"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-ink block mb-1">Email Address *</label>
                  <input
                    required
                    type="email"
                    value={billing.email}
                    onChange={(e) => setBilling((p) => ({ ...p, email: e.target.value }))}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-ink block mb-1">Event / Venue Address</label>
                  <input
                    type="text"
                    value={billing.address}
                    onChange={(e) => setBilling((p) => ({ ...p, address: e.target.value }))}
                    placeholder="Wedding hall / city / full venue address"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-ink block mb-1">Overall Order Notes (Optional)</label>
                  <textarea
                    rows={2}
                    value={billing.notes}
                    onChange={(e) => setBilling((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Share ceremony timings or coordination notes..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 resize-none"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-brand-100 p-5 sm:p-7 shadow-2xs space-y-4">
              <h2 className="font-serif text-xl font-bold text-ink border-b border-brand-50 pb-3">
                2. Selected Services ({cart.items.length})
              </h2>
              <div className="space-y-3">
                {cart.items.map((item) => {
                  const activeDate = dateOverrides[item._id] ?? item.serviceDate ?? "";
                  return (
                    <div
                      key={item._id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl border border-brand-100 bg-brand-50/20"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={
                            item.image
                              ? cldUrl(item.image, "f_auto,q_auto,w_200")
                              : "/images/categories/venues.webp"
                          }
                          alt={item.title}
                          className="w-16 h-16 rounded-xl object-cover border border-brand-100 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-ink truncate">{item.title}</div>
                          <div className="text-[11px] text-muted flex items-center gap-1.5 flex-wrap">
                            <span className="inline-flex items-center gap-1 font-medium text-ink/80">
                              <Store className="w-3 h-3 text-brand-600" />
                              {item.vendorName}
                            </span>
                            <span>•</span>
                            <span>{item.packageName}</span>
                            <span>• Qty {item.quantity}</span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-brand-600" />
                            {isMusicSingerCategory(item) ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenCalendarId((prev) => (prev === item._id ? null : item._id))
                                }
                                className="px-2.5 py-1 rounded-lg border border-purple-200 bg-purple-50/60 hover:bg-purple-100/70 text-xs font-semibold text-purple-900 cursor-pointer"
                              >
                                {activeDate || "Pick Available Date"} • {openCalendarId === item._id ? "Hide ▲" : "Calendar ▼"}
                              </button>
                            ) : (
                              <input
                                type="date"
                                required
                                min={todayStr}
                                value={activeDate}
                                onChange={(e) =>
                                  setDateOverrides((prev) => ({
                                    ...prev,
                                    [item._id]: e.target.value,
                                  }))
                                }
                                className="px-2 py-1 rounded-lg border border-brand-200 bg-white text-xs font-medium text-ink"
                              />
                            )}
                          </div>
                          {isMusicSingerCategory(item) && openCalendarId === item._id && (
                            <div className="mt-2">
                              <MusicAvailabilityCalendar
                                itemId={item.itemId}
                                mode="customer"
                                compact={true}
                                selectedDate={activeDate}
                                onSelectDate={(pickedDate) => {
                                  if (!pickedDate) return;
                                  setDateOverrides((prev) => ({
                                    ...prev,
                                    [item._id]: pickedDate,
                                  }));
                                  setOpenCalendarId(null);
                                }}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-bold text-base text-brand-700">
                          ₹{Number(item.lineTotal || 0).toLocaleString("en-IN")}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Payment Summary */}
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <div className="bg-white rounded-3xl border border-brand-200 shadow-xl shadow-brand-500/5 p-6 space-y-5">
              <h2 className="font-serif text-xl font-bold text-ink border-b border-brand-100 pb-3">
                Payment Breakdown
              </h2>

              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between text-muted">
                  <span>Services Subtotal</span>
                  <span className="font-semibold text-ink">
                    ₹{Number(cart.subtotal || 0).toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex justify-between text-muted">
                  <span>Platform Fee</span>
                  <span className="font-semibold text-emerald-700">
                    {cart.platformFee > 0 ? `₹${cart.platformFee.toLocaleString("en-IN")}` : "FREE"}
                  </span>
                </div>
                {cart.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Discount ({cart.couponCode})</span>
                    <span>-₹{Number(cart.discountAmount).toLocaleString("en-IN")}</span>
                  </div>
                )}

                <div className="flex justify-between items-baseline border-t border-brand-100 pt-3">
                  <span className="font-serif text-base font-bold text-ink">Total Payable</span>
                  <span className="font-serif text-3xl font-extrabold text-brand-700">
                    ₹{Number(cart.totalAmount || 0).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 text-white font-bold text-base shadow-lg shadow-brand-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <CreditCard className="w-5 h-5" />
                <span>
                  {busy
                    ? "Processing Razorpay Payment..."
                    : `Pay ₹${Number(cart.totalAmount || 0).toLocaleString("en-IN")} Securely`}
                </span>
              </button>

              <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-brand-50/50 border border-brand-100 text-xs text-ink/80">
                <ShieldCheck className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                <span>
                  Server-verified pricing &amp; availability checks run automatically before creating your Razorpay order. If payment fails, your cart stays intact for retry.
                </span>
              </div>
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}
