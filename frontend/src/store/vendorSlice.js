import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from "@/api/axios";

export const VENDOR_CACHE_TTL_MS = 3 * 60 * 1000;

const inFlightRequests = new Map();

function isFresh(entry, ttl = VENDOR_CACHE_TTL_MS) {
  return Boolean(entry && entry.timestamp > 0 && Date.now() - entry.timestamp < ttl);
}

const KEY_FETCHERS = {
  items: async () => {
    const res = await api.get("/api/items?limit=48&isVendor=true");
    return res.data?.ok ? res.data.data?.items || [] : [];
  },
  homeSetupServices: async () => {
    const res = await api.get("/api/vendor/home-setup-v2/my-services");
    return res.data?.ok ? res.data.data?.services || [] : [];
  },
  homeSetupProfile: async () => {
    const res = await api.get("/api/vendor/home-setup-v2/profile");
    return res.data?.ok ? res.data.data?.profile || null : null;
  },
  homeSetupStats: async () => {
    const res = await api.get("/api/vendor/home-setup-v2/stats");
    return res.data?.ok ? res.data.data?.stats || null : null;
  },
  vehicles: async () => {
    const res = await api.get("/api/vehicles/my-vehicles");
    return res.data?.ok ? res.data.data?.vehicles || [] : [];
  },
  vehicleBookings: async () => {
    const res = await api.get("/api/vehicles/my-bookings");
    return res.data?.ok
      ? { bookings: res.data.data?.bookings || [], stats: res.data.data?.stats || null }
      : { bookings: [], stats: null };
  },
  rooms: async () => {
    const res = await api
      .get("/api/rooms")
      .catch((err) =>
        err.response?.status === 404 ? api.get("/api/vendor/rooms") : Promise.reject(err)
      );
    return res.data?.ok ? res.data.data?.rooms || [] : [];
  },
  bookings: async () => {
    const res = await api.get("/api/bookings");
    return res.data?.ok ? res.data.data?.bookings || [] : [];
  },
  categories: async () => {
    const res = await api.get("/api/categories");
    return res.data?.ok ? res.data.data?.categories || [] : [];
  },
  status: async () => {
    const res = await api.get("/api/vendor/status");
    return res.data?.ok ? res.data.data || null : null;
  },
  profile: async () => {
    const res = await api.get("/api/vendor/profile");
    return res.data?.ok ? res.data.data || null : null;
  },
  stats: async () => {
    const res = await api.get("/api/vendor/stats");
    return res.data?.ok ? res.data.data?.stats || null : null;
  },
};

function fetchSingleKeyDeduped(key, force = false) {
  const inflightKey = force ? `${key}:force` : key;
  if (!force && inFlightRequests.has(key)) {
    return inFlightRequests.get(key);
  }
  const loader = KEY_FETCHERS[key];
  if (!loader) return Promise.resolve(undefined);

  const p = loader()
    .catch(() => undefined)
    .finally(() => {
      inFlightRequests.delete(key);
      inFlightRequests.delete(inflightKey);
    });

  if (!force) {
    inFlightRequests.set(key, p);
  }
  return p;
}

/**
 * Fetch only missing or expired vendor state slices in parallel.
 * Shares in-flight requests and preserves 0ms instant navigation across vendor tabs.
 */
export const fetchVendorData = createAsyncThunk(
  "vendor/fetchVendorData",
  async ({ keys = [], force = false, userId = null } = {}, { getState }) => {
    const state = getState().vendor;
    const sameUser = !userId || !state.userId || String(state.userId) === String(userId);
    const activeState = sameUser ? state : null;

    const keysToFetch = keys.filter((k) => {
      if (!KEY_FETCHERS[k]) return false;
      if (force || !activeState) return true;
      return !isFresh(activeState[k]);
    });

    if (keysToFetch.length === 0) {
      return { userId, updates: {}, fromCache: true };
    }

    const entries = await Promise.all(
      keysToFetch.map(async (k) => [k, await fetchSingleKeyDeduped(k, force)])
    );

    const now = Date.now();
    const updates = {};
    for (const [k, val] of entries) {
      if (val !== undefined) {
        updates[k] = { data: val, timestamp: now };
      }
    }

    return { userId, updates, resetOtherKeys: !sameUser, fromCache: false };
  }
);

const EMPTY_DATA = () => ({
  userId: null,
  items: { data: [], timestamp: 0 },
  homeSetupServices: { data: [], timestamp: 0 },
  homeSetupProfile: { data: null, timestamp: 0 },
  homeSetupStats: { data: null, timestamp: 0 },
  vehicles: { data: [], timestamp: 0 },
  vehicleBookings: { data: { bookings: [], stats: null }, timestamp: 0 },
  rooms: { data: [], timestamp: 0 },
  bookings: { data: [], timestamp: 0 },
  categories: { data: [], timestamp: 0 },
  status: { data: null, timestamp: 0 },
  profile: { data: null, timestamp: 0 },
  stats: { data: null, timestamp: 0 },
});

const vendorSlice = createSlice({
  name: "vendor",
  initialState: EMPTY_DATA(),
  reducers: {
    clearVendorCache() {
      inFlightRequests.clear();
      return EMPTY_DATA();
    },
    invalidateVendorServices(state) {
      for (const k of [
        "items",
        "homeSetupServices",
        "homeSetupProfile",
        "homeSetupStats",
        "vehicles",
        "rooms",
        "stats",
        "status",
      ]) {
        if (state[k]) state[k].timestamp = 0;
      }
    },
    invalidateVendorBookings(state) {
      for (const k of ["bookings", "vehicleBookings"]) {
        if (state[k]) state[k].timestamp = 0;
      }
    },
    invalidateVendorProfile(state) {
      for (const k of ["profile", "stats", "status", "items", "homeSetupProfile", "rooms"]) {
        if (state[k]) state[k].timestamp = 0;
      }
    },
    patchVendorProfileCache(state, action) {
      const payload = action.payload || {};
      const existing = state.profile?.data || {};
      state.profile = {
        data: {
          ...existing,
          ...(payload.profile !== undefined ? { profile: payload.profile } : {}),
          ...(payload.completion !== undefined ? { completion: payload.completion } : {}),
          ...(payload.user !== undefined ? { user: payload.user } : {}),
        },
        timestamp: Date.now(),
      };
      if (state.stats) state.stats.timestamp = 0;
      if (state.status) state.status.timestamp = 0;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(fetchVendorData.fulfilled, (state, action) => {
      const { userId, updates, resetOtherKeys } = action.payload || {};
      if (resetOtherKeys) {
        Object.assign(state, EMPTY_DATA());
      }
      if (userId) {
        state.userId = String(userId);
      }
      if (updates) {
        for (const [k, entry] of Object.entries(updates)) {
          state[k] = entry;
        }
      }
    });
  },
});

export const {
  clearVendorCache,
  invalidateVendorServices,
  invalidateVendorBookings,
  invalidateVendorProfile,
  patchVendorProfileCache,
} = vendorSlice.actions;

export const selectVendorSlice = (state) => state.vendor;
export const hasFreshVendorKeys = (vendorState, keys = []) =>
  Boolean(vendorState && keys.every((k) => isFresh(vendorState[k])));

export default vendorSlice.reducer;
