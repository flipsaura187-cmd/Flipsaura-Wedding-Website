import { configureStore } from "@reduxjs/toolkit";
import listingsReducer from "./listingsSlice";
import vendorReducer from "./vendorSlice";

export const store = configureStore({
  reducer: {
    listings: listingsReducer,
    vendor: vendorReducer,
  },
  // Suppress serializable check warning for large cached objects
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        // Ignore these action types (large data payloads)
        ignoredActions: [
          "listings/fetchCategoryItems/fulfilled",
          "listings/fetchItemDetail/fulfilled",
          "listings/prefillItemDetails",
          "vendor/fetchVendorData/fulfilled",
          "vendor/patchVendorProfileCache",
        ],
        // Ignore these paths in state (large objects)
        ignoredPaths: [
          "listings.categoriesCache",
          "listings.itemDetailsCache",
          "vendor",
        ],
      },
    }),
});

export default store;

