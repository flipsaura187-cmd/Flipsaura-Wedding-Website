import { Suspense, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AuthProvider } from "@/context/AuthContext";
import { ListingProvider } from "@/context/ListingContext";
import { routeLoaders } from "@/routes/routeLoaders";
import { lazyWithRetry } from "@/utils/chunkRecovery";
import ErrorBoundary from "@/components/ErrorBoundary";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import HomePage from "@/pages/home";
import CustomerSessionSync from "@/components/customer/CustomerSessionSync";
import NativeAppController from "@/components/native/NativeAppController";
import { isCustomerOnlyApp } from "@/utils/nativeBridge";

const BeplanrChatWidget = lazyWithRetry(() => import("@/components/chat/BeplanrChatWidget"));

// Public pages (lazy-loaded with stale-chunk recovery)
const AboutPage = lazyWithRetry(routeLoaders.about);
const AccountPage = lazyWithRetry(routeLoaders.account);
const CartPage = lazyWithRetry(routeLoaders.cart);
const BookingSuccessPage = lazyWithRetry(routeLoaders.bookingSuccess);
const BlogsPage = lazyWithRetry(routeLoaders.blogs);
const BlogDetail = lazyWithRetry(routeLoaders.blogDetail);
const CategoryPage = lazyWithRetry(routeLoaders.category);
const CheckoutPage = lazyWithRetry(routeLoaders.checkout);
const ContactPage = lazyWithRetry(routeLoaders.contact);
const ForgotPasswordPage = lazyWithRetry(routeLoaders.forgotPassword);
const LoginPage = lazyWithRetry(routeLoaders.login);
const RegisterPage = lazyWithRetry(routeLoaders.register);
const VerifyOtpPage = lazyWithRetry(routeLoaders.verifyOtp);
const ResetPasswordPage = lazyWithRetry(routeLoaders.resetPassword);
const ProductPage = lazyWithRetry(routeLoaders.product);
const VenueDetailPage = lazyWithRetry(routeLoaders.venueDetail);
const VenueListingView = lazyWithRetry(routeLoaders.venueListing);
const PrivacyPolicy = lazyWithRetry(routeLoaders.privacyPolicy);
const RefundPolicy = lazyWithRetry(routeLoaders.refundPolicy);
const ShippingPolicy = lazyWithRetry(routeLoaders.shippingPolicy);
const Terms = lazyWithRetry(routeLoaders.terms);
const VehiclesPage = lazyWithRetry(routeLoaders.vehicles);
const VehicleDetailPage = lazyWithRetry(routeLoaders.vehicleDetail);
const EventsPage = lazyWithRetry(routeLoaders.events);
const EventDetailPage = lazyWithRetry(routeLoaders.eventDetail);
const EventRegisterPage = lazyWithRetry(routeLoaders.eventRegister);
const EventSuccessPage = lazyWithRetry(routeLoaders.eventSuccess);
const EventFailedPage = lazyWithRetry(routeLoaders.eventFailed);
const InvitesPage = lazyWithRetry(routeLoaders.invites);
const InviteBuilderPage = lazyWithRetry(routeLoaders.inviteBuilder);
const PublicInvitationPage = lazyWithRetry(routeLoaders.publicInvitation);
const PreviewInvitationPage = lazyWithRetry(routeLoaders.previewInvitation);

// Admin pages (lazy-loaded with stale-chunk recovery)
const AdminLayout = lazyWithRetry(routeLoaders.adminLayout);
const AdminDashboard = lazyWithRetry(routeLoaders.adminDashboard);
const AdminAiAssistant = lazyWithRetry(routeLoaders.adminAiAssistant);
const AdminInvitations = lazyWithRetry(routeLoaders.adminInvitations);
const AdminEvents = lazyWithRetry(routeLoaders.adminEvents);
const AdminEventForm = lazyWithRetry(routeLoaders.adminEventForm);
const AdminEventRegistrations = lazyWithRetry(routeLoaders.adminEventRegistrations);
const AdminVendors = lazyWithRetry(routeLoaders.adminVendors);
const AdminHotels = lazyWithRetry(routeLoaders.adminHotels);
const AdminVenues = lazyWithRetry(routeLoaders.adminVenues);
const AdminPhotography = lazyWithRetry(routeLoaders.adminPhotography);
const AdminMehandi = lazyWithRetry(routeLoaders.adminMehandi);
const AdminMakeup = lazyWithRetry(routeLoaders.adminMakeup);
const AdminCategories = lazyWithRetry(routeLoaders.adminCategories);
const AdminItems = lazyWithRetry(routeLoaders.adminItems);
const AdminBookings = lazyWithRetry(routeLoaders.adminBookings);
const AdminPayments = lazyWithRetry(routeLoaders.adminPayments);
const AdminBlogs = lazyWithRetry(routeLoaders.adminBlogs);
const AdminBlogCreate = lazyWithRetry(routeLoaders.adminBlogCreate);
const AdminUsers = lazyWithRetry(routeLoaders.adminUsers);
const AdminVehicles = lazyWithRetry(routeLoaders.adminVehicles);
const AdminVehicleBookings = lazyWithRetry(routeLoaders.adminVehicleBookings);

