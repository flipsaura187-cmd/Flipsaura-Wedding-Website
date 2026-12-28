"use client";
import React, { useState, useRef, useEffect } from "react";
import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import Link from "@/compat/Link";
import { useAuth } from "@/context/AuthContext";
import Image from "@/compat/Image";
import { usePathname } from "@/compat/navigation";
import { prefetchRoute } from "@/routes/routeLoaders";
import {
  ShoppingBag,
  Heart,
  User,
  CalendarCheck2,
  CreditCard,
  LogOut,
  ChevronDown,
} from "lucide-react";
import { selectCartCount } from "@/store/cartSlice";
import { selectWishlistCount } from "@/store/customerSlice";
import LanguageSelector from "@/components/LanguageSelector";
import { isCustomerOnlyApp } from "@/utils/nativeBridge";

export default function Navbar() {
  const { t } = useTranslation("common");
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const moreRef = useRef(null);
  const profileRef = useRef(null);
  const pathname = usePathname() || "/";

  const cartCount = useSelector(selectCartCount);
  const wishlistCount = useSelector(selectWishlistCount);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (moreRef.current && !moreRef.current.contains(e.target)) {
        setMoreOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setMoreOpen(false);
        setProfileOpen(false);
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
    setProfileOpen(false);
    setOpen(false);
  }, [pathname]);

  const customerOnly = isCustomerOnlyApp();
  const rawRole = String(user?.role || "").toLowerCase();
  const role = customerOnly ? (rawRole === "vendor" || rawRole === "admin" ? "user" : rawRole) : rawRole;
  const isVendor = !customerOnly && (role === "vendor" || (!user && pathname.startsWith("/vendor")));
  const userName = user?.name || t("nav.myAccount");

  const navLinks = isVendor
    ? [
      { href: "/vendor/dashboard", label: t("nav.vendorPortal") },
      { href: "/events", label: t("nav.events") },
      { href: "/blogs", label: t("nav.blogs") },
    ]
    : [
      { href: "/", label: t("nav.home") },
      { href: "/categories/hotels", label: t("nav.hotels") },
      { href: "/categories/venues", label: t("nav.venues") },
      { href: "/vehicles", label: t("nav.vehicles") },
      { href: "/categories/photographer-videographer", label: t("nav.photography") },
      { href: "/categories/mehndi-services", label: t("nav.mehndi") },
      { href: "/categories/food-catering", label: t("nav.foodCatering") },
    ];

  const overflowLinks = isVendor
    ? []
    : [
      { href: "/categories/home-setup-pandal-tent-dj", label: t("nav.homeSetup") },
      { href: "/categories/planning-decor", label: t("nav.planningDecor") },
      { href: "/categories/music-dance", label: t("nav.musicSingers") },
      { href: "/invites", label: t("nav.digitalInvites") },
      { href: "/events", label: t("nav.events") },
      { href: "/blogs", label: t("nav.blogs") },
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
      <div className="w-full px-3 sm:px-5 lg:px-6 xl:px-8 h-20 md:h-22 flex items-center justify-between gap-2 xl:gap-3">
        {/* Brand Logo */}
        <Link href={isVendor ? "/vendor/dashboard" : "/"} className="flex items-center group flex-shrink-0 py-1">
          <picture>
            <source srcSet="/Beplanr_logo_full_transparent.webp" type="image/webp" />
            <Image
              src="/Beplanr_logo_full_transparent.png"
              alt="Beplanr Logo"
              width={280}
              height={121}
              loading="eager"
              decoding="sync"
              fetchPriority="high"
              className="h-9 sm:h-12 xl:h-14 w-auto object-contain transition-transform duration-200 group-hover:scale-105"
            />
          </picture>
        </Link>

        {/* Desktop Nav Links */}
        <nav aria-label={t("nav.mainNavigation")} className="hidden lg:flex items-center gap-0.5 xl:gap-1.5 min-w-0">
          {navLinks.map((link) => {
            const isActive = isLinkActive(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                onMouseEnter={() => prefetchRoute(link.href)}
                onFocus={() => prefetchRoute(link.href)}
                className={`px-2 xl:px-2.5 py-1.5 rounded-xl text-xs xl:text-[13px] font-medium whitespace-nowrap flex-shrink-0 transition-all duration-200 ${isActive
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
                className={`px-2 xl:px-2.5 py-1.5 rounded-xl text-xs xl:text-[13px] font-medium whitespace-nowrap inline-flex items-center gap-1 transition-all duration-200 cursor-pointer ${isOverflowActive || moreOpen
                  ? "text-brand-600 font-semibold bg-brand-50"
                  : "text-ink/80 hover:text-brand-600 hover:bg-brand-50/50"
                  }`}
              >
                <span>{t("nav.more")}</span>
                <span className={`text-[10px] transition-transform duration-200 ${moreOpen ? "rotate-180" : ""}`}>
                  ▾
                </span>
              </button>

              {moreOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-2 w-56 bg-white rounded-2xl border border-line shadow-xl py-2 z-50"
                >
                  {overflowLinks.map((link) => {
                    const isActive = isLinkActive(link.href);
                    return (
                      <Link
                        key={link.href}
                        role="menuitem"
                        href={link.href}
                        onMouseEnter={() => prefetchRoute(link.href)}
                        onFocus={() => prefetchRoute(link.href)}
                        onClick={() => setMoreOpen(false)}
                        className={`block px-4 py-2 text-xs xl:text-[13px] font-medium transition-colors ${isActive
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

        {/* Desktop Language Selector + Auth / User Controls */}
        <div className="hidden lg:flex items-center gap-1.5 xl:gap-2 flex-shrink-0">
          <LanguageSelector variant="navbar" />

          {!isVendor && role !== "admin" && (
            <>
              <Link
                href={user ? "/account?tab=wishlist" : `/login?next=${encodeURIComponent("/account?tab=wishlist")}`}
                aria-label={t("nav.savedServices")}
                title={t("nav.savedServices")}
                className="relative w-9 h-9 rounded-xl border border-brand-100 bg-white hover:bg-rose-50 text-ink hover:text-rose-600 flex items-center justify-center transition-colors"
              >
                <Heart className="w-4 h-4" />
                {wishlistCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                    {wishlistCount > 99 ? "99+" : wishlistCount}
                  </span>
                )}
              </Link>

              <Link
                href="/cart"
                onMouseEnter={() => prefetchRoute("/cart")}
                aria-label={t("nav.myWeddingCart")}
                title={t("nav.myCart")}
                className="relative w-9 h-9 rounded-xl border border-brand-100 bg-white hover:bg-brand-50 text-ink hover:text-brand-600 flex items-center justify-center transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                {cartCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-600 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                    {cartCount > 99 ? "99+" : cartCount}
                  </span>
                )}
              </Link>
            </>
          )}

          {user ? (
            <>
              {role === "admin" && (
                <>
                  <Link
                    href="/admin/dashboard"
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 text-xs font-semibold hover:bg-amber-100 transition-colors"
                  >
                    <span>👑 {userName}</span>
                    <span className="bg-amber-200 text-amber-950 px-2 py-0.5 rounded-full text-[10px] uppercase font-bold tracking-wider">
                      {t("nav.admin")}
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={logout}
                    className="px-3 py-1.5 rounded-xl border border-line text-xs font-medium text-ink hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {t("nav.logout")}
                  </button>
                </>
              )}

              {role === "vendor" && (
                <>
                  <Link
                    href="/vendor/dashboard"
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200 text-xs font-semibold hover:bg-brand-100 transition-colors"
                  >
                    <span>🏪 {userName}</span>
                    <span className="bg-brand-200 text-brand-900 px-2 py-0.5 rounded-full text-[10px] uppercase font-bold tracking-wider">
                      {t("nav.vendor")}
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={logout}
                    className="px-3 py-1.5 rounded-xl border border-line text-xs font-medium text-ink hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {t("nav.logout")}
                  </button>
                </>
              )}

              {role !== "admin" && role !== "vendor" && (
                <div className="relative" ref={profileRef}>
                  <button
                    type="button"
                    onClick={() => setProfileOpen((v) => !v)}
                    aria-expanded={profileOpen}
                    aria-haspopup="menu"
                    className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-brand-50/90 text-brand-800 border border-brand-200 text-xs font-semibold hover:bg-brand-100 transition-colors cursor-pointer"
                  >
                    {user.avatar ? (
                      <img
                        src={user.avatar}
                        alt={userName}
                        className="w-6 h-6 rounded-full object-cover border border-brand-200"
                      />
                    ) : (
                      <span className="w-6 h-6 rounded-full bg-brand-600 text-white text-[11px] font-bold flex items-center justify-center">
                        {userName.charAt(0).toUpperCase()}
                      </span>
                    )}
                    <span className="max-w-[100px] truncate">{userName.split(" ")[0]}</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${profileOpen ? "rotate-180" : ""}`} />
                  </button>

                  {profileOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 top-full mt-2 w-56 rounded-2xl bg-white border border-brand-100 shadow-xl py-2 z-50"
                    >
                      <div className="px-4 py-2 border-b border-brand-50">
                        <div className="text-xs font-bold text-ink truncate">{userName}</div>
                        <div className="text-[11px] text-muted truncate">{user.email}</div>
                      </div>
                      <Link
                        href="/account?tab=profile"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-ink hover:bg-brand-50 hover:text-brand-700"
                      >
                        <User className="w-3.5 h-3.5 text-brand-600" /> {t("nav.myProfile")}
                      </Link>
                      <Link
                        href="/account?tab=bookings"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-ink hover:bg-brand-50 hover:text-brand-700"
                      >
                        <CalendarCheck2 className="w-3.5 h-3.5 text-brand-600" /> {t("nav.myBookings")}
                      </Link>
                      <Link
                        href="/cart"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center justify-between px-4 py-2 text-xs font-semibold text-ink hover:bg-brand-50 hover:text-brand-700"
                      >
                        <span className="flex items-center gap-2.5">
                          <ShoppingBag className="w-3.5 h-3.5 text-brand-600" /> {t("nav.myCart")}
                        </span>
                        {cartCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-brand-600 text-white text-[10px]">
                            {cartCount}
                          </span>
                        )}
                      </Link>
                      <Link
                        href="/account?tab=wishlist"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center justify-between px-4 py-2 text-xs font-semibold text-ink hover:bg-brand-50 hover:text-brand-700"
                      >
                        <span className="flex items-center gap-2.5">
                          <Heart className="w-3.5 h-3.5 text-rose-500" /> {t("nav.savedServices")}
                        </span>
                        {wishlistCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px]">
                            {wishlistCount}
                          </span>
                        )}
                      </Link>
                      <Link
                        href="/account?tab=payments"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-ink hover:bg-brand-50 hover:text-brand-700"
                      >
                        <CreditCard className="w-3.5 h-3.5 text-brand-600" /> {t("nav.paymentHistory")}
                      </Link>
                      <div className="my-1 border-t border-brand-50" />
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          logout();
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 cursor-pointer text-left"
                      >
                        <LogOut className="w-3.5 h-3.5" /> {t("nav.logout")}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              <Link
                href="/login"
                onMouseEnter={() => prefetchRoute("/login")}
                onFocus={() => prefetchRoute("/login")}
                className="px-2.5 xl:px-3 py-2 rounded-xl text-xs xl:text-sm font-medium whitespace-nowrap flex-shrink-0 text-ink hover:text-brand-600 hover:bg-brand-50/50 transition-colors"
              >
                {t("nav.login")}
              </Link>
              <Link
                href="/register"
                onMouseEnter={() => prefetchRoute("/register")}
                onFocus={() => prefetchRoute("/register")}
                className="px-3.5 xl:px-4 py-2 rounded-xl bg-gradient-to-r from-brand-600 to-wine hover:from-brand-700 hover:to-brand-800 text-white text-xs xl:text-sm font-semibold whitespace-nowrap flex-shrink-0 transition-all shadow-sm hover:shadow-md"
              >
                {t("nav.signUp")}
              </Link>
            </>
          )}
        </div>

        {/* Mobile Header Controls */}
        <div className="flex lg:hidden items-center gap-1 sm:gap-2 min-w-0">
          <LanguageSelector variant="compact" />

          {!isVendor && role !== "admin" && (
            <>
              <Link
                href={user ? "/account?tab=wishlist" : `/login?next=${encodeURIComponent("/account?tab=wishlist")}`}
                aria-label={t("nav.savedServices")}
                className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-brand-100 bg-white text-ink flex items-center justify-center flex-shrink-0"
              >
                <Heart className="w-4 h-4" />
                {wishlistCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {wishlistCount}
                  </span>
                )}
              </Link>
              <Link
                href="/cart"
                aria-label={t("nav.myCart")}
                className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-brand-100 bg-white text-ink flex items-center justify-center flex-shrink-0"
              >
                <ShoppingBag className="w-4 h-4" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-brand-600 text-white text-[9px] font-bold flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </Link>
            </>
          )}

          {user ? (
            <Link
              href={
                role === "admin"
                  ? "/admin/dashboard"
                  : role === "vendor"
                    ? "/vendor/dashboard"
                    : "/account"
              }
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200 text-xs font-semibold flex-shrink-0"
            >
              <span>{role === "admin" ? "👑" : role === "vendor" ? "🏪" : "👤"}</span>
              <span className="hidden min-[380px]:inline max-w-[60px] sm:max-w-[90px] truncate">
                {userName.split(" ")[0]}
              </span>
            </Link>
          ) : !open ? (
            <Link
              href="/login"
              className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl text-xs font-medium text-brand-700 bg-brand-50 border border-brand-200 whitespace-nowrap flex-shrink-0"
            >
              {t("nav.login")}
            </Link>
          ) : null}

          <button
            type="button"
            aria-label={t("nav.toggleMenu")}
            aria-expanded={open}
            aria-controls="mobile-nav-drawer"
            onClick={() => setOpen((prev) => !prev)}
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl border border-line flex items-center justify-center text-ink hover:text-brand-600 hover:border-brand-600 transition-colors flex-shrink-0"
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
          <LanguageSelector variant="mobile-segmented" />

          {user && (
            <div className="p-3.5 rounded-xl bg-brand-50/70 border border-brand-100 mb-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-brand-700 text-sm">{userName}</span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand-100 text-brand-800">
                  {role === "admin" ? t("nav.admin") : role === "vendor" ? t("nav.vendor") : role}
                </span>
              </div>
              <div className="text-xs text-muted font-mono mt-0.5">{user.email}</div>
              {user.phone && (
                <div className="text-[11px] text-emerald-700 mt-1 flex items-center gap-1">
                  <span>💬 +91 {user.phone}</span>
                  <span className="text-[9px] bg-emerald-600 text-white px-1.5 py-0.2 rounded-full font-bold">
                    {t("nav.verified")} ✓
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Dedicated Vendor Mobile Menu Section */}
          {isVendor && (
            <div className="space-y-2 pb-2 border-b border-line">
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted px-1 flex items-center justify-between">
                <span>{t("nav.vendorManagement")}</span>
                <span className="text-[10px] bg-brand-100 text-brand-700 px-2 py-0.5 rounded-full font-bold">
                  {t("nav.portal")}
                </span>
              </div>

              {/* Quick Actions: My Services & Add Service */}
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/vendor/items"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-brand-50 border border-brand-200 text-brand-700 font-bold text-xs hover:bg-brand-100 transition shadow-2xs text-center"
                >
                  <span className="text-sm">📦</span>
                  <span>{t("nav.myServices")}</span>
                </Link>
                <Link
                  href="/vendor/items?add=true"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-gradient-to-r from-brand-600 to-wine text-white font-bold text-xs shadow-2xs hover:from-brand-700 hover:to-brand-800 transition text-center"
                >
                  <span className="text-sm font-bold leading-none">+</span>
                  <span>{t("nav.addService")}</span>
                </Link>
              </div>

              {/* Full list of Vendor Portal links */}
              <div className="flex flex-col space-y-0.5 pt-1">
                {[
                  { href: "/vendor/dashboard", label: t("nav.dashboard"), icon: "📊" },
                  { href: "/vendor/items", label: t("nav.myServicesItems"), icon: "📦" },
                  { href: "/vendor/onboarding?tab=profile", label: t("nav.basicProfile"), icon: "👤" },
                  { href: "/vendor/onboarding?tab=services", label: t("nav.servicesAmenities"), icon: "✨" },
                  { href: "/vendor/onboarding?tab=documents", label: t("nav.kycDocuments"), icon: "📄" },
                  { href: "/vendor/onboarding?tab=bank", label: t("nav.bankDetails"), icon: "🏦" },
                  { href: "/vendor/onboarding?tab=portfolio", label: t("nav.portfolio"), icon: "🎨" },
                ].map((item) => {
                  const isActive = pathname === item.href || (item.href.includes("tab=") && location.search.includes(item.href.split("?")[1]));
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition ${isActive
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

          {/* General Navigation Links */}
          <div className="flex flex-col space-y-1">
            {!isVendor && [...navLinks, ...overflowLinks].map((link) => (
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
                  <span>{t("nav.customerHome")}</span>
                </Link>
                <Link
                  href="/events"
                  onClick={() => setOpen(false)}
                  className="px-3 py-2 rounded-xl text-xs font-medium text-ink hover:bg-brand-50 hover:text-brand-600 transition-colors flex items-center gap-2"
                >
                  <span>🎉</span>
                  <span>{t("nav.events")}</span>
                </Link>
                <Link
                  href="/blogs"
                  onClick={() => setOpen(false)}
                  className="px-3 py-2 rounded-xl text-xs font-medium text-ink hover:bg-brand-50 hover:text-brand-600 transition-colors flex items-center gap-2"
                >
                  <span>📝</span>
                  <span>{t("nav.blogs")}</span>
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
                    👑 {t("nav.adminDashboard")}
                  </Link>
                )}
                {role !== "vendor" && role !== "admin" && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <Link
                      href="/account?tab=profile"
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-ink bg-brand-50/50 hover:bg-brand-50 border border-brand-100"
                    >
                      <User className="w-3.5 h-3.5 text-brand-600" /> {t("nav.myProfile")}
                    </Link>
                    <Link
                      href="/account?tab=bookings"
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-ink bg-brand-50/50 hover:bg-brand-50 border border-brand-100"
                    >
                      <CalendarCheck2 className="w-3.5 h-3.5 text-brand-600" /> {t("nav.myBookings")}
                    </Link>
                    <Link
                      href="/cart"
                      onClick={() => setOpen(false)}
                      className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-ink bg-brand-50/50 hover:bg-brand-50 border border-brand-100"
                    >
                      <span className="flex items-center gap-2">
                        <ShoppingBag className="w-3.5 h-3.5 text-brand-600" /> {t("nav.myCart")}
                      </span>
                      {cartCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-brand-600 text-white text-[10px]">
                          {cartCount}
                        </span>
                      )}
                    </Link>
                    <Link
                      href="/account?tab=wishlist"
                      onClick={() => setOpen(false)}
                      className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-ink bg-brand-50/50 hover:bg-brand-50 border border-brand-100"
                    >
                      <span className="flex items-center gap-2">
                        <Heart className="w-3.5 h-3.5 text-rose-500" /> {t("nav.saved")}
                      </span>
                      {wishlistCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px]">
                          {wishlistCount}
                        </span>
                      )}
                    </Link>
                    <Link
                      href="/account?tab=payments"
                      onClick={() => setOpen(false)}
                      className="col-span-2 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-ink bg-brand-50/50 hover:bg-brand-50 border border-brand-100"
                    >
                      <CreditCard className="w-3.5 h-3.5 text-brand-600" /> {t("nav.paymentHistory")}
                    </Link>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    logout();
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  {t("nav.logout")}
                </button>
              </>
            ) : (
              <div className="flex gap-2.5 pt-1">
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-line text-center text-sm font-medium text-ink hover:bg-gray-50 transition-colors"
                >
                  {t("nav.login")}
                </Link>
                <Link
                  href="/register"
                  onClick={() => setOpen(false)}
                  className="flex-1 py-2.5 rounded-xl bg-brand-600 text-center text-sm font-semibold text-white shadow-xs hover:bg-brand-700 transition-colors"
                >
                  {t("nav.signUp")}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
