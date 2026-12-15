"use client";
import { useEffect, useState } from "react";
import Link from "@/compat/Link";
import { usePathname, useRouter } from "@/compat/navigation";
import { Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useDispatch, useSelector } from "react-redux";
import { fetchVendorData, selectVendorSlice } from "@/store/vendorSlice";
import { useTranslation } from "react-i18next";

export default function VendorLayout() {
  const { t } = useTranslation("dashboard");
  const path = usePathname();
  const location = useLocation();
  const router = useRouter();
  const { user, loading, login, logout } = useAuth();
  const dispatch = useDispatch();
  const vendorState = useSelector(selectVendorSlice);
  const vendorStatus = vendorState.status?.data || null;
  const [loggingInDemo, setLoggingInDemo] = useState(false);
  const [localHasHotel, setLocalHasHotel] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Close mobile navigation drawer whenever the active route or query changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  // Prevent background scrolling when mobile menu drawer is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  const fetchStatus = (force = false) => {
    if (!loading && user && (String(user.role || "").toLowerCase() === "vendor" || String(user.role || "").toLowerCase() === "admin")) {
      dispatch(fetchVendorData({ keys: ["status"], force, userId: user.id || user._id }));
    }
    try {
      setLocalHasHotel(localStorage.getItem("flipsaura_has_hotel") === "true");
    } catch {}
  };

  useEffect(() => {
    fetchStatus(false);
    const onProfileUpdated = () => fetchStatus(true);
    window.addEventListener("vendor_profile_updated", onProfileUpdated);
    window.addEventListener("storage", fetchStatus);
    return () => {
      window.removeEventListener("vendor_profile_updated", onProfileUpdated);
      window.removeEventListener("storage", fetchStatus);
    };
  }, [user, loading]);

  const handleDemoLogin = async () => {
    setLoggingInDemo(true);
    try {
      await login("royalheritage.vendor@example.com", "VendorPass123!");
    } catch (e) {
      console.error(e);
    } finally {
      setLoggingInDemo(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-24 text-center">
        <div className="inline-block w-8 h-8 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin mb-4" />
        <p className="text-muted text-base font-medium">{t("vendor.layout.loading")}</p>
      </div>
    );
  }

  const isOnboarding = location.pathname.startsWith("/vendor/onboarding");

  // Not signed in and not on onboarding page: show clear friendly sign-in card
  if (!user && !isOnboarding) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center p-4 bg-surface">
        <div className="w-full max-w-lg bg-white p-8 md:p-10 rounded-3xl border border-line shadow-xl shadow-brand-500/5 text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-brand-50 border border-brand-200 text-brand-700 flex items-center justify-center text-3xl mx-auto shadow-xs">
            🏪
          </div>
          <div>
            <h2 className="font-serif text-2xl md:text-3xl font-bold text-wine">
              {t("vendor.layout.signInTitle")}
            </h2>
            <p className="text-sm text-muted mt-2">
              {t("vendor.layout.signInDesc")}
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <Link
              href={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}
              className="w-full block py-3 px-4 rounded-xl text-white font-semibold text-sm bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 shadow-md shadow-brand-500/20 transition-all text-center"
            >
              {t("vendor.layout.signInBtn")}
            </Link>

            <Link
              href="/register"
              className="w-full block py-2.5 px-4 rounded-xl text-ink font-semibold text-sm bg-white hover:bg-brand-50 border border-brand-200 transition-all text-center"
            >
              {t("vendor.layout.registerBtn")}
            </Link>
          </div>

          <div className="pt-4 border-t border-line">
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loggingInDemo}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <span>🚀</span>
              <span>
                {loggingInDemo ? t("vendor.layout.loggingIn") : t("vendor.layout.demoLoginBtn")}
              </span>
            </button>
            <p className="text-[11px] text-muted mt-1.5">
              {t("vendor.layout.demoLoginHint")}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Signed in as customer and not on onboarding: show clear message with option to switch
  const isVendorOrAdmin = user && (String(user.role || "").toLowerCase() === "vendor" || String(user.role || "").toLowerCase() === "admin");
  if (user && !isVendorOrAdmin && !isOnboarding) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center p-4 bg-surface">
        <div className="w-full max-w-lg bg-white p-8 md:p-10 rounded-3xl border border-line shadow-xl shadow-brand-500/5 text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center text-3xl mx-auto shadow-xs">
            ⚠️
          </div>
          <div>
            <h2 className="font-serif text-2xl md:text-3xl font-bold text-wine">
              {t("vendor.layout.accountRequiredTitle")}
            </h2>
            <p className="text-sm text-muted mt-2">
              {t("vendor.layout.accountRequiredDesc", { email: user.email })}
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <Link
              href="/vendor/onboarding"
              className="w-full block py-3 px-4 rounded-xl text-white font-semibold text-sm bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 shadow-md shadow-brand-500/20 transition-all text-center"
            >
              {t("vendor.layout.startOnboardingBtn")}
            </Link>

            <button
              type="button"
              onClick={async () => {
                await logout();
                router.push(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
              }}
              className="w-full py-2.5 px-4 rounded-xl text-ink font-semibold text-sm bg-white hover:bg-brand-50 border border-brand-200 transition cursor-pointer"
            >
              {t("vendor.layout.switchAccountBtn")}
            </button>

            <Link
              href="/"
              className="w-full block py-2.5 px-4 rounded-xl text-muted hover:text-ink font-medium text-sm bg-gray-50 hover:bg-gray-100 border border-gray-200 transition text-center"
            >
              {t("vendor.layout.goCustomerHome")}
            </Link>
          </div>

          <div className="pt-4 border-t border-line">
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loggingInDemo}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <span>🚀</span>
              <span>
                {loggingInDemo ? t("vendor.layout.loggingIn") : t("vendor.layout.switchDemoBtn")}
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isApproved = Boolean(vendorStatus ? vendorStatus.isApproved : user?.isApproved);
  const status = vendorStatus ? vendorStatus.verificationStatus : user?.verificationStatus || "profile_incomplete";
  const hasHotelService = Boolean(
    vendorStatus?.hasHotelService ||
    localHasHotel ||
    user?.vendorProfile?.categories?.some((c) => c?.slug === "hotels" || (c?.name || "").toLowerCase().includes("hotel")) ||
    user?.vendorProfile?.servicesList?.some((s) => (s?.categoryName || "").toLowerCase().includes("hotel"))
  );

  const navLinks = [
    { href: "/vendor/dashboard", label: t("vendor.layout.nav.dashboard"), icon: "📊", locked: !user || !isApproved },
    { href: "/vendor/onboarding?tab=profile", label: t("vendor.layout.nav.basicProfile"), icon: "👤", locked: false },
    { href: "/vendor/onboarding?tab=services", label: t("vendor.layout.nav.servicesAmenities"), icon: "✨", locked: false },
    { href: "/vendor/onboarding?tab=documents", label: t("vendor.layout.nav.kycDocuments"), icon: "📄", locked: false },
    { href: "/vendor/onboarding?tab=bank", label: t("vendor.layout.nav.bankDetails"), icon: "🏦", locked: false },
    { href: "/vendor/onboarding?tab=portfolio", label: t("vendor.layout.nav.portfolio"), icon: "🎨", locked: false },
    { href: "/vendor/items", label: t("vendor.layout.nav.myServicesItems"), icon: "📦", locked: !user || !isApproved },
  ];

  const isServicesSubRoute = [
    "/vendor/items",
    "/vendor/rooms",
    "/vendor/home-setup",
    "/vendor/vehicles",
    "/vendor/vehicle-bookings",
    "/vendor/bookings",
  ].some((prefix) => location.pathname.startsWith(prefix));

  const currentTab = new URLSearchParams(location.search).get("tab") || "profile";
  const activeLink = navLinks.find((link) => {
    if (link.href === "/vendor/items" && isServicesSubRoute) return true;
    const linkTab = link.href.includes("tab=") ? link.href.split("tab=")[1] : "";
    return (
      (location.pathname + location.search) === link.href ||
      (link.href.startsWith("/vendor/onboarding") && location.pathname === "/vendor/onboarding" && linkTab === currentTab)
    );
  }) || navLinks[0];

  return (
    <div className="min-h-[85vh] bg-surface flex flex-col md:flex-row">
      {/* ============================================================ */}
      {/* MOBILE TOP NAVIGATION BAR (Visible on mobile/tablet < md)   */}
      {/* Shows My Services & Add Service directly; ☰ More for rest   */}
      {/* Positioned at sticky top-20 directly beneath main Navbar    */}
      {/* ============================================================ */}
      <div className="md:hidden sticky top-20 z-40 bg-white/98 backdrop-blur-md border-b border-line shadow-xs px-3.5 py-2.5 flex items-center justify-between gap-2">
        {/* Left: Quick Access to My Services */}
        <div className="flex items-center gap-2 min-w-0">
          <Link
            href="/vendor/items"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition shadow-2xs ${
              location.pathname === "/vendor/items"
                ? "bg-brand-50 text-brand-700 border border-brand-200"
                : "bg-surface border border-line text-ink hover:text-brand-600 hover:border-brand-300"
            }`}
          >
            <span className="text-sm">📦</span>
            <span>{t("vendor.layout.myServicesShort")}</span>
          </Link>
        </div>

        {/* Right: + Add Service Button & ☰ More Menu for remaining links */}
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/vendor/items?add=true"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-r from-brand-600 to-wine hover:from-brand-700 hover:to-brand-800 text-white text-xs font-bold transition shadow-2xs active:scale-95"
          >
            <span className="text-sm font-bold leading-none">+</span>
            <span>{t("vendor.layout.addService")}</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-surface border border-line hover:border-brand-300 text-ink text-xs font-bold transition shadow-2xs active:scale-95 cursor-pointer"
            aria-label={t("vendor.layout.openMoreMenu")}
            title={t("vendor.layout.moreOptions")}
          >
            <span className="text-sm leading-none">☰</span>
            <span className="text-[11px] font-medium text-muted">{t("vendor.layout.more")}</span>
          </button>
        </div>
      </div>

      {/* ============================================================ */}
      {/* MOBILE SLIDE-OVER DRAWER (Opens on clicking ☰ Menu button)  */}
      {/* ============================================================ */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          {/* Backdrop overlay */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity duration-200"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer Panel */}
          <div className="relative w-[290px] max-w-[85vw] bg-white h-full z-10 flex flex-col shadow-2xl animate-in slide-in-from-left duration-200">
            {/* Header */}
            <div className="p-4 border-b border-line bg-gradient-to-br from-brand-50/70 via-white to-surface flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-brand-100 text-brand-700 flex items-center justify-center text-lg shrink-0 shadow-2xs">
                  🏪
                </div>
                <div className="min-w-0">
                  <h3 className="font-serif font-bold text-sm text-wine truncate">
                    {user?.vendorProfile?.businessName || user?.name || t("vendor.layout.vendorPortal")}
                  </h3>
                  <p className="text-[10px] text-muted truncate">
                    {user?.email || t("vendor.layout.vendorAccount")}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center text-sm font-bold transition cursor-pointer"
                aria-label={t("vendor.layout.closeMenu")}
              >
                ✕
              </button>
            </div>

            {/* Verification Status Pill in Drawer */}
            <div className="px-4 py-2 bg-surface/70 border-b border-line flex items-center justify-between">
              <span className="text-xs text-muted font-medium">{t("vendor.layout.accountStatus")}</span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  isApproved
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : status === "under_review"
                    ? "bg-sky-50 text-sky-700 border border-sky-200"
                    : status === "rejected"
                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                    : "bg-amber-50 text-amber-700 border border-amber-200"
                }`}
              >
                <span className="text-[9px]">
                  {isApproved ? "🟢" : status === "under_review" ? "🔵" : status === "rejected" ? "🔴" : "🟡"}
                </span>
                {isApproved
                  ? t("vendor.layout.statusApprovedVendor")
                  : status === "under_review"
                  ? t("common.underReview")
                  : status === "rejected"
                  ? t("common.rejected")
                  : t("vendor.layout.statusProfileIncomplete")}
              </span>
            </div>

            {/* Navigation Links inside Drawer */}
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {navLinks.map((link) => {
                const linkTab = link.href.includes("tab=") ? link.href.split("tab=")[1] : "";
                const isActive =
                  (link.href === "/vendor/items" && isServicesSubRoute) ||
                  (location.pathname + location.search) === link.href ||
                  (link.href.startsWith("/vendor/onboarding") && location.pathname === "/vendor/onboarding" && linkTab === currentTab);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      isActive
                        ? "bg-brand-50 text-brand-600 font-bold border border-brand-200 shadow-2xs"
                        : "text-ink/80 hover:bg-gray-50 hover:text-ink"
                    } ${link.locked ? "opacity-60 cursor-not-allowed" : ""}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-base">{link.icon}</span>
                      <span>{link.label}</span>
                    </div>
                    {link.locked && (
                      <span title={t("vendor.layout.lockedUntilApproval")} className="text-xs bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">
                        🔒
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Drawer Footer Links */}
            <div className="p-3 border-t border-line bg-surface/50 space-y-2">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-white border border-line text-xs font-semibold text-ink hover:text-brand-600 transition"
              >
                <span>←</span> {t("vendor.layout.backToMainWebsite")}
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* DESKTOP SIDEBAR (Visible only on md: screens and above)      */}
      {/* ============================================================ */}
      <aside className="hidden md:block w-64 bg-white border-r border-line p-5 md:p-6 flex-shrink-0">
        <div className="pb-5 mb-5 border-b border-line">
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-brand-600 animate-pulse" />
            <h3 className="font-serif text-lg font-bold text-wine tracking-tight">{t("vendor.layout.vendorPortal")}</h3>
          </div>
          <p className="text-xs text-muted truncate font-medium">
            {user?.vendorProfile?.businessName || user?.name || t("vendor.layout.vendorOnboarding")}
          </p>
          <div className="mt-3">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                isApproved
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : status === "under_review"
                  ? "bg-sky-50 text-sky-700 border border-sky-200"
                  : status === "rejected"
                  ? "bg-rose-50 text-rose-700 border border-rose-200"
                  : "bg-amber-50 text-amber-700 border border-amber-200"
              }`}
            >
              <span className="text-[10px]">
                {isApproved ? "🟢" : status === "under_review" ? "🔵" : status === "rejected" ? "🔴" : "🟡"}
              </span>
              {isApproved
                ? t("common.approved")
                : status === "under_review"
                ? t("common.underReview")
                : status === "rejected"
                ? t("common.rejected")
                : t("vendor.layout.statusIncomplete")}
            </span>
          </div>
        </div>

        <nav className="flex flex-col gap-1.5">
          {navLinks.map((link) => {
            const linkTab = link.href.includes("tab=") ? link.href.split("tab=")[1] : "";
            const isActive =
              (link.href === "/vendor/items" && isServicesSubRoute) ||
              (location.pathname + location.search) === link.href ||
              (link.href.startsWith("/vendor/onboarding") && location.pathname === "/vendor/onboarding" && linkTab === currentTab);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? "bg-brand-50 text-brand-600 font-semibold shadow-xs"
                    : "text-ink/80 hover:bg-gray-50 hover:text-ink"
                } ${link.locked ? "opacity-60 cursor-not-allowed" : ""}`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-base">{link.icon}</span>
                  <span>{link.label}</span>
                </div>
                {link.locked && (
                  <span title={t("vendor.layout.lockedUntilApproval")} className="text-xs bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">
                    🔒
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-3.5 sm:p-5 md:p-8 overflow-y-auto">
        {/* Guest Preview Mode Banner on Onboarding */}
        {!user && isOnboarding && (
          <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs md:text-sm shadow-xs">
            <div className="flex items-center gap-2.5">
              <span className="text-xl">ℹ️</span>
              <div>
                <b className="font-bold">{t("vendor.layout.guestPreviewLabel")} </b>
                <span>{t("vendor.layout.guestPreviewDesc")}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDemoLogin}
                disabled={loggingInDemo}
                className="px-3.5 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs transition cursor-pointer disabled:opacity-50"
              >
                {loggingInDemo ? t("vendor.layout.loggingIn") : t("vendor.layout.demoLoginShort")}
              </button>
              <Link
                href={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}
                className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 font-semibold text-xs transition text-center"
              >
                {t("vendor.layout.signInShort")}
              </Link>
            </div>
          </div>
        )}

        {/* Customer Onboarding Notice Banner */}
        {user && !isVendorOrAdmin && isOnboarding && (
          <div className="mb-6 p-4 rounded-2xl bg-sky-50 border border-sky-200 text-sky-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs md:text-sm shadow-xs">
            <div className="flex items-center gap-2.5">
              <span className="text-xl">🏪</span>
              <div>
                <b className="font-bold">{t("vendor.layout.customerOnboardingLabel")} </b>
                <span>{t("vendor.layout.customerOnboardingDesc", { email: user.email })}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDemoLogin}
                disabled={loggingInDemo}
                className="px-3.5 py-1.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs transition cursor-pointer disabled:opacity-50"
              >
                {loggingInDemo ? t("vendor.layout.loggingIn") : t("vendor.layout.switchDemoShort")}
              </button>
            </div>
          </div>
        )}

        {/* Prominent Verification Notice Banner if not approved (outside onboarding) */}
        {!isOnboarding && !isApproved && (
          <div
            className={`p-4 md:p-5 rounded-2xl mb-8 border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs ${
              status === "rejected"
                ? "bg-rose-50/80 border-rose-200"
                : status === "under_review"
                ? "bg-sky-50/80 border-sky-200"
                : "bg-amber-50/80 border-amber-200"
            }`}
          >
            <div className="flex items-start sm:items-center gap-3.5">
              <span className="text-2xl mt-0.5 sm:mt-0">
                {status === "rejected" ? "🔴" : status === "under_review" ? "⏳" : "⚠️"}
              </span>
              <div>
                <b
                  className={`text-sm md:text-base font-bold ${
                    status === "rejected"
                      ? "text-rose-900"
                      : status === "under_review"
                      ? "text-sky-900"
                      : "text-amber-900"
                  }`}
                >
                  {status === "rejected"
                    ? t("vendor.layout.bannerRejectedTitle")
                    : status === "under_review"
                    ? t("vendor.layout.bannerUnderReviewTitle")
                    : t("vendor.layout.bannerIncompleteTitle")}
                </b>
                <p className="mt-1 text-xs sm:text-sm text-ink/70 max-w-2xl leading-relaxed">
                  {status === "rejected"
                    ? t("vendor.layout.bannerRejectedDesc")
                    : status === "under_review"
                    ? t("vendor.layout.bannerUnderReviewDesc")
                    : t("vendor.layout.bannerIncompleteDesc")}
                </p>
              </div>
            </div>

            <Link
              href="/vendor/onboarding"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-medium text-xs sm:text-sm transition-colors shadow-xs flex-shrink-0"
            >
              {status === "rejected"
                ? t("vendor.layout.fixReuploadBtn")
                : status === "under_review"
                ? t("vendor.layout.viewSubmissionBtn")
                : t("vendor.layout.completeVerificationBtn")}
            </Link>
          </div>
        )}

        <Outlet />
      </main>
    </div>
  );
}
