"use client";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  Clock,
  Lock,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { useRouter } from "@/compat/navigation";
import Link from "@/compat/Link";
import { useAuth } from "@/context/AuthContext";
import api from "@/api/axios";
import {
  executeRazorpayBookingPayment,
  getStudioDisplayName,
  isStudioVerified,
} from "@/utils/razorpayBooking";

const PACKAGE_TIERS = [
  { key: "basic", label: "Basic" },
  { key: "standard", label: "Standard" },
  { key: "premium", label: "Premium" },
  { key: "luxury", label: "Luxury" },
];

const OCCASION_OPTIONS = [
  "Full Wedding & Reception",
  "Pre-Wedding Shoot",
  "Engagement / Roka",
  "Haldi & Sangeet",
  "Wedding Reception",
  "Other Ceremony",
];

const TIME_PRESETS = ["09:00 AM", "01:00 PM", "04:30 PM", "06:30 PM", "Full Day"];

function getTodayIst() {
  try {
    return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  } catch {
    return new Date().toISOString().split("T")[0];
  }
}

export default function PhotographyCheckoutView({
  item,
  initialPackageKey = "",
  initialPackageName = "",
  initialBookingId = "",
}) {
  const router = useRouter();
  const { user } = useAuth();
  const todayStr = useMemo(() => getTodayIst(), []);

  // Resolve available packages strictly from backend Item data (never query price)
  const availablePackages = useMemo(() => {
    const pkgs = item?.photographyPackages || {};
    return PACKAGE_TIERS.map((t) => {
      const data = pkgs[t.key];
      const price = Math.round(Number(data?.price || 0));
      if (!data || !Number.isFinite(price) || price <= 0) return null;
      return {
        key: t.key,
        label: t.label,
        title: data.title || `${t.label} Wedding Package`,
        description: data.description || "",
        deliverables: Array.isArray(data.deliverables) ? data.deliverables.filter(Boolean) : [],
        price,
      };
    }).filter(Boolean);
  }, [item]);

  const [selectedPkgKey, setSelectedPkgKey] = useState("");
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    eventDate: "",
    eventTime: "06:30 PM",
    occasionType: OCCASION_OPTIONS[0],
    address: "",
    notes: "",
  });

  const [activeBooking, setActiveBooking] = useState(null);
  const [duplicateConflict, setDuplicateConflict] = useState(null);
  const [busy, setBusy] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [statusNotice, setStatusNotice] = useState({ type: "", message: "" });
  const [quoteSubmitted, setQuoteSubmitted] = useState(false);

  // Sync default selected package from URL param or backend tiers
  useEffect(() => {
    if (!item) return;
    if (availablePackages.length === 0) {
      setSelectedPkgKey("");
      return;
    }
    const cleanInitKey = String(initialPackageKey || "").trim().toLowerCase();
    const matchedByKey = availablePackages.find((p) => p.key === cleanInitKey);
    if (matchedByKey) {
      setSelectedPkgKey(matchedByKey.key);
      return;
    }
    const cleanInitName = String(initialPackageName || "").trim().toLowerCase();
    const matchedByTitle = cleanInitName
      ? availablePackages.find(
          (p) => p.title.toLowerCase() === cleanInitName || cleanInitName.includes(p.key)
        )
      : null;
    if (matchedByTitle) {
      setSelectedPkgKey(matchedByTitle.key);
      return;
    }
    const std = availablePackages.find((p) => p.key === "standard") || availablePackages[0];
    setSelectedPkgKey(std.key);
  }, [item, availablePackages, initialPackageKey, initialPackageName]);

  // Pre-fill customer info from logged-in user
  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      name: prev.name || user.name || "",
      email: prev.email || user.email || "",
      phone: prev.phone || user.phone || "",
    }));
  }, [user]);

  // Optional hydration if returning with an existing pending bookingId
  useEffect(() => {
    if (!initialBookingId || !user) return;
    let cancelled = false;
    (async () => {
      try {
        const { data: res } = await api.get(`/api/bookings/${initialBookingId}`);
        const b = res?.data?.booking;
        if (cancelled || !b) return;
        if (b.status === "paid" || b.status === "confirmed") {
          router.replace(`/bookings/${b._id}/confirmation`);
          return;
        }
        setActiveBooking(b);
        if (b.packageDetails?.packageKey) {
          setSelectedPkgKey(b.packageDetails.packageKey);
        }
        setForm((prev) => ({
          ...prev,
          name: b.name || prev.name,
          phone: b.phone || prev.phone,
          email: b.email || prev.email,
          eventDate: b.eventDate || prev.eventDate,
          eventTime: b.eventTime || prev.eventTime,
          occasionType: b.occasionType || prev.occasionType,
          address: b.address || prev.address,
          notes: b.notes || prev.notes,
        }));
      } catch {
        // Ignore if unreadable; user can still submit cleanly
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialBookingId, user, router]);

  const selectedPackage = useMemo(() => {
    if (availablePackages.length > 0) {
      return availablePackages.find((p) => p.key === selectedPkgKey) || availablePackages[0];
    }
    const basePrice = Math.round(Number(item?.price || 0));
    if (basePrice > 0) {
      return {
        key: "",
        label: "Signature",
        title: initialPackageName || item?.title || "Photography Package",
        description: item?.about || "",
        deliverables: [],
        price: basePrice,
      };
    }
    return null;
  }, [availablePackages, selectedPkgKey, item, initialPackageName]);

  const activeBookingMatchesSelection = Boolean(
    activeBooking &&
    activeBooking.status === "pending" &&
    String(activeBooking.packageDetails?.packageKey || "") === String(selectedPackage?.key || "")
  );

  // Always prefer backend-returned authoritative pricing once a matching booking record exists
  const displayPricing = useMemo(() => {
    if (
      activeBookingMatchesSelection &&
      activeBooking?.pricingBreakdown &&
      Number(activeBooking.pricingBreakdown.totalPayable) > 0
    ) {
      return {
        basePrice: Number(activeBooking.pricingBreakdown.basePrice || activeBooking.amount || 0),
        taxInclusive: Boolean(activeBooking.pricingBreakdown.taxInclusive ?? true),
        discountAmount: Number(activeBooking.pricingBreakdown.discountAmount || 0),
        totalPayable: Number(activeBooking.amount || activeBooking.pricingBreakdown.totalPayable || 0),
        verifiedOnServer: true,
      };
    }
    const pkgPrice = Number(selectedPackage?.price || 0);
    return {
      basePrice: pkgPrice,
      taxInclusive: true,
      discountAmount: 0,
      totalPayable: pkgPrice,
      verifiedOnServer: false,
    };
  }, [activeBooking, activeBookingMatchesSelection, selectedPackage]);

  const vendor = item?.vendor || {};
  const studioName = getStudioDisplayName(item, vendor);
  const studioVerified = isStudioVerified(vendor);
  const coverImage = item?.images?.[0] || vendor?.vendorProfile?.profilePhoto || "";
  const studioLocation = [item?.city, item?.state].filter(Boolean).join(", ") || "Pan India";

  const redirectToLogin = () => {
    const currentPath =
      typeof window !== "undefined" ? window.location.pathname + window.location.search : "/checkout";
    router.push(`/login?next=${encodeURIComponent(currentPath)}`);
  };

  const launchPaymentForBooking = async (bookingDoc) => {
    await executeRazorpayBookingPayment({
      booking: bookingDoc,
      prefill: {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
      },
      description: `${studioName} — ${bookingDoc.packageDetails?.title || selectedPackage?.title || "Photography"}`,
      onVerifying: (state) => setVerifying(state),
      onSuccess: (verifiedBooking) => {
        setBusy(false);
        setStatusNotice({ type: "", message: "" });
        router.push(`/bookings/${verifiedBooking._id}/confirmation`);
      },
      onFailure: (msg) => {
        setBusy(false);
        setStatusNotice({ type: "error", message: msg });
      },
      onCancel: (msg) => {
        setBusy(false);
        setStatusNotice({ type: "warning", message: msg });
      },
    });
  };

  const handleCheckoutSubmit = async (e) => {
    e.preventDefault();
    if (busy || verifying) return;
    setStatusNotice({ type: "", message: "" });
    setDuplicateConflict(null);

    if (!user) {
      redirectToLogin();
      return;
    }

    const cleanCustName = form.name.trim();
    const cleanEmail = form.email.trim().toLowerCase();
    let normalizedPhone = form.phone.replace(/[\s\-().+]/g, "");
    if (normalizedPhone.length === 12 && normalizedPhone.startsWith("91")) {
      normalizedPhone = normalizedPhone.slice(2);
    } else if (normalizedPhone.length === 11 && normalizedPhone.startsWith("0")) {
      normalizedPhone = normalizedPhone.slice(1);
    }

    if (cleanCustName.length < 2) {
      setStatusNotice({ type: "error", message: "Please enter your full name." });
      return;
    }
    if (!/^\d{10}$/.test(normalizedPhone)) {
      setStatusNotice({
        type: "error",
        message: "Please enter a valid 10-digit Indian mobile number.",
      });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setStatusNotice({
        type: "error",
        message: "Please enter a valid email address for your booking receipt.",
      });
      return;
    }
    if (!form.eventDate) {
      setStatusNotice({ type: "error", message: "Please choose your shoot / event date." });
      return;
    }
    if (form.eventDate < todayStr) {
      setStatusNotice({ type: "error", message: "Event date cannot be in the past." });
      return;
    }
    if (!form.address.trim()) {
      setStatusNotice({ type: "error", message: "Please enter the shoot venue or location address." });
      return;
    }

    // Price on Request fallback (₹0 packages)
    if (!selectedPackage || displayPricing.totalPayable <= 0) {
      setBusy(true);
      try {
        const { data: eqRes } = await api.post("/api/enquiries", {
          item: item._id,
          customerName: cleanCustName,
          customerPhone: normalizedPhone,
          customerEmail: cleanEmail,
          eventDate: form.eventDate,
          selectedPackage: selectedPackage?.title || initialPackageName || "Photography Inquiry",
          notes: `Occasion: ${form.occasionType} • Time: ${form.eventTime} • Location: ${form.address.trim()} ${
            form.notes.trim() ? `• ${form.notes.trim()}` : ""
          }`,
        });
        if (!eqRes?.ok) throw new Error(eqRes?.error || "Could not submit quote enquiry.");
        setQuoteSubmitted(true);
      } catch (err) {
        setStatusNotice({
          type: "error",
          message: err?.response?.data?.error || err.message || "Could not submit quote request.",
        });
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    try {
      // Create OR reuse existing pending booking on the server (server locks authoritative price)
      const { data: bookingRes } = await api.post("/api/bookings", {
        itemId: item._id,
        packageKey: selectedPackage.key || undefined,
        packageTitle: selectedPackage.title || undefined,
        name: cleanCustName,
        email: cleanEmail,
        phone: normalizedPhone,
        eventDate: form.eventDate,
        eventTime: form.eventTime.trim(),
        occasionType: form.occasionType,
        address: form.address.trim(),
        notes: form.notes.trim(),
      });

      if (!bookingRes?.ok || !bookingRes?.data?.booking) {
        throw new Error(bookingRes?.error || "Unable to initialize booking.");
      }

      const createdOrReusedBooking = bookingRes.data.booking;
      setActiveBooking(createdOrReusedBooking);

      if (
        createdOrReusedBooking.status === "paid" ||
        createdOrReusedBooking.status === "confirmed"
      ) {
        router.replace(`/bookings/${createdOrReusedBooking._id}/confirmation`);
        return;
      }

      await launchPaymentForBooking(createdOrReusedBooking);
    } catch (err) {
      const respData = err?.response?.data;
      if (err?.response?.status === 409 && respData?.duplicateBooking && respData?.data?.existingBookingId) {
        setDuplicateConflict({
          bookingId: respData.data.existingBookingId,
          bookingReference: respData.data.bookingReference || "",
          message: respData.error,
        });
      } else {
        setStatusNotice({
          type: "error",
          message: respData?.error || err.message || "Could not start payment. Please try again.",
        });
      }
      setBusy(false);
    }
  };

  return (
    <section className="min-h-screen bg-ivory py-8 md:py-12">
      <div className="max-w-container mx-auto px-4 sm:px-6">
        {/* Top Breadcrumb */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/product/${item?._id}`}
            className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-muted hover:text-wine transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to {studioName}</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/50 bg-champagne/70 px-3 py-1 font-royal text-[11px] font-semibold uppercase tracking-[0.16em] text-wine">
            <Sparkles className="w-3.5 h-3.5 text-wine" />
            Editorial Photography Checkout
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT COLUMN: Editorial Checkout Form */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-3xl border border-gold/40 bg-alabaster p-6 sm:p-8 shadow-[0_14px_40px_rgba(42,23,38,0.06)]">
              {/* Heading */}
              <div className="border-b border-champagne pb-5 mb-6">
                <p className="font-royal text-[11px] uppercase tracking-[0.2em] text-wine/80 font-semibold">
                  Curated Wedding Reserve
                </p>
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink mt-1 tracking-tight">
                  Reserve Your Photographer
                </h1>
                <p className="font-editorial text-base text-muted mt-1">
                  Transparent package pricing with GST included, protected by Razorpay verification.
                </p>
              </div>

              {/* Login Prompt */}
              {!user && (
                <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs sm:text-sm text-amber-950">
                    <span className="font-bold">Sign in required:</span> Please sign in to lock your shoot date and complete verified checkout.
                  </div>
                  <button
                    type="button"
                    onClick={redirectToLogin}
                    className="px-4 py-2 rounded-xl bg-wine hover:bg-[#701631] text-white text-xs font-bold tracking-wide transition cursor-pointer shrink-0"
                  >
                    Sign In to Continue
                  </button>
                </div>
              )}

              {/* Duplicate Confirmed Conflict */}
              {duplicateConflict && (
                <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 space-y-2.5">
                  <div className="flex items-start gap-2.5 text-emerald-950">
                    <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-bold">Already Confirmed Booking Found</p>
                      <p className="text-xs text-emerald-900 mt-0.5">
                        {duplicateConflict.message}{" "}
                        {duplicateConflict.bookingReference && (
                          <span className="font-mono font-semibold">({duplicateConflict.bookingReference})</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <Link
                    href={`/bookings/${duplicateConflict.bookingId}/confirmation`}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-4 py-2 text-xs font-bold text-white transition"
                  >
                    View Booking Confirmation
                  </Link>
                </div>
              )}

              {/* Active Pending Retry Banner — ONLY shown when activeBooking matches selected package */}
              {activeBookingMatchesSelection ? (
                <div className="mb-6 rounded-2xl border border-gold/60 bg-champagne/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-900">
                        Pending Payment Saved
                      </span>
                      {activeBooking.bookingReference && (
                        <span className="font-mono text-xs font-bold text-ink">
                          {activeBooking.bookingReference}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-ink">
                      {activeBooking.packageDetails?.title || selectedPackage?.title} —{" "}
                      <span className="font-bold text-wine">
                        ₹{Number(activeBooking.amount || 0).toLocaleString("en-IN")}
                      </span>
                    </p>
                    <p className="text-xs text-muted">
                      Same booking reference will be reused so you are never charged or booked twice.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy || verifying}
                    onClick={() => {
                      setBusy(true);
                      setStatusNotice({ type: "", message: "" });
                      launchPaymentForBooking(activeBooking).catch((err) => {
                        setBusy(false);
                        setStatusNotice({
                          type: "error",
                          message: err?.response?.data?.error || err.message || "Retry failed.",
                        });
                      });
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-wine hover:bg-[#701631] px-4 py-2 text-xs font-bold text-white transition cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      Retry {selectedPackage?.label || "Package"} (₹
                      {Number(activeBooking.amount || 0).toLocaleString("en-IN")})
                    </span>
                  </button>
                </div>
              ) : activeBooking && activeBooking.status === "pending" ? (
                <div className="mb-6 rounded-2xl border border-gold/40 bg-ivory p-3.5 text-xs text-muted">
                  You have a separate unpaid draft for{" "}
                  <strong className="text-ink">
                    {activeBooking.packageDetails?.title || "another package"}
                  </strong>{" "}
                  (₹{Number(activeBooking.amount || 0).toLocaleString("en-IN")}). Submitting below
                  will reserve your newly selected{" "}
                  <strong className="text-wine">{selectedPackage?.title}</strong> package instead.
                </div>
              ) : null}

              {/* Status Alert (Error / Cancellation) */}
              {statusNotice.message && (
                <div
                  role="alert"
                  className={`mb-6 rounded-2xl border p-4 text-sm flex items-start gap-2.5 ${
                    statusNotice.type === "warning"
                      ? "bg-amber-50 border-amber-200 text-amber-900"
                      : "bg-rose-50 border-rose-200 text-rose-800"
                  }`}
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>{statusNotice.message}</div>
                </div>
              )}

              {/* Quote Confirmation (₹0 only) */}
              {quoteSubmitted && (
                <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">
                  Your custom photography quote enquiry has been submitted. Our concierge and studio partner will contact you shortly.
                </div>
              )}

              <form onSubmit={handleCheckoutSubmit} className="space-y-6" noValidate>
                {/* 1. Package Tier Selection */}
                {availablePackages.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold uppercase tracking-[0.14em] text-ink flex items-center gap-1.5">
                        <Camera className="w-3.5 h-3.5 text-wine" />
                        <span>1. Selected Photography Package</span>
                      </label>
                      <span className="text-[11px] font-semibold text-emerald-700">
                        GST Included • Fixed Tariff
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {availablePackages.map((pkg) => {
                        const isSelected = selectedPackage?.key === pkg.key;
                        return (
                          <button
                            key={pkg.key}
                            type="button"
                            onClick={() => setSelectedPkgKey(pkg.key)}
                            className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                              isSelected
                                ? "border-wine bg-champagne/40 ring-1 ring-wine shadow-sm"
                                : "border-gold/35 bg-white hover:border-gold hover:bg-ivory"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span className="font-royal text-[10px] font-bold uppercase tracking-widest text-wine">
                                {pkg.label}
                              </span>
                              {isSelected && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-wine text-white px-2 py-0.5 text-[10px] font-bold">
                                  <Check className="w-2.5 h-2.5" /> Selected
                                </span>
                              )}
                            </div>
                            <div className="font-serif font-bold text-ink text-sm line-clamp-1">
                              {pkg.title}
                            </div>
                            <div className="text-base font-bold text-wine mt-1">
                              ₹{pkg.price.toLocaleString("en-IN")}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 2. Event Schedule & Venue Details */}
                <div className="space-y-4 rounded-2xl border border-gold/30 bg-white/80 p-4 sm:p-5">
                  <div className="text-xs font-bold uppercase tracking-[0.14em] text-ink flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-wine" />
                    <span>2. Event Schedule &amp; Shoot Location</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="photo-event-date" className="block text-xs font-semibold text-ink mb-1.5">
                        Shoot / Event Date *
                      </label>
                      <input
                        id="photo-event-date"
                        type="date"
                        required
                        min={todayStr}
                        value={form.eventDate}
                        onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
                        className="w-full rounded-xl border border-gold/45 bg-alabaster px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/30 focus:border-wine transition"
                      />
                    </div>

                    <div>
                      <label htmlFor="photo-event-time" className="block text-xs font-semibold text-ink mb-1.5">
                        Preferred Start Time / Slot
                      </label>
                      <div className="relative">
                        <Clock className="w-4 h-4 text-muted absolute left-3 top-3 pointer-events-none" />
                        <input
                          id="photo-event-time"
                          type="text"
                          value={form.eventTime}
                          onChange={(e) => setForm({ ...form, eventTime: e.target.value })}
                          placeholder="e.g. 06:30 PM"
                          className="w-full rounded-xl border border-gold/45 bg-alabaster pl-9 pr-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/30 focus:border-wine transition"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {TIME_PRESETS.map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => setForm({ ...form, eventTime: slot })}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                              form.eventTime === slot
                                ? "bg-wine text-white border-wine"
                                : "bg-ivory text-muted border-gold/35 hover:text-ink"
                            }`}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Occasion Pills */}
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-2">
                      Ceremony / Occasion Type
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {OCCASION_OPTIONS.map((occ) => (
                        <button
                          key={occ}
                          type="button"
                          onClick={() => setForm({ ...form, occasionType: occ })}
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                            form.occasionType === occ
                              ? "bg-wine text-white border-wine shadow-xs font-semibold"
                              : "bg-alabaster text-ink border-gold/40 hover:bg-champagne/40"
                          }`}
                        >
                          {occ}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Shoot Address */}
                  <div>
                    <label htmlFor="photo-event-address" className="block text-xs font-semibold text-ink mb-1.5">
                      Shoot Venue / Event Location Address *
                    </label>
                    <textarea
                      id="photo-event-address"
                      rows={2}
                      required
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      placeholder="Enter banquet name, hotel, outdoor shoot venue, or complete event address with city"
                      className="w-full rounded-xl border border-gold/45 bg-alabaster px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/60 focus:outline-none focus:ring-2 focus:ring-wine/30 focus:border-wine transition"
                    />
                  </div>

                  {/* Special Notes */}
                  <div>
                    <label htmlFor="photo-notes" className="block text-xs font-semibold text-ink mb-1.5">
                      Photography Brief / Special Requests (Optional)
                    </label>
                    <textarea
                      id="photo-notes"
                      rows={2}
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      placeholder="e.g. Focus on candid bridal moments, drone venue shots before sunset..."
                      className="w-full rounded-xl border border-gold/45 bg-alabaster px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/60 focus:outline-none focus:ring-2 focus:ring-wine/30 focus:border-wine transition"
                    />
                  </div>
                </div>

                {/* 3. Customer Contact Info */}
                <div className="space-y-4 rounded-2xl border border-gold/30 bg-white/80 p-4 sm:p-5">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold uppercase tracking-[0.14em] text-ink flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-wine" />
                      <span>3. Customer Contact Information</span>
                    </div>
                    {user && (
                      <span className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                        <Check className="w-3 h-3" /> Verified Session
                      </span>
                    )}
                  </div>

                  <div>
                    <label htmlFor="photo-cust-name" className="block text-xs font-semibold text-ink mb-1.5">
                      Full Name *
                    </label>
                    <input
                      id="photo-cust-name"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Enter full name for receipt"
                      className="w-full rounded-xl border border-gold/45 bg-alabaster px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/30 focus:border-wine transition"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="photo-cust-phone" className="block text-xs font-semibold text-ink mb-1.5">
                        Mobile Number *
                      </label>
                      <input
                        id="photo-cust-phone"
                        type="tel"
                        required
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        placeholder="10-digit WhatsApp/mobile"
                        className="w-full rounded-xl border border-gold/45 bg-alabaster px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/30 focus:border-wine transition"
                      />
                    </div>
                    <div>
                      <label htmlFor="photo-cust-email" className="block text-xs font-semibold text-ink mb-1.5">
                        Email Address *
                      </label>
                      <input
                        id="photo-cust-email"
                        type="email"
                        required
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        placeholder="For booking confirmation & receipt"
                        className="w-full rounded-xl border border-gold/45 bg-alabaster px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-wine/30 focus:border-wine transition"
                      />
                    </div>
                  </div>
                </div>

                {/* Submit CTA */}
                <button
                  type="submit"
                  disabled={busy || verifying}
                  className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-wine to-[#A4244B] hover:from-[#761734] hover:to-wine text-white font-bold text-sm sm:text-base shadow-[0_10px_28px_rgba(139,30,63,0.28)] transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                >
                  <Lock className="w-4 h-4" />
                  <span>
                    {verifying
                      ? "Verifying Payment with Server…"
                      : busy
                        ? "Initializing Secure Checkout…"
                        : !user
                          ? "Sign In to Reserve Package"
                          : displayPricing.totalPayable <= 0
                            ? "Request Custom Photography Quote"
                            : activeBookingMatchesSelection
                              ? `Complete Payment — ₹${displayPricing.totalPayable.toLocaleString("en-IN")}`
                              : `Pay ₹${displayPricing.totalPayable.toLocaleString("en-IN")} Securely via Razorpay`}
                  </span>
                </button>
              </form>
            </div>
          </div>

          {/* RIGHT COLUMN: Luxury Package & Studio Summary Card */}
          <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
            <div className="rounded-3xl border border-gold/50 bg-alabaster p-6 sm:p-7 shadow-[0_16px_42px_rgba(42,23,38,0.08)] space-y-5">
              {/* Studio Profile Header */}
              <div className="flex items-start gap-4 pb-5 border-b border-champagne">
                {coverImage ? (
                  <img
                    src={coverImage}
                    alt={studioName}
                    className="w-20 h-20 rounded-2xl object-cover border border-gold/40 shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-champagne border border-gold/40 flex items-center justify-center text-wine shrink-0">
                    <Camera className="w-7 h-7" />
                  </div>
                )}
                <div className="min-w-0 space-y-1">
                  <span className="font-royal text-[10px] font-bold uppercase tracking-[0.18em] text-wine/80 block">
                    Photographer Studio
                  </span>
                  <h2 className="font-serif text-lg font-bold text-ink leading-snug line-clamp-2">
                    {studioName}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-wine" />
                      {studioLocation}
                    </span>
                  </div>
                  {studioVerified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 mt-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Verified Studio Partner
                    </span>
                  )}
                </div>
              </div>

              {/* Selected Package Overview & Deliverables */}
              {selectedPackage && (
                <div className="rounded-2xl border border-gold/35 bg-ivory p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-royal text-[10px] font-bold uppercase tracking-widest text-wine">
                        {selectedPackage.label} Tier
                      </span>
                      <h3 className="font-serif text-base font-bold text-ink">
                        {selectedPackage.title}
                      </h3>
                    </div>
                    <span className="font-serif text-base font-bold text-wine shrink-0">
                      ₹{displayPricing.basePrice.toLocaleString("en-IN")}
                    </span>
                  </div>

                  {selectedPackage.description && (
                    <p className="text-xs text-muted leading-relaxed">
                      {selectedPackage.description}
                    </p>
                  )}

                  {selectedPackage.deliverables?.length > 0 && (
                    <div className="pt-2 border-t border-champagne space-y-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-ink/80 block">
                        Included Deliverables
                      </span>
                      <ul className="space-y-1.5">
                        {selectedPackage.deliverables.map((deliv, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-xs text-ink/90">
                            <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                            <span>{deliv}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Live Event Summary */}
              <div className="rounded-2xl border border-champagne bg-white/80 p-4 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-muted">Occasion</span>
                  <span className="font-semibold text-ink text-right">{form.occasionType}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted">Event Date</span>
                  <span className="font-semibold text-wine text-right">
                    {form.eventDate || "Select event date"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted">Shoot Slot</span>
                  <span className="font-semibold text-ink text-right">{form.eventTime || "Flexible"}</span>
                </div>
                {activeBookingMatchesSelection && activeBooking?.bookingReference && (
                  <div className="flex justify-between gap-2 pt-1 border-t border-champagne">
                    <span className="text-muted">Booking Reference</span>
                    <span className="font-mono font-bold text-ink">{activeBooking.bookingReference}</span>
                  </div>
                )}
              </div>

              {/* Itemized Price Breakdown */}
              <div className="space-y-2.5 pt-2 text-sm">
                <div className="flex items-center justify-between text-muted">
                  <span>Base Package Amount</span>
                  <span className="font-semibold text-ink">
                    {displayPricing.totalPayable > 0
                      ? `₹${displayPricing.basePrice.toLocaleString("en-IN")}`
                      : "On Request"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>GST &amp; Taxes</span>
                  <span className="font-semibold text-emerald-700">Included in package (₹0 extra)</span>
                </div>
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>Promo Discount (Unavailable)</span>
                  <span className="font-semibold text-ink">₹0</span>
                </div>

                <div className="pt-3 border-t border-gold/50 flex items-baseline justify-between">
                  <div>
                    <span className="font-serif text-base font-bold text-ink block">
                      Final Payable Amount
                    </span>
                    <span className="text-[11px] text-muted">
                      {displayPricing.verifiedOnServer
                        ? "Locked & verified by Beplanr server"
                        : "Authoritative rate confirmed on checkout"}
                    </span>
                  </div>
                  <span className="font-serif text-2xl font-bold text-wine">
                    {displayPricing.totalPayable > 0
                      ? `₹${displayPricing.totalPayable.toLocaleString("en-IN")}`
                      : "Custom Quote"}
                  </span>
                </div>
              </div>

              {/* Security Footer */}
              <div className="rounded-xl bg-champagne/50 border border-gold/35 px-3.5 py-2.5 text-[11px] text-muted flex items-center justify-center gap-2 text-center">
                <ShieldCheck className="w-4 h-4 text-wine shrink-0" />
                <span>256-bit SSL Razorpay Checkout • Verified Payment Confirmation</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
