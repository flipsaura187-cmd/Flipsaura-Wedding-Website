"use client";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/context/AuthContext";
import { useSearchParams, useRouter } from "@/compat/navigation";
import Link from "@/compat/Link";
import {
  User,
  CalendarCheck2,
  Heart,
  CreditCard,
  ShoppingBag,
  Car,
  MailOpen,
  Clock,
  CheckCircle2,
  IndianRupee,
  PackageCheck,
  LogOut,
  CalendarHeart,
} from "lucide-react";
import api from "@/api/axios";
import MyInvitationsSection from "@/components/invites/MyInvitationsSection";
import { cldUrl } from "@/lib/cloudinary";
import { selectCartCount } from "@/store/cartSlice";
import {
  fetchCustomerDashboard,
  fetchCustomerProfile,
  fetchWishlist,
  selectCustomerDashboard,
  selectCustomerProfile,
  selectWishlistCount,
} from "@/store/customerSlice";
import CustomerBookingsSection from "@/components/customer/CustomerBookingsSection";
import CustomerProfilePanel from "@/components/customer/CustomerProfilePanel";
import PaymentHistorySection from "@/components/customer/PaymentHistorySection";
import SavedServicesSection from "@/components/customer/SavedServicesSection";

const DASHBOARD_TABS = [
  { id: "bookings", labelKey: "account.portal.tabs.bookings", icon: CalendarCheck2 },
  { id: "profile", labelKey: "account.portal.tabs.profile", icon: User },
  { id: "wishlist", labelKey: "account.portal.tabs.wishlist", icon: Heart },
  { id: "payments", labelKey: "account.portal.tabs.payments", icon: CreditCard },
  { id: "vehicles", labelKey: "account.portal.tabs.vehicles", icon: Car },
  { id: "invitations", labelKey: "account.portal.tabs.invitations", icon: MailOpen },
];

function resolveTabFromQuery(rawTab) {
  const t = String(rawTab || "").toLowerCase();
  if (t === "services" || t === "bookings") return "bookings";
  if (["profile", "wishlist", "payments", "vehicles", "invitations"].includes(t)) return t;
  return "bookings";
}

