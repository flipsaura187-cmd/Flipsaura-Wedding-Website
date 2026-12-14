import { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import { ListingProvider } from "@/context/ListingContext";
import { routeLoaders } from "@/routes/routeLoaders";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import HomePage from "@/pages/home";
import CustomerSessionSync from "@/components/customer/CustomerSessionSync";

// Public pages (lazy-loaded)
const AboutPage = lazy(routeLoaders.about);
const AccountPage = lazy(routeLoaders.account);
const CartPage = lazy(routeLoaders.cart);
const BookingSuccessPage = lazy(routeLoaders.bookingSuccess);
const BlogsPage = lazy(routeLoaders.blogs);
const BlogDetail = lazy(routeLoaders.blogDetail);
const CategoryPage = lazy(routeLoaders.category);
const CheckoutPage = lazy(routeLoaders.checkout);
const ContactPage = lazy(routeLoaders.contact);
const ForgotPasswordPage = lazy(routeLoaders.forgotPassword);
const LoginPage = lazy(routeLoaders.login);
const RegisterPage = lazy(routeLoaders.register);
const VerifyOtpPage = lazy(routeLoaders.verifyOtp);
const ResetPasswordPage = lazy(routeLoaders.resetPassword);
const ProductPage = lazy(routeLoaders.product);
const VenueDetailPage = lazy(routeLoaders.venueDetail);
const VenueListingView = lazy(routeLoaders.venueListing);
const PrivacyPolicy = lazy(routeLoaders.privacyPolicy);
const RefundPolicy = lazy(routeLoaders.refundPolicy);
const ShippingPolicy = lazy(routeLoaders.shippingPolicy);
const Terms = lazy(routeLoaders.terms);
const VehiclesPage = lazy(routeLoaders.vehicles);
const VehicleDetailPage = lazy(routeLoaders.vehicleDetail);
const EventsPage = lazy(routeLoaders.events);
const EventDetailPage = lazy(routeLoaders.eventDetail);
const EventRegisterPage = lazy(routeLoaders.eventRegister);
const EventSuccessPage = lazy(routeLoaders.eventSuccess);
const EventFailedPage = lazy(routeLoaders.eventFailed);
const InvitesPage = lazy(routeLoaders.invites);
const InviteBuilderPage = lazy(routeLoaders.inviteBuilder);
const PublicInvitationPage = lazy(routeLoaders.publicInvitation);

// Admin pages (lazy-loaded)
const AdminLayout = lazy(routeLoaders.adminLayout);
const AdminDashboard = lazy(routeLoaders.adminDashboard);
const AdminEvents = lazy(routeLoaders.adminEvents);
const AdminEventForm = lazy(routeLoaders.adminEventForm);
const AdminEventRegistrations = lazy(routeLoaders.adminEventRegistrations);
const AdminVendors = lazy(routeLoaders.adminVendors);
const AdminHotels = lazy(routeLoaders.adminHotels);
const AdminVenues = lazy(routeLoaders.adminVenues);
const AdminPhotography = lazy(routeLoaders.adminPhotography);
const AdminMehandi = lazy(routeLoaders.adminMehandi);
const AdminMakeup = lazy(routeLoaders.adminMakeup);
const AdminCategories = lazy(routeLoaders.adminCategories);
const AdminItems = lazy(routeLoaders.adminItems);
const AdminBookings = lazy(routeLoaders.adminBookings);
const AdminBlogs = lazy(routeLoaders.adminBlogs);
const AdminBlogCreate = lazy(routeLoaders.adminBlogCreate);
const AdminUsers = lazy(routeLoaders.adminUsers);
const AdminVehicles = lazy(routeLoaders.adminVehicles);
const AdminVehicleBookings = lazy(routeLoaders.adminVehicleBookings);

// Vendor pages (lazy-loaded)
const VendorLayout = lazy(routeLoaders.vendorLayout);
const VendorDashboard = lazy(routeLoaders.vendorDashboard);
const VendorOnboardingPage = lazy(routeLoaders.vendorOnboarding);
const VendorItems = lazy(routeLoaders.vendorItems);
const VendorRooms = lazy(routeLoaders.vendorRooms);
const VendorBookings = lazy(routeLoaders.vendorBookings);
const VendorVehicles = lazy(routeLoaders.vendorVehicles);
const VendorVehicleBookings = lazy(routeLoaders.vendorVehicleBookings);
const VendorHomeSetupPage = lazy(routeLoaders.vendorHomeSetup);
const VendorHomeSetupCategoryPage = lazy(routeLoaders.vendorHomeSetupCategory);

function RouteFallback() {
  return (
    <div
      className="min-h-[60vh] bg-white flex items-center justify-center"
      aria-busy="true"
      aria-label="Loading page"
    >
      <div className="w-8 h-8 rounded-full border-2 border-brand-200 border-t-brand-600 animate-spin" />
    </div>
  );
}

function AppShell() {
  const { pathname } = useLocation();
  const isStandaloneInvite = pathname.startsWith("/i/");

  return (
    <>
      <CustomerSessionSync />
      {!isStandaloneInvite && <Navbar />}

      <main>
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
              <Route path="makeup" element={<AdminMakeup />} />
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
          </Routes>
        </Suspense>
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
