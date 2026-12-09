import { createSlice, createAsyncThunk, createSelector } from "@reduxjs/toolkit";
import api from "@/api/axios";

export const fetchWishlist = createAsyncThunk("customer/fetchWishlist", async (_, { rejectWithValue }) => {
  try {
    const { data } = await api.get("/api/customer/wishlist");
    if (!data?.ok) return rejectWithValue(data?.error || "Failed to load saved services");
    return data.data.items || [];
  } catch (err) {
    return rejectWithValue(err?.response?.data?.error || err.message);
  }
});

export const toggleWishlistItem = createAsyncThunk(
  "customer/toggleWishlist",
  async ({ itemId, packageKey = "", packageName = "" }, { dispatch, rejectWithValue }) => {
    try {
      const { data } = await api.post("/api/customer/wishlist/toggle", {
        itemId,
        packageKey,
        packageName,
      });
      if (!data?.ok) return rejectWithValue(data?.error || "Failed to update saved services");
      dispatch(fetchWishlist());
      return data.data;
    } catch (err) {
      return rejectWithValue(err?.response?.data?.error || err.message);
    }
  }
);

export const removeWishlistItem = createAsyncThunk(
  "customer/removeWishlistItem",
  async (itemId, { dispatch, rejectWithValue }) => {
    try {
      const { data } = await api.delete(`/api/customer/wishlist/${itemId}`);
      if (!data?.ok) return rejectWithValue(data?.error || "Failed to remove item");
      dispatch(fetchWishlist());
      return itemId;
    } catch (err) {
      return rejectWithValue(err?.response?.data?.error || err.message);
    }
  }
);

export const fetchCustomerProfile = createAsyncThunk(
  "customer/fetchProfile",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get("/api/customer/profile");
      if (!data?.ok) return rejectWithValue(data?.error || "Failed to load profile");
      return data.data.profile;
    } catch (err) {
      return rejectWithValue(err?.response?.data?.error || err.message);
    }
  }
);

export const updateCustomerProfile = createAsyncThunk(
  "customer/updateProfile",
  async (payload, { rejectWithValue }) => {
    try {
      const { data } = await api.put("/api/customer/profile", payload);
      if (!data?.ok) return rejectWithValue(data?.error || "Failed to update profile");
      return data.data.profile;
    } catch (err) {
      return rejectWithValue(err?.response?.data?.error || err.message);
    }
  }
);

export const fetchCustomerDashboard = createAsyncThunk(
  "customer/fetchDashboard",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get("/api/customer/dashboard");
      if (!data?.ok) return rejectWithValue(data?.error || "Failed to load dashboard");
      return data.data;
    } catch (err) {
      return rejectWithValue(err?.response?.data?.error || err.message);
    }
  }
);

export const fetchPaymentHistory = createAsyncThunk(
  "customer/fetchPayments",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.get("/api/customer/payments");
      if (!data?.ok) return rejectWithValue(data?.error || "Failed to load payments");
      return data.data.payments || [];
    } catch (err) {
      return rejectWithValue(err?.response?.data?.error || err.message);
    }
  }
);

const initialState = {
  wishlist: [],
  wishlistLoading: false,
  profile: null,
  profileLoading: false,
  dashboard: null,
  dashboardLoading: false,
  payments: [],
  paymentsLoading: false,
  error: null,
};

const customerSlice = createSlice({
  name: "customer",
  initialState,
  reducers: {
    resetCustomerState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWishlist.pending, (state) => {
        state.wishlistLoading = true;
      })
      .addCase(fetchWishlist.fulfilled, (state, action) => {
        state.wishlistLoading = false;
        state.wishlist = action.payload || [];
      })
      .addCase(fetchWishlist.rejected, (state) => {
        state.wishlistLoading = false;
      })

      .addCase(fetchCustomerProfile.pending, (state) => {
        state.profileLoading = true;
      })
      .addCase(fetchCustomerProfile.fulfilled, (state, action) => {
        state.profileLoading = false;
        state.profile = action.payload;
      })
      .addCase(fetchCustomerProfile.rejected, (state) => {
        state.profileLoading = false;
      })

      .addCase(updateCustomerProfile.fulfilled, (state, action) => {
        state.profile = action.payload;
      })

      .addCase(fetchCustomerDashboard.pending, (state) => {
        state.dashboardLoading = true;
      })
      .addCase(fetchCustomerDashboard.fulfilled, (state, action) => {
        state.dashboardLoading = false;
        state.dashboard = action.payload;
      })
      .addCase(fetchCustomerDashboard.rejected, (state) => {
        state.dashboardLoading = false;
      })

      .addCase(fetchPaymentHistory.pending, (state) => {
        state.paymentsLoading = true;
      })
      .addCase(fetchPaymentHistory.fulfilled, (state, action) => {
        state.paymentsLoading = false;
        state.payments = action.payload || [];
      })
      .addCase(fetchPaymentHistory.rejected, (state) => {
        state.paymentsLoading = false;
      });
  },
});

export const { resetCustomerState } = customerSlice.actions;

export const selectWishlist = (state) => state.customer.wishlist;
export const selectWishlistCount = (state) => state.customer.wishlist.length;
export const selectCustomerProfile = (state) => state.customer.profile;
export const selectCustomerDashboard = (state) => state.customer.dashboard;
export const selectCustomerPayments = (state) => state.customer.payments;

export const selectIsWishlisted = (itemId) =>
  createSelector([selectWishlist], (items) =>
    items.some((entry) => String(entry.itemId || entry.item?._id) === String(itemId))
  );

export default customerSlice.reducer;