export default function AccountPage() {
  const { t } = useTranslation("marketplace");
  const dispatch = useDispatch();
  const router = useRouter();
  const { user, loading: authLoading, logout } = useAuth();
  const [sp] = useSearchParams();

  const isVerifiedBanner = sp?.get("verified") === "true";
  const newBookingId = sp?.get("booking");
  const queryTab = sp?.get("tab");

  const [bookings, setBookings] = useState([]);
  const [vehicleBookings, setVehicleBookings] = useState([]);
  const [invitationsCount, setInvitationsCount] = useState(0);
  const [activeTab, setActiveTab] = useState(() => resolveTabFromQuery(queryTab));
  const [loading, setLoading] = useState(true);

  const dashboard = useSelector(selectCustomerDashboard);
  const profile = useSelector(selectCustomerProfile);
  const wishlistCount = useSelector(selectWishlistCount);
  const cartCount = useSelector(selectCartCount);

  useEffect(() => {
    setActiveTab(resolveTabFromQuery(queryTab));
  }, [queryTab]);

  const confirmedBooking = bookings.find((b) => b._id === newBookingId);

  const loadData = async () => {
    try {
      const [bRes, vRes] = await Promise.allSettled([
        api.get("/api/bookings"),
        api.get("/api/vehicles/customer/bookings"),
      ]);
      if (bRes.status === "fulfilled" && bRes.value?.data?.ok) {
        setBookings(bRes.value.data.data?.bookings || bRes.value.data.bookings || []);
      }
      if (vRes.status === "fulfilled" && vRes.value?.data?.ok) {
        setVehicleBookings(vRes.value.data.data?.bookings || []);
      }
    } catch (err) {
      console.warn("Failed to load bookings:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadData();
      dispatch(fetchCustomerDashboard());
      dispatch(fetchCustomerProfile());
      dispatch(fetchWishlist());
    }
  }, [user, dispatch]);

  const switchTab = (tabId) => {
    setActiveTab(tabId);
    router.replace(`/account?tab=${tabId}`);
  };

  if (authLoading) {
    return (
      <div className="max-w-container mx-auto px-4 py-14 space-y-6" aria-label={t("account.loadingDetails")}>
        <div className="h-32 rounded-3xl bg-brand-100/40 animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-white border border-brand-100 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-container mx-auto px-4 py-20 text-center">
        <div className="max-w-md mx-auto bg-white p-8 rounded-3xl border border-brand-100 shadow-sm space-y-4">
          <h2 className="font-serif text-2xl font-bold text-ink">{t("account.portal.guestTitle")}</h2>
          <p className="text-sm text-muted">
            {t("account.portal.guestDesc")}
          </p>
          <Link
            href="/login?next=/account"
            className="inline-block px-6 py-3 rounded-xl bg-brand-600 text-white font-bold text-sm"
          >
            {t("account.portal.guestSignInBtn")}
          </Link>
        </div>
      </div>
    );
  }

  const summary = dashboard?.summary || {};
  const statsCards = [
    {
      label: t("account.portal.stats.totalBooked"),
      value: summary.totalBookedServices ?? bookings.length,
      icon: PackageCheck,
      tone: "bg-brand-50 text-brand-700 border-brand-200",
    },
    {
      label: t("account.portal.stats.upcoming"),
      value: summary.upcomingServices ?? 0,
      icon: CalendarCheck2,
      tone: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    {
      label: t("account.portal.stats.completed"),
      value: summary.completedServices ?? 0,
      icon: CheckCircle2,
      tone: "bg-sky-50 text-sky-700 border-sky-200",
    },
    {
      label: t("account.portal.stats.pending"),
      value: summary.pendingBookings ?? 0,
      icon: Clock,
      tone: "bg-amber-50 text-amber-700 border-amber-200",
    },
    {
      label: t("account.portal.stats.totalSpent"),
      value: `₹${Number(summary.totalAmountSpent || 0).toLocaleString("en-IN")}`,
      icon: IndianRupee,
      tone: "bg-purple-50 text-purple-700 border-purple-200",
    },
  ];

  const displayName = profile?.fullName || user.name || t("account.portal.guestFallback");
  const displayAvatar = profile?.avatar || user.avatar || "";

  return (
    <section className="py-8 sm:py-12 bg-surface min-h-[85vh]">
      <div className="max-w-container mx-auto px-4 space-y-6">
        {confirmedBooking && (
          <div className="bg-emerald-50 border border-emerald-200 p-5 rounded-2xl shadow-xs flex items-center gap-3">
            <span className="text-2xl">🎉</span>
            <div>
              <h3 className="font-serif font-bold text-emerald-950 text-base">
                {t("account.portal.bookingConfirmedTitle")}
              </h3>
              <p className="text-xs sm:text-sm text-emerald-800 mt-0.5">
                {t("account.portal.thankYouBefore")} <strong>{confirmedBooking.item?.title}</strong> {t("account.portal.thankYouAfter")}
              </p>
            </div>
          </div>
        )}

        {isVerifiedBanner && !confirmedBooking && (
          <div className="bg-emerald-50 border border-emerald-200 p-5 rounded-2xl shadow-xs flex items-center gap-3">
            <span className="text-2xl">✅</span>
            <div>
              <h3 className="font-serif font-bold text-emerald-950 text-base">
                {t("account.whatsappVerifiedTitle")}
              </h3>
              <p className="text-xs sm:text-sm text-emerald-800 mt-0.5">
                {t("account.welcomeBefore")} <strong>{displayName}</strong>{t("account.welcomeAfter")}
              </p>
            </div>
          </div>
        )}

        {/* Premium Profile Header Banner */}
        <div className="bg-white rounded-3xl border border-brand-100 shadow-xs p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            {displayAvatar ? (
              <img
                src={displayAvatar}
                alt={displayName}
                className="w-16 h-16 rounded-2xl object-cover border-2 border-brand-200 shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-500 to-wine text-white flex items-center justify-center font-serif font-bold text-2xl shrink-0">
                {displayName.charAt(0).toUpperCase()}
              </div>
            )}

            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink truncate">
                  {t("account.greeting", { name: displayName })}
                </h1>
                <span className="capitalize font-bold text-[11px] px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200">
                  {user.role || t("account.portal.customerFallback")}
                </span>
              </div>
              <div className="text-xs sm:text-sm text-muted flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>📧 {user.email}</span>
                {(profile?.phone || user.phone) && <span>📞 {profile?.phone || user.phone}</span>}
                {profile?.upcomingEventDate && (
                  <span className="inline-flex items-center gap-1 font-semibold text-brand-700">
                    <CalendarHeart className="w-3.5 h-3.5" /> {t("account.portal.eventDateLabel", { date: profile.upcomingEventDate })}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/cart"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-800 border border-brand-200 text-xs font-bold transition"
            >
              <ShoppingBag className="w-4 h-4 text-brand-600" />
              <span>{t("account.portal.myCart")}</span>
              {cartCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-brand-600 text-white text-[10px]">
                  {cartCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 text-xs font-bold transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> {t("account.signOut")}
            </button>
          </div>
        </div>

        {/* Real Backend Dashboard Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {statsCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="bg-white rounded-2xl border border-brand-100 p-4 shadow-2xs flex items-center gap-3"
              >
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${card.tone}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-muted leading-tight">
                    {card.label}
                  </div>
                  <div className="font-serif text-lg sm:text-xl font-extrabold text-ink truncate">
                    {card.value}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {DASHBOARD_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const badge =
              tab.id === "bookings"
                ? bookings.length
                : tab.id === "wishlist"
                ? wishlistCount
                : tab.id === "vehicles"
                ? vehicleBookings.length
                : tab.id === "invitations"
                ? invitationsCount
                : 0;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer ${
                  isActive
                    ? "bg-brand-600 text-white shadow-sm"
                    : "bg-white text-ink/80 border border-brand-100 hover:bg-brand-50"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t(tab.labelKey)}</span>
                {badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      isActive ? "bg-white/20 text-white" : "bg-brand-50 text-brand-700"
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Active Tab View */}
        {activeTab === "bookings" && (
          <CustomerBookingsSection bookings={bookings} loading={loading} onRefresh={loadData} />
        )}

        {activeTab === "profile" && <CustomerProfilePanel />}

        {activeTab === "wishlist" && <SavedServicesSection />}

        {activeTab === "payments" && <PaymentHistorySection />}

        {activeTab === "invitations" && <MyInvitationsSection onCountChange={setInvitationsCount} />}

        {activeTab === "vehicles" && (
          vehicleBookings.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-3xl border border-brand-100 text-muted">
              <p className="mb-3">{t("account.noVehicleBookings")}</p>
              <Link
                href="/vehicles"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition shadow-xs"
              >
                <span>{t("account.exploreVehicles")}</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {vehicleBookings.map((vb) => {
                const v = vb.vehicle;
                return (
                  <div
                    key={vb._id}
                    className="p-5 rounded-2xl border border-brand-100 bg-white shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4">
                      {v?.images?.[0] ? (
                        <img
                          src={cldUrl(v.images[0], "f_auto,q_auto,w_200")}
                          alt={v.name}
                          width={80}
                          height={64}
                          loading="lazy"
                          decoding="async"
                          className="w-20 h-16 rounded-xl object-cover border border-line shrink-0"
                        />
                      ) : (
                        <div className="w-20 h-16 rounded-xl bg-gray-100 flex items-center justify-center text-2xl shrink-0">
                          🚗
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-bold text-ink text-sm sm:text-base">
                            {v ? `${v.brand} ${v.model}` : t("account.vehicleBookingFallback")}
                          </h4>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-brand-50 text-brand-700 border border-brand-200">
                            {vb.serviceType === "rental" ? t("account.selfDriveRental") : t("account.chauffeurTransport")}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                              vb.status === "CONFIRMED"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : vb.status === "CANCELLED"
                                ? "bg-rose-50 text-rose-700 border border-rose-200"
                                : "bg-amber-50 text-amber-700 border border-amber-200"
                            }`}
                          >
                            {vb.status}
                          </span>
                        </div>
                        <p className="text-xs text-muted mt-1">
                          {t("account.bookingIdLabel")} <span className="font-mono">{vb._id}</span> • {t("account.cityLabel")} {vb.city || v?.city || "—"}
                        </p>
                        <p className="text-xs text-ink font-medium mt-0.5">
                          {vb.serviceType === "rental"
                            ? t("account.rentalDates", {
                                start: vb.rentalDetails?.startDate || "—",
                                end: vb.rentalDetails?.endDate || "—",
                              })
                            : t("account.travelDate", {
                                date: vb.transportDetails?.travelDate || "—",
                                tripType: vb.transportDetails?.tripType || t("account.tripFallback"),
                              })}
                        </p>
                      </div>
                    </div>

                    <div className="flex md:flex-col items-center md:items-end justify-between gap-2 pt-3 md:pt-0 border-t md:border-t-0 border-gray-100">
                      <div className="text-right">
                        <span className="text-[11px] text-muted block">{t("account.estimatedTotal")}</span>
                        <span className="text-base font-bold text-brand-700">
                          ₹{Number(vb.priceBreakdown?.totalAmount || vb.priceBreakdown?.quotedAmount || 0).toLocaleString("en-IN")}
                        </span>
                      </div>
                      {v?._id && (
                        <Link
                          href={`/vehicles/${v._id}`}
                          className="px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700 transition"
                        >
                          {t("account.viewVehicle")}
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}
      </div>
    </section>
  );
}
