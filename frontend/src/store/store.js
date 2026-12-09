import { configureStore } from "@reduxjs/toolkit";
import listingsReducer from "./listingsSlice";
import vendorReducer from "./vendorSlice";
import cartReducer from "./cartSlice";
import customerReducer from "./customerSlice";

export const store = configureStore({
  reducer: {
    listings: listingsReducer,
    vendor: vendorReducer,
    cart: cartReducer,
    customer: customerReducer,
  },
  // Suppress serializable check warning for large cached objects
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [
          "listings/fetchCategoryItems/fulfilled",
          "listings/fetchItemDetail/fulfilled",
          "listings/prefillItemDetails",
          "vendor/fetchVendorData/fulfilled",
          "vendor/patchVendorProfileCache",
          "cart/fetchCart/fulfilled",
          "cart/addToCart/fulfilled",
          "cart/updateCartItem/fulfilled",
          "customer/fetchDashboard/fulfilled",
          "customer/fetchWishlist/fulfilled",
          "customer/fetchPayments/fulfilled",
        ],
        ignoredPaths: [
          "listings.categoriesCache",
          "listings.itemDetailsCache",
          "vendor",
          "cart",
          "customer",
        ],
      },
    }),
});

export default store;
