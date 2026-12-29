const prefetched = new Set();

export const routeLoaders = {
  // Public pages
  about: () => import("@/pages/about"),
  account: () => import("@/pages/account"),
  cart: () => import("@/pages/cart"),
  bookingSuccess: () => import("@/pages/booking-success"),
  blogs: () => import("@/pages/blogs"),
  blogDetail: () => import("@/pages/blog-detail"),
  category: () => import("@/pages/category"),
  checkout: () => import("@/pages/checkout"),
  contact: () => import("@/pages/contact"),
  login: () => import("@/pages/login"),
  register: () => import("@/pages/register"),
  verifyOtp: () => import("@/pages/verify-otp"),
  resetPassword: () => import("@/pages/reset-password"),
  product: () => import("@/pages/product"),
  venueDetail: () => import("@/pages/venue-detail"),
  venueListing: () => import("@/components/venue/VenueListingView"),
  privacyPolicy: () => import("@/pages/privacy-policy"),
  refundPolicy: () => import("@/pages/refund-cancellation-policy"),
  shippingPolicy: () => import("@/pages/shipping-policy"),
  terms: () => import("@/pages/terms-of-service"),
  vehicles: () => import("@/pages/vehicles"),
  vehicleDetail: () => import("@/pages/vehicle-detail"),
  events: () => import("@/pages/events"),
  eventDetail: () => import("@/pages/event-detail"),
  eventRegister: () => import("@/pages/event-register"),
  eventSuccess: () => import("@/pages/event-success"),
  eventFailed: () => import("@/pages/event-failed"),
  invites: () => import("@/pages/invites"),
  inviteBuilder: () => import("@/pages/invite-builder"),
  publicInvitation: () => import("@/pages/public-invitation"),
  previewInvitation: () => import("@/pages/preview-invitation"),

  // Admin pages
  adminLayout: () => import("@/pages/admin/layout"),
  adminDashboard: () => import("@/pages/admin/dashboard"),
  adminAiAssistant: () => import("@/pages/admin/ai-assistant"),
  adminInvitations: () => import("@/pages/admin/invitations"),
  adminEvents: () => import("@/pages/admin/events"),
  adminEventForm: () => import("@/pages/admin/event-form"),
  adminEventRegistrations: () => import("@/pages/admin/event-registrations"),
  adminVendors: () => import("@/pages/admin/vendors"),
  adminHotels: () => import("@/pages/admin/hotels"),
  adminVenues: () => import("@/pages/admin/venues"),
  adminPhotography: () => import("@/pages/admin/photography"),
  adminMehandi: () => import("@/pages/admin/mehandi"),
  adminMakeup: () => import("@/pages/admin/makeup"),
  adminCategories: () => import("@/pages/admin/categories"),
  adminItems: () => import("@/pages/admin/items"),
  adminBookings: () => import("@/pages/admin/bookings"),
  adminPayments: () => import("@/pages/admin/payments"),
  adminBlogs: () => import("@/pages/admin/blogs"),
  adminBlogCreate: () => import("@/pages/admin/blog-create"),
  adminUsers: () => import("@/pages/admin/users"),
  adminVehicles: () => import("@/pages/admin/vehicles"),
  adminVehicleBookings: () => import("@/pages/admin/vehicle-bookings"),

  // Vendor pages
  vendorLayout: () => import("@/pages/vendor/layout"),
  vendorDashboard: () => import("@/pages/vendor/dashboard"),
  vendorOnboarding: () => import("@/pages/vendor/onboarding"),
  vendorItems: () => import("@/pages/vendor/items"),
  vendorRooms: () => import("@/pages/vendor/rooms"),
  vendorBookings: () => import("@/pages/vendor/bookings"),
  vendorVehicles: () => import("@/pages/vendor/vehicles"),
  vendorVehicleBookings: () => import("@/pages/vendor/vehicle-bookings"),
  vendorHomeSetup: () => import("@/pages/vendor/home-setup"),
  vendorHomeSetupCategory: () => import("@/pages/vendor/home-setup-category"),
};

/**
 * Prefetch a lazy route chunk on hover/focus (at most once per route key).
 */
export function prefetchRoute(href) {
  if (!href || typeof href !== "string") return;
  const path = href.split("?")[0].split("#")[0];

  let key = null;
  if (path.startsWith("/categories/")) key = "category";
  else if (path === "/venues") key = "venueListing";
  else if (path === "/vehicles") key = "vehicles";
  else if (path === "/invites") key = "invites";
  else if (path === "/events") key = "events";
  else if (path === "/blogs") key = "blogs";
  else if (path === "/account") key = "account";
  else if (path === "/cart") key = "cart";
  else if (path === "/booking-success") key = "bookingSuccess";
  else if (path === "/login") key = "login";
  else if (path === "/register") key = "register";
  else if (path === "/reset-password" || path.startsWith("/reset-password/")) key = "resetPassword";
  else if (path === "/vendor/dashboard") key = "vendorDashboard";
  else if (path === "/admin/dashboard") key = "adminDashboard";

  if (!key || prefetched.has(key)) return;
  prefetched.add(key);

  try {
    if (key === "vendorDashboard") {
      routeLoaders.vendorLayout().catch(() => {});
    } else if (key === "adminDashboard") {
      routeLoaders.adminLayout().catch(() => {});
    }
    routeLoaders[key]?.().catch(() => {});
  } catch {
    // Ignore prefetch errors
  }
}
