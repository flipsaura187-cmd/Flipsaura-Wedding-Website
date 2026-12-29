import { createSlice, createAsyncThunk, createSelector } from "@reduxjs/toolkit";
import api from "@/api/axios";

function applyCartPayload(state, cart) {
  if (!cart) return;
  state.items = Array.isArray(cart.items) ? cart.items : [];
  state.itemCount = Number(cart.itemCount ?? state.items.length);
  state.totalQuantity = Number(
    cart.totalQuantity ?? state.items.reduce((s, i) => s + Number(i.quantity || 1), 0)
  );
  state.subtotal = Number(cart.subtotal || 0);
  state.fullSubtotal = Number(cart.fullSubtotal ?? cart.subtotal ?? 0);
  state.discountAmount = Number(cart.discountAmount || 0);
  state.platformFee = Number(cart.platformFee || 0);
  state.gstAmount = Number(cart.gstAmount || 0);
  state.totalAmount = Number(cart.totalAmount || 0);
  state.remainingTotalAmount = Number(cart.remainingTotalAmount || 0);
  state.couponCode = cart.couponCode || "";
  state.couponMessage = cart.couponMessage || "";
  state.currency = cart.currency || "INR";
  state.hydrated = true;
}

export const fetchCart = createAsyncThunk("cart/fetchCart", async (_, { rejectWithValue }) => {
  try {
    const { data } = await api.get("/api/cart");
    if (!data?.ok) return rejectWithValue(data?.error || "Failed to load cart");
    return data.data.cart;
  } catch (err) {
    return rejectWithValue(err?.response?.data?.error || err.message || "Failed to load cart");
  }
});

export const addToCart = createAsyncThunk(
  "cart/addToCart",
  async (payload, { rejectWithValue }) => {
    try {
      const { data } = await api.post("/api/cart/items", payload);
      if (!data?.ok) {
        return rejectWithValue({
          error: data?.error || "Could not add to cart",
          duplicate: Boolean(data?.duplicate),
        });
      }
      return data.data.cart;
    } catch (err) {
      return rejectWithValue({
        error: err?.response?.data?.error || err.message || "Could not add to cart",
        duplicate: Boolean(err?.response?.data?.duplicate),
      });
    }
  }
);

export const updateCartItem = createAsyncThunk(
  "cart/updateCartItem",
  async ({ cartItemId, updates }, { rejectWithValue }) => {
    try {
      const { data } = await api.patch(`/api/cart/items/${cartItemId}`, updates);
      if (!data?.ok) return rejectWithValue(data?.error || "Failed to update cart item");
      return data.data.cart;
    } catch (err) {
      return rejectWithValue(err?.response?.data?.error || err.message || "Failed to update cart item");
    }
  }
);

export const removeCartItem = createAsyncThunk(
  "cart/removeCartItem",
  async (cartItemId, { rejectWithValue }) => {
    try {
      const { data } = await api.delete(`/api/cart/items/${cartItemId}`);
      if (!data?.ok) return rejectWithValue(data?.error || "Failed to remove item");
      return data.data.cart;
    } catch (err) {
      return rejectWithValue(err?.response?.data?.error || err.message || "Failed to remove item");
    }
  }
);

export const clearCart = createAsyncThunk("cart/clearCart", async (_, { rejectWithValue }) => {
  try {
    const { data } = await api.delete("/api/cart");
    if (!data?.ok) return rejectWithValue(data?.error || "Failed to clear cart");
    return data.data.cart;
  } catch (err) {
    return rejectWithValue(err?.response?.data?.error || err.message || "Failed to clear cart");
  }
});

export const applyCartCoupon = createAsyncThunk(
  "cart/applyCoupon",
  async (couponCode, { rejectWithValue }) => {
    try {
      const { data } = await api.post("/api/cart/coupon", { couponCode });
      if (!data?.ok) return rejectWithValue(data?.error || "Invalid coupon code");
      return { cart: data.data.cart, message: data.message };
    } catch (err) {
      return rejectWithValue(err?.response?.data?.error || err.message || "Invalid coupon code");
    }
  }
);

const initialState = {
  items: [],
  itemCount: 0,
  totalQuantity: 0,
  subtotal: 0,
  fullSubtotal: 0,
  discountAmount: 0,
  platformFee: 0,
  gstAmount: 0,
  totalAmount: 0,
  remainingTotalAmount: 0,
  couponCode: "",
  couponMessage: "",
  currency: "INR",
  loading: false,
  mutating: false,
  error: null,
  hydrated: false,
};

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    resetCartState: () => initialState,
    clearCartError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCart.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCart.fulfilled, (state, action) => {
        state.loading = false;
        applyCartPayload(state, action.payload);
      })
      .addCase(fetchCart.rejected, (state, action) => {
        state.loading = false;
        state.error = typeof action.payload === "string" ? action.payload : action.payload?.error || null;
      })

      .addCase(addToCart.pending, (state) => {
        state.mutating = true;
        state.error = null;
      })
      .addCase(addToCart.fulfilled, (state, action) => {
        state.mutating = false;
        applyCartPayload(state, action.payload);
      })
      .addCase(addToCart.rejected, (state, action) => {
        state.mutating = false;
        state.error = action.payload?.error || "Could not add item to cart";
      })

      .addCase(updateCartItem.pending, (state) => {
        state.mutating = true;
        state.error = null;
      })
      .addCase(updateCartItem.fulfilled, (state, action) => {
        state.mutating = false;
        applyCartPayload(state, action.payload);
      })
      .addCase(updateCartItem.rejected, (state, action) => {
        state.mutating = false;
        state.error = typeof action.payload === "string" ? action.payload : "Update failed";
      })

      .addCase(removeCartItem.pending, (state) => {
        state.mutating = true;
      })
      .addCase(removeCartItem.fulfilled, (state, action) => {
        state.mutating = false;
        applyCartPayload(state, action.payload);
      })
      .addCase(removeCartItem.rejected, (state) => {
        state.mutating = false;
      })

      .addCase(clearCart.fulfilled, (state, action) => {
        state.mutating = false;
        applyCartPayload(state, action.payload);
      })

      .addCase(applyCartCoupon.pending, (state) => {
        state.mutating = true;
        state.error = null;
      })
      .addCase(applyCartCoupon.fulfilled, (state, action) => {
        state.mutating = false;
        applyCartPayload(state, action.payload.cart);
      })
      .addCase(applyCartCoupon.rejected, (state, action) => {
        state.mutating = false;
        state.error = typeof action.payload === "string" ? action.payload : "Invalid coupon";
      });
  },
});

export const { resetCartState, clearCartError } = cartSlice.actions;

export const selectCart = (state) => state.cart;
export const selectCartItems = (state) => state.cart.items;
export const selectCartCount = (state) => state.cart.itemCount;
export const selectCartLoading = (state) => state.cart.loading;
export const selectCartMutating = (state) => state.cart.mutating;

export const selectIsInCart = (itemId, roomId = null, packageKey = "") =>
  createSelector([selectCartItems], (items) =>
    items.some((entry) => {
      if (String(entry.itemId) !== String(itemId)) return false;
      if (roomId && String(entry.roomId || "") !== String(roomId)) return false;
      if (packageKey && String(entry.packageKey || "") !== String(packageKey)) return false;
      return true;
    })
  );

export default cartSlice.reducer;
