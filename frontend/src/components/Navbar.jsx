"use client";
import { useState, useRef, useEffect } from "react";
import Link from "@/compat/Link";
import { useAuth } from "@/context/AuthContext";
import Image from "@/compat/Image";
import { usePathname } from "@/compat/navigation";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "@/components/LanguageSwitcher";

export default function Navbar() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef(null);
  const pathname = usePathname() || "/";

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (moreRef.current && !moreRef.current.contains(e.target)) {
        setMoreOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setMoreOpen(false);
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    setMoreOpen(false);
    setOpen(false);
  }, [pathname]);

  const role = String(user?.role || "").toLowerCase();
  const isVendor = role === "vendor" || pathname.startsWith("/vendor");
  const userName = user?.name || t("common.myAccount");
  const roleLabel =
    role === "admin"
      ? t("common.admin")
      : role === "vendor"
      ? t("common.vendor")
      : role;

  const navLinks = isVendor
    ? [
        { href: "/vendor/dashboard", label: t("common.vendorPortal") },
        { href: "/events", label: t("common.events") },
        { href: "/blogs", label: t("common.blogs") },
      ]
    : [
        { href: "/", label: t("common.home") },
        { href: "/categories/hotels", label: t("common.hotels") },
        { href: "/categories/venues", label: t("common.venues") },
        { href: "/vehicles", label: t("common.vehicles") },
        { href: "/categories/photographer-videographer", label: t("common.photography") },
        { href: "/categories/mehndi-services", label: t("common.mehndi") },
        { href: "/categories/food-catering", label: t("common.foodCatering") },
      ];

  const overflowLinks = isVendor
    ? []
    : [
        { href: "/categories/home-setup-pandal-tent-dj", label: t("common.homeSetup") },
        { href: "/categories/planning-decor", label: t("common.planningDecor") },
        { href: "/invites", label: t("common.digitalInvites") },
        { href: "/events", label: t("common.events") },
        { href: "/blogs", label: t("common.blogs") },
      ];

  const isLinkActive = (href) =>
    href === "/"
      ? pathname === "/"
      : href === "/vendor/dashboard"
      ? pathname.startsWith("/vendor")
      : pathname === href || pathname.startsWith(href + "/");

  const isOverflowActive = overflowLinks.some((l) => isLinkActive(l.href));

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-line shadow-xs">
      <div className="w-full px-4 sm:px-5 lg:px-6 xl:px-8 h-20 md:h-22 flex items-center justify-between gap-2 xl:gap-3">
        {/* Brand Logo */}
        <Link href={isVendor ? "/vendor/dashboard" : "/"} className="flex items-center group flex-shrink-0 py-1">
          <Image
            src="/Beplanr_logo_full_transparent.png"
            alt={t("common.logoAlt")}
            width={2088}
            height={922}
            className="h-11 sm:h-12 xl:h-14 w-auto object-contain transition-transform duration-200 group-hover:scale-105"
          />
        </Link>

        {/* Desktop Nav Links */}
        <nav aria-label={t("common.mainNavigation")} className="hidden lg:flex items-center gap-1 xl:gap-1.5 min-w-0">
          {navLinks.map((link) => {
            const isActive = isLinkActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`px-2 xl:px-2.5 py-1.5 rounded-xl text-xs xl:text-[13px] font-medium whitespace-nowrap flex-shrink-0 transition-all duration-200 ${
                  isActive
                    ? "text-brand-600 font-semibold bg-brand-50"
                    : "text-ink/80 hover:text-brand-600 hover:bg-brand-50/50"
                }`}
              >
                {link.label}
              </Link>
            );
          })}

          {overflowLinks.length > 0 && (
            <div ref={moreRef} className="relative flex-shrink-0">
              <button
                type="button"
                aria-expanded={moreOpen}
                aria-haspopup="menu"
                onClick={() => setMoreOpen((prev) => !prev)}
                className={`px-2 xl:px-2.5 py-1.5 rounded-xl text-xs xl:text-[13px] font-medium whitespace-nowrap inline-flex items-center gap-1 transition-all duration-200 cursor-pointer ${
                  isOverflowActive || moreOpen
                    ? "text-brand-600 font-semibold bg-brand-50"
                    : "text-ink/80 hover:text-brand-600 hover:bg-brand-50/50"
                }`}
              >
                <span>{t("common.more")}</span>
                <span className={`text-[10px] transition-transform duration-200 ${moreOpen ? "rotate-180" : ""}`}>
                  ▾
                </span>
              </button>

              {moreOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-2 w-52 bg-white rounded-2xl border border-line shadow-xl py-2 z-50"
                >
                  {overflowLinks.map((link) => {
                    const isActive = isLinkActive(link.href);
                    return (
                      <Link
                        key={link.href}
                        role="menuitem"
                        href={link.href}
                        onClick={() => setMoreOpen(false)}
                        className={`block px-4 py-2 text-xs xl:text-[13px] font-medium transition-colors ${
                          isActive
                            ? "text-brand-600 font-semibold bg-brand-50"
                            : "text-ink/80 hover:text-brand-600 hover:bg-brand-50/60"
                        }`}
                      >
                        {link.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </nav>

        {/* Desktop Auth / User Controls */}
        <div className="hidden lg:flex items-center gap-2 flex-shrink-0">
          <LanguageSwitcher />
          {user ? (
            <>
              {role === "admin" && (
                <Link
                  href="/admin/dashboard"
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 text-xs font-semibold hover:bg-amber-100 transition-colors"
                >
                  <span>👑 {userName}</span>
                  <span className="bg-amber-200 text-amber-950 px-2 py-0.5 rounded-full text-[10px] uppercase font-bold tracking-wider">
                    {t("common.admin")}
                  </span>
                </Link>
              )}

              {role === "vendor" && (
                <Link
                  href="/vendor/dashboard"
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200 text-xs font-semibold hover:bg-brand-100 transition-colors"
                >
                  <span>🏪 {userName}</span>
                  <span className="bg-brand-200 text-brand-900 px-2 py-0.5 rounded-full text-[10px] uppercase font-bold tracking-wider">
                    {t("common.vendor")}
                  </span>
                </Link>
              )}

              {role !== "admin" && role !== "vendor" && (
                <Link
                  href="/account"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200 text-xs font-semibold hover:bg-brand-100 transition-colors"
                >
                  <span>👤</span>
                  <span className="max-w-[120px] truncate">{userName}</span>
                </Link>
              )}

              <button
                type="button"
                onClick={logout}
                className="px-3.5 py-1.5 rounded-xl border border-line text-xs font-medium text-ink hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-colors cursor-pointer"
              >
                {t("common.logout")}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="px-3 py-2 rounded-xl text-xs xl:text-sm font-medium whitespace-nowrap flex-shrink-0 text-ink hover:text-brand-600 hover:bg-brand-50/50 transition-colors"
              >
                {t("common.login")}
              </Link>
              <Link
                href="/register"
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-brand-600 to-wine hover:from-brand-700 hover:to-brand-800 text-white text-xs xl:text-sm font-semibold whitespace-nowrap flex-shrink-0 transition-all shadow-sm hover:shadow-md"
              >
                {t("common.signUp")}
              </Link>
            </>
          )}
        </div>

        {/* Mobile Header Controls */}
        <div className="flex lg:hidden items-center gap-2">
          <LanguageSwitcher />
          {user ? (
            <Link
              href={
                role === "admin"
                  ? "/admin/dashboard"
                  : role === "vendor"
                  ? "/vendor/dashboard"
                  : "/account"
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200 text-xs font-semibold"
            >
              <span>{role === "admin" ? "👑" : role === "vendor" ? "🏪" : "👤"}</span>
              <span className="max-w-[90px] truncate">{userName.split(" ")[0]}</span>
            </Link>
          ) : !open ? (
            <Link
              href="/login"
              className="px-3 py-1.5 rounded-xl text-xs font-medium text-brand-700 bg-brand-50 border border-brand-200"
            >
              {t("common.login")}
            </Link>
          ) : null}

          <button
            type="button"
            aria-label={t("common.toggleNavigation")}
            aria-expanded={open}
            aria-controls="mobile-nav-drawer"
            onClick={() => setOpen((prev) => !prev)}
            className="w-10 h-10 rounded-xl border border-line flex items-center justify-center text-ink hover:text-brand-600 hover:border-brand-600 transition-colors"
          >
            {open ? (
              <span className="text-xl leading-none">✕</span>
            ) : (
              <span className="text-xl leading-none">☰</span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {open && (
        <div
          id="mobile-nav-drawer"
          className="lg:hidden border-t border-line bg-white/98 backdrop-blur-md px-5 py-4 space-y-3 animate-in slide-in-from-top-2 duration-200 max-h-[85vh] overflow-y-auto"
        >
          {user && (
            <div className="p-3.5 rounded-xl bg-brand-50/70 border border-brand-100 mb-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-brand-700 text-sm">{userName}</span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand-100 text-brand-800">
                  {roleLabel}
                </span>
              </div>
              <div className="text-xs text-muted font-mono mt-0.5">{user.email}</div>
              {user.phone && (
                <div className="text-[11px] text-emerald-700 mt-1 flex items-center gap-1">
                  <span>💬 +91 {user.phone}</span>
                  <span className="text-[9px] bg-emerald-600 text-white px-1.5 py-0.2 rounded-full font-bold">{t("common.verified")} ✓</span>
                </div>
              )}
            </div>
          )}

          {/* Dedicated Vendor Mobile Menu Section */}
          {isVendor && (
            <div className="space-y-2 pb-2 border-b border-line">
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted px-1 flex items-center justify-between">
                <span>{t("common.vendorManagement")}</span>
                <span className="text-[10px] bg-brand-100 text-brand-700 px-2 py-0.5 rounded-full font-bold">{t("common.portal")}</span>
              </div>

              {/* Quick Actions: My Services & Add Service */}
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/vendor/items"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-brand-50 border border-brand-200 text-brand-700 font-bold text-xs hover:bg-brand-100 transition shadow-2xs text-center"
                >
                  <span className="text-sm">📦</span>
                  <span>{t("common.myServices")}</span>
                </Link>
                <Link
                  href="/vendor/items?add=true"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-gradient-to-r from-brand-600 to-wine text-white font-bold text-xs shadow-2xs hover:from-brand-700 hover:to-brand-800 transition text-center"
                >
                  <span className="text-sm font-bold leading-none">+</span>
                  <span>{t("common.addService")}</span>
                </Link>
              </div>

              {/* Full list of Vendor Portal links */}
              <div className="flex flex-col space-y-0.5 pt-1">
                {[
                  { href: "/vendor/dashboard", label: t("common.vendorPortal"), icon: "📊" },
                  { href: "/vendor/items", label: t("common.myServicesItems"), icon: "📦" },
                  { href: "/vendor/onboarding?tab=profile", label: t("common.basicProfile"), icon: "👤" },
                  { href: "/vendor/onboarding?tab=services", label: t("common.servicesAmenities"), icon: "✨" },
                  { href: "/vendor/onboarding?tab=documents", label: t("common.kycDocuments"), icon: "📄" },
                  { href: "/vendor/onboarding?tab=bank", label: t("common.bankDetails"), icon: "🏦" },
                  { href: "/vendor/onboarding?tab=portfolio", label: t("common.portfolio"), icon: "🎨" },
                  { href: "/vendor/rooms", label: t("common.manageRooms"), icon: "🛏️" },
                  { href: "/vendor/home-setup", label: t("common.homeSetupServices"), icon: "🎪" },
                  { href: "/vendor/vehicles", label: t("common.myFleetVehicles"), icon: "🚗" },
                  { href: "/vendor/vehicle-bookings", label: t("common.vehicleBookings"), icon: "📋" },
                  { href: "/vendor/bookings", label: t("common.bookings"), icon: "📅" },
                ].map((item) => {
                  const isActive = pathname === item.href || (item.href.includes("tab=") && location.search.includes(item.href.split("?")[1]));
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition ${
                        isActive
                          ? "bg-brand-50 text-brand-600 font-bold border border-brand-200"
                          : "text-ink hover:bg-brand-50/50 hover:text-brand-600"
                      }`}
                    >
                      <span className="text-sm">{item.icon}</span>
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* General Navigation Links (Events, Blogs, Home) */}
          <div className="flex flex-col space-y-1">
            {!isVendor && navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="px-3 py-2 rounded-xl text-sm font-medium text-ink hover:bg-brand-50 hover:text-brand-600 transition-colors"
              >
                {link.label}
              </Link>
            ))}
            {isVendor && (
              <>
                <Link
                  href="/"
                  onClick={() => setOpen(false)}
                  className="px-3 py-2 rounded-xl text-xs font-medium text-ink hover:bg-brand-50 hover:text-brand-600 transition-colors flex items-center gap-2"
                >
                  <span>🏠</span>
                  <span>{t("common.customerWebsiteHome")}</span>
                </Link>
                <Link
                  href="/events"
                  onClick={() => setOpen(false)}
                  className="px-3 py-2 rounded-xl text-xs font-medium text-ink hover:bg-brand-50 hover:text-brand-600 transition-colors flex items-center gap-2"
                >
                  <span>🎉</span>
                  <span>{t("common.events")}</span>
                </Link>
                <Link
                  href="/blogs"
                  onClick={() => setOpen(false)}
                  className="px-3 py-2 rounded-xl text-xs font-medium text-ink hover:bg-brand-50 hover:text-brand-600 transition-colors flex items-center gap-2"
                >
                  <span>📝</span>
                  <span>{t("common.blogs")}</span>
                </Link>
              </>
            )}
          </div>

          <div className="pt-3 border-t border-line space-y-2">
            {user ? (
              <>
                {role === "admin" && (
                  <Link
                    href="/admin/dashboard"
                    onClick={() => setOpen(false)}
                    className="block px-3 py-2 rounded-xl text-sm font-semibold text-amber-900 bg-amber-50 border border-amber-200"
                  >
                    👑 {t("common.adminDashboard")}
                  </Link>
                )}
                {role !== "vendor" && (
                  <Link
                    href="/account"
                    onClick={() => setOpen(false)}
                    className="block px-3 py-2 rounded-xl text-sm font-medium text-ink hover:bg-gray-50"
                  >
                    {t("common.myAccount")}
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    logout();
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  {t("common.logout")}
                </button>
              </>
            ) : (
              <div className="flex gap-2.5 pt-1">
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-line text-center text-sm font-medium text-ink hover:bg-gray-50 transition-colors"
                >
                  {t("common.login")}
                </Link>
                <Link
                  href="/register"
                  onClick={() => setOpen(false)}
                  className="flex-1 py-2.5 rounded-xl bg-brand-600 text-center text-sm font-semibold text-white shadow-xs hover:bg-brand-700 transition-colors"
                >
                  {t("common.signUp")}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