// Vendor pages (lazy-loaded with stale-chunk recovery)
const VendorLayout = lazyWithRetry(routeLoaders.vendorLayout);
const VendorDashboard = lazyWithRetry(routeLoaders.vendorDashboard);
const VendorOnboardingPage = lazyWithRetry(routeLoaders.vendorOnboarding);
const VendorItems = lazyWithRetry(routeLoaders.vendorItems);
const VendorRooms = lazyWithRetry(routeLoaders.vendorRooms);
const VendorBookings = lazyWithRetry(routeLoaders.vendorBookings);
const VendorVehicles = lazyWithRetry(routeLoaders.vendorVehicles);
const VendorVehicleBookings = lazyWithRetry(routeLoaders.vendorVehicleBookings);
const VendorHomeSetupPage = lazyWithRetry(routeLoaders.vendorHomeSetup);
const VendorHomeSetupCategoryPage = lazyWithRetry(routeLoaders.vendorHomeSetupCategory);

function RouteFallback() {
  const { t } = useTranslation("common");
  return (
    <div
      className="min-h-[60vh] bg-white flex items-center justify-center"
      aria-busy="true"
      aria-label={t("actions.loadingPage")}
    >
      <div className="w-8 h-8 rounded-full border-2 border-brand-200 border-t-brand-600 animate-spin" />
    </div>
  );
}

