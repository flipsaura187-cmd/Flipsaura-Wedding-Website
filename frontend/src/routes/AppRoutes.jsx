import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation, Link } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import { ListingProvider } from "@/context/ListingContext";
import { useTranslation } from "react-i18next";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import NativeAppController from "@/components/native/NativeAppController";

// Public pages
import HomePage from "@/pages/home";
import AboutPage from "@/pages/about";
import AccountPage from "@/pages/account";
import BlogsPage from "@/pages/blogs";
import BlogDetail from "@/pages/blog-detail";
import CategoryPage from "@/pages/category";
import CheckoutPage from "@/pages/checkout";
import ContactPage from "@/pages/contact";
import ForgotPasswordPage from "@/pages/forgot-password";
import LoginPage from "@/pages/login";
import RegisterPage from "@/pages/register";
import VerifyOtpPage from "@/pages/verify-otp";
import ResetPasswordPage from "@/pages/reset-password";
import ProductPage from "@/pages/product";
import VenueDetailPage from "@/pages/venue-detail";
import VenueListingView from "@/components/venue/VenueListingView";
import PrivacyPolicy from "@/pages/privacy-policy";
import RefundPolicy from "@/pages/refund-cancellation-policy";
import ShippingPolicy from "@/pages/shipping-policy";
import Terms from "@/pages/terms-of-service";
import VehiclesPage from "@/pages/vehicles";
import VehicleDetailPage from "@/pages/vehicle-detail";
import EventsPage from "@/pages/events";
import EventDetailPage from "@/pages/event-detail";
import EventRegisterPage from "@/pages/event-register";
import EventSuccessPage from "@/pages/event-success";
import EventFailedPage from "@/pages/event-failed";
import InvitesPage from "@/pages/invites";
import InviteBuilderPage from "@/pages/invite-builder";
import PublicInvitationPage from "@/pages/public-invitation";

// Admin pages
import AdminLayout from "@/pages/admin/layout";
import AdminDashboard from "@/pages/admin/dashboard";
import AdminEvents from "@/pages/admin/events";
import AdminEventForm from "@/pages/admin/event-form";
import AdminEventRegistrations from "@/pages/admin/event-registrations";
import AdminVendors from "@/pages/admin/vendors";
import AdminHotels from "@/pages/admin/hotels";
import AdminVenues from "@/pages/admin/venues";
import AdminPhotography from "@/pages/admin/photography";
import AdminMehandi from "@/pages/admin/mehandi";
import AdminCategories from "@/pages/admin/categories";
import AdminItems from "@/pages/admin/items";
import AdminBookings from "@/pages/admin/bookings";
import AdminBlogs from "@/pages/admin/blogs";
import AdminBlogCreate from "@/pages/admin/blog-create";
import AdminUsers from "@/pages/admin/users";
import AdminVehicles from "@/pages/admin/vehicles";
import AdminVehicleBookings from "@/pages/admin/vehicle-bookings";

// Vendor pages
import VendorLayout from "@/pages/vendor/layout";
import VendorDashboard from "@/pages/vendor/dashboard";
import VendorOnboardingPage from "@/pages/vendor/onboarding";
import VendorItems from "@/pages/vendor/items";
import VendorRooms from "@/pages/vendor/rooms";
import VendorBookings from "@/pages/vendor/bookings";
import VendorVehicles from "@/pages/vendor/vehicles";
import VendorVehicleBookings from "@/pages/vendor/vehicle-bookings";
import VendorHomeSetupPage from "@/pages/vendor/home-setup";
import VendorHomeSetupCategoryPage from "@/pages/vendor/home-setup-category";

function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <div className="min-h-[55vh] flex flex-col items-center justify-center px-4 text-center">
      <h1 className="text-4xl font-bold text-ink mb-3">404</h1>
      <p className="text-muted mb-6">{t("common.pageNotFound")}</p>
      <Link to="/" className="rounded-xl bg-brand-700 px-5 py-3 font-semibold text-white hover:bg-brand-800">
        {t("common.backToHome")}
      </Link>
    </div>
  );
}

function AppShell() {
  const { pathname } = useLocation();
  const isStandaloneInvite = pathname.startsWith("/i/") || pathname.startsWith("/preview/");

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <NativeAppController />
      {!isStandaloneInvite && <Navbar />}

      <main>
        <Routes>
          {/* Public routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/blogs" element={<BlogsPage />} />
          <Route path="/blogs/:slug" element={<BlogDetail />} />
          <Route path="/categories" element={<Navigate to="/" replace />} />
          <Route path="/invites" element={<InvitesPage />} />
          <Route path="/invites/templates/:slug" element={<InvitesPage />} />
          <Route path="/invites/builder" element={<InviteBuilderPage />} />
          <Route path="/invites/builder/:templateSlug" element={<InviteBuilderPage />} />
          <Route path="/invite-builder" element={<InviteBuilderPage />} />
          <Route path="/invite-builder/:templateSlug" element={<InviteBuilderPage />} />
          <Route path="/i/:slug" element={<PublicInvitationPage />} />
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

            {/* Admin routes */}
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="events" element={<AdminEvents />} />
              <Route path="events/new" element={<AdminEventForm />} />
              <Route path="events/:id/edit" element={<AdminEventForm />} />
              <Route path="events/:id/registrations" element={<AdminEventRegistrations />} />
              <Route path="vendors" element={<AdminVendors />} />
              <Route path="hotels" element={<AdminHotels />} />
              <Route path="venues" element={<AdminVenues />} />
              <Route path="photography" element={<AdminPhotography />} />
              <Route path="mehandi" element={<AdminMehandi />} />
              <Route path="categories" element={<AdminCategories />} />
              <Route path="items" element={<AdminItems />} />
              <Route path="bookings" element={<AdminBookings />} />
              <Route path="vehicles" element={<AdminVehicles />} />
              <Route path="vehicle-bookings" element={<AdminVehicleBookings />} />
              <Route path="blogs" element={<AdminBlogs />} />
              <Route path="blogs/create" element={<AdminBlogCreate />} />
              <Route path="users" element={<AdminUsers />} />
            </Route>

            {/* Vendor routes */}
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
            <Route path="/portal" element={<Navigate to="/vendor/dashboard" replace />} />
            <Route path="/vendor-portal" element={<Navigate to="/vendor/dashboard" replace />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
      </main>

      {!isStandaloneInvite && <Footer />}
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