function AppShell() {
  const { pathname } = useLocation();
  const isStandaloneInvite = pathname.startsWith("/i/") || pathname.startsWith("/preview/");
  const customerOnly = isCustomerOnlyApp();

  useEffect(() => {
    if (pathname !== "/about") {
      window.scrollTo(0, 0);
    }

    const isNonPublicRoute =
      pathname.startsWith("/admin") ||
      pathname.startsWith("/vendor") ||
      pathname.startsWith("/preview/");
    if (!isNonPublicRoute) {
      const normalizedPath = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
      const canonicalHref = `https://www.beplanr.com${normalizedPath}`;
      let link = document.querySelector('link[rel="canonical"]');
      if (!link) {
        link = document.createElement("link");
        link.setAttribute("rel", "canonical");
        document.head.appendChild(link);
      }
      link.setAttribute("href", canonicalHref);
    }
  }, [pathname]);

  return (
    <>
      <NativeAppController />
      <CustomerSessionSync />
      {!isStandaloneInvite && <Navbar />}

      <main>
        <ErrorBoundary resetKey={pathname}>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Public routes */}
              <Route path="/" element={<HomePage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/account" element={<AccountPage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/booking-success" element={<BookingSuccessPage />} />
              <Route path="/blogs" element={<BlogsPage />} />
              <Route path="/blogs/:slug" element={<BlogDetail />} />
              <Route path="/invites" element={<InvitesPage />} />
              <Route path="/invites/templates/:slug" element={<InvitesPage />} />
              <Route path="/invites/builder" element={<InviteBuilderPage />} />
              <Route path="/invites/builder/:templateSlug" element={<InviteBuilderPage />} />
              <Route path="/i/:slug" element={<PublicInvitationPage />} />
              <Route path="/preview/:token" element={<PreviewInvitationPage />} />
              <Route path="/categories/:slug" element={<CategoryPage />} />
              <Route path="/venues" element={<VenueListingView />} />
              <Route path="/venue_details/:id" element={<VenueDetailPage />} />
              <Route path="/venue-details/:id" element={<VenueDetailPage />} />
              <Route path="/venues/:id" element={<VenueDetailPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/verify-otp" element={<VerifyOtpPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
              <Route path="/product/:id" element={<ProductPage />} />
              <Route path="/privacy-policy" element={<PrivacyPolicy />} />
              <Route path="/refund-cancellation-policy" element={<RefundPolicy />} />
              <Route path="/shipping-policy" element={<ShippingPolicy />} />
              <Route path="/terms-of-service" element={<Terms />} />

              {/* Vehicle Rental & Booking routes */}
              <Route path="/vehicles" element={<VehiclesPage />} />
              <Route path="/vehicles/:id" element={<VehicleDetailPage />} />

              {/* FlipsAura Events Public routes */}
              <Route path="/events" element={<EventsPage />} />
              <Route path="/events/:slug" element={<EventDetailPage />} />
              <Route path="/events/:slug/register" element={<EventRegisterPage />} />
              <Route path="/events/registration/success" element={<EventSuccessPage />} />
              <Route path="/events/registration/payment-failed" element={<EventFailedPage />} />

              {/* Admin routes (disabled in customer-only Android app builds) */}
              {customerOnly ? (
                <Route path="/admin/*" element={<Navigate to="/" replace />} />
              ) : (
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<Navigate to="/admin/dashboard" replace />} />
                  <Route path="dashboard" element={<AdminDashboard />} />
                  <Route path="ai-assistant" element={<AdminAiAssistant />} />
                  <Route path="invitations" element={<AdminInvitations />} />
                  <Route path="events" element={<AdminEvents />} />
                  <Route path="events/new" element={<AdminEventForm />} />
                  <Route path="events/:id/edit" element={<AdminEventForm />} />
                  <Route path="events/:id/registrations" element={<AdminEventRegistrations />} />
                  <Route path="vendors" element={<AdminVendors />} />
                  <Route path="hotels" element={<AdminHotels />} />
                  <Route path="venues" element={<AdminVenues />} />
                  <Route path="photography" element={<AdminPhotography />} />
                  <Route path="mehandi" element={<AdminMehandi />} />
                  <Route path="makeup" element={<AdminMakeup />} />
                  <Route path="categories" element={<AdminCategories />} />
                  <Route path="items" element={<AdminItems />} />
                  <Route path="bookings" element={<AdminBookings />} />
                  <Route path="payments" element={<AdminPayments />} />
                  <Route path="vehicles" element={<AdminVehicles />} />
                  <Route path="vehicle-bookings" element={<AdminVehicleBookings />} />
                  <Route path="blogs" element={<AdminBlogs />} />
                  <Route path="blogs/create" element={<AdminBlogCreate />} />
                  <Route path="users" element={<AdminUsers />} />
                </Route>
              )}

              {/* Vendor routes (disabled in customer-only Android app builds) */}
              {customerOnly ? (
                <Route path="/vendor/*" element={<Navigate to="/" replace />} />
              ) : (
                <Route path="/vendor" element={<VendorLayout />}>
                  <Route index element={<Navigate to="/vendor/dashboard" replace />} />
                  <Route path="portal" element={<VendorDashboard />} />
                  <Route path="dashboard" element={<VendorDashboard />} />
                  <Route path="onboarding" element={<VendorOnboardingPage />} />
                  <Route path="items" element={<VendorItems />} />
                  <Route path="rooms" element={<VendorRooms />} />
                  <Route path="bookings" element={<VendorBookings />} />
                  <Route path="vehicles" element={<VendorVehicles />} />
                  <Route path="vehicle-bookings" element={<VendorVehicleBookings />} />
                  <Route path="home-setup" element={<VendorHomeSetupPage />} />
                  <Route path="home-setup/:category" element={<VendorHomeSetupCategoryPage />} />
                </Route>
              )}
              <Route path="/portal" element={<Navigate to={customerOnly ? "/" : "/vendor/dashboard"} replace />} />
              <Route path="/vendor-portal" element={<Navigate to={customerOnly ? "/" : "/vendor/dashboard"} replace />} />
              {/* Friendly customer route redirects */}
              <Route path="/wishlist" element={<Navigate to="/account?tab=wishlist" replace />} />
              <Route path="/blog" element={<Navigate to="/blogs" replace />} />
              <Route path="/hotels" element={<Navigate to="/categories/hotels" replace />} />
              <Route path="/photography" element={<Navigate to="/categories/photographer-videographer" replace />} />
              <Route path="/mehandi" element={<Navigate to="/categories/mehndi-services" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>

      {!isStandaloneInvite && <Footer />}
      <Suspense fallback={null}>
        <BeplanrChatWidget />
      </Suspense>
    </>
  );
}

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ListingProvider>
          <AppShell />
        </ListingProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
