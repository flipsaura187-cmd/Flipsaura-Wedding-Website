"use client";
import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import Link from "@/compat/Link";
import api from "@/api/axios";
import RoomFormModal from "@/components/vendor/RoomFormModal";
import { cldUrl } from "@/lib/cloudinary";
import { useDispatch, useSelector } from "react-redux";
import { useAuth } from "@/context/AuthContext";
import {
  fetchVendorData,
  hasFreshVendorKeys,
  invalidateVendorServices,
  selectVendorSlice,
} from "@/store/vendorSlice";
import { useTranslation } from "react-i18next";

const ROOMS_KEYS = ["rooms", "items", "status"];

export default function VendorRooms() {
  const { t } = useTranslation("dashboard");
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useAuth();
  const userId = user?.id || user?._id || null;
  const vendorState = useSelector(selectVendorSlice);

  const rooms = vendorState.rooms?.data || [];
  const items = vendorState.items?.data || [];
  const vendorStatus = vendorState.status?.data || null;

  const [loading, setLoading] = useState(
    () => !hasFreshVendorKeys(vendorState, ROOMS_KEYS)
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [filterHotel, setFilterHotel] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [actionMsg, setActionMsg] = useState("");

  const loadData = async (force = true) => {
    try {
      if (force) dispatch(invalidateVendorServices());
      await dispatch(fetchVendorData({ keys: ROOMS_KEYS, force, userId }));
    } catch (err) {
      console.error("Failed to load rooms data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hasFreshVendorKeys(vendorState, ROOMS_KEYS)) {
      setLoading(false);
      return;
    }
    loadData(false);
  }, [userId]);

  const isApproved = Boolean(vendorStatus?.isApproved);

  // Filter items that are hotel listings or all vendor items
  const hotelItems = useMemo(() => {
    return items.filter((it) => {
      const catSlug = (it.category?.slug || "").toLowerCase();
      const catName = (it.category?.name || "").toLowerCase();
      const title = (it.title || "").toLowerCase();
      return (
        catSlug === "hotels" ||
        catName.includes("hotel") ||
        catName.includes("resort") ||
        title.includes("hotel") ||
        title.includes("resort") ||
        title.includes("inn") ||
        title.includes("palace") ||
        items.length === 1 // if vendor has only 1 listing, let them associate rooms to it
      );
    });
  }, [items]);

  // If no specific hotel items matched but vendor has items, fallback to all vendor items
  const availableHotels = hotelItems.length > 0 ? hotelItems : items;

  const hasHotelService = Boolean(
    vendorStatus?.hasHotelService ||
    hotelItems.length > 0 ||
    rooms.length > 0
  );

  // Filtered rooms list
  const filteredRooms = useMemo(() => {
    return rooms.filter((rm) => {
      if (filterHotel !== "all" && String(rm.hotel?._id || rm.hotel) !== filterHotel) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const nameMatch = (rm.name || "").toLowerCase().includes(q);
        const typeMatch = (rm.roomType || "").toLowerCase().includes(q);
        const hotelMatch = (rm.hotel?.title || "").toLowerCase().includes(q);
        if (!nameMatch && !typeMatch && !hotelMatch) return false;
      }
      return true;
    });
  }, [rooms, filterHotel, searchQuery]);

  const handleCreate = () => {
    if (!isApproved) {
      alert(t("vendor.bookings.lockedAlert"));
      return;
    }
    setEditingRoom(null);
    setModalOpen(true);
  };

  const handleEdit = (room) => {
    if (!isApproved) {
      alert(t("vendor.bookings.lockedAlert"));
      return;
    }
    setEditingRoom(room);
    setModalOpen(true);
  };

  const handleDelete = async (roomId, roomName) => {
    if (!isApproved) {
      alert(t("vendor.bookings.lockedAlert"));
      return;
    }
    if (!confirm(t("vendor.rooms.deleteConfirm", { name: roomName }))) {
      return;
    }

    try {
      let res;
      try {
        res = await api.delete(`/api/rooms/${roomId}`);
      } catch (delErr) {
        if (delErr.response?.status === 404) {
          res = await api.delete(`/api/vendor/rooms/${roomId}`);
        } else {
          throw delErr;
        }
      }
      if (!res.data?.ok) throw new Error(res.data?.error || t("vendor.rooms.deleteFailed"));
      setActionMsg(t("vendor.rooms.deletedMsg", { name: roomName }));
      setTimeout(() => setActionMsg(""), 3500);
      loadData();
    } catch (err) {
      alert(err.response?.data?.error || err.message || t("vendor.rooms.deleteFailed"));
    }
  };

  const handleSaved = (savedRoom) => {
    setActionMsg(t("vendor.rooms.savedMsg", { name: savedRoom.name }));
    setTimeout(() => setActionMsg(""), 3500);
    loadData();
  };

  if (loading) {
    return (
      <div className="py-24 text-center">
        <div className="inline-block w-8 h-8 border-4 border-brand-200 border-t-brand-600 rounded-full animate-spin mb-4" />
        <p className="text-muted text-base font-medium">{t("vendor.rooms.loading")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-line">
        <div>
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/vendor/items"))}
            className="text-xs font-medium text-brand-700 hover:text-brand-900 mb-1.5 inline-flex items-center gap-1 cursor-pointer"
          >
            {t("common.back")}
          </button>
          <div className="flex items-center gap-2">
            <span className="text-2xl">🛏️</span>
            <h1 className="font-serif text-2xl md:text-3xl font-bold text-wine tracking-tight">
              {t("vendor.rooms.title")}
            </h1>
          </div>
          <p className="mt-1 text-xs md:text-sm text-muted">
            {t("vendor.rooms.subtitle")}
          </p>
        </div>

        <div>
          {isApproved ? (
            <button
              onClick={handleCreate}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 text-white font-bold text-sm transition shadow-md shadow-brand-500/20 cursor-pointer"
            >
              <span>+</span> {t("vendor.rooms.addRoomBtn")}
            </button>
          ) : (
            <button
              disabled
              title={t("vendor.layout.lockedUntilApproval")}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-100 text-gray-400 font-medium text-sm cursor-not-allowed border border-gray-200"
            >
              <span>🔒</span> {t("vendor.rooms.addRoomLocked")}
            </button>
          )}
        </div>
      </div>

      {/* Action Notice Toast */}
      {actionMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium flex items-center justify-between gap-2 shadow-2xs">
          <span>✅ {actionMsg}</span>
          <button onClick={() => setActionMsg("")} className="text-emerald-700 font-bold text-xs">
            ✕
          </button>
        </div>
      )}

      {/* Locked Notice Banner */}
      {!isApproved && (
        <div className="p-5 rounded-2xl bg-amber-50/80 border border-amber-200 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="text-2xl shrink-0">⏳</span>
            <div>
              <h4 className="font-bold text-ink text-sm">{t("vendor.rooms.pendingVerificationTitle")}</h4>
              <p className="text-xs text-muted mt-0.5">
                {t("vendor.rooms.pendingVerificationDesc")}
              </p>
            </div>
          </div>
          <Link
            href="/vendor/onboarding"
            className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs shrink-0 transition"
          >
            {t("vendor.rooms.checkStatusBtn")}
          </Link>
        </div>
      )}

      {/* Filter / Search Bar */}
      {rooms.length > 0 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 bg-white rounded-2xl border border-line shadow-2xs">
          <div className="flex-1 flex items-center gap-2">
            <span className="text-gray-400 text-sm">🔍</span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("vendor.rooms.searchPlaceholder")}
              className="w-full text-xs md:text-sm bg-transparent border-none outline-hidden text-ink placeholder:text-muted"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="text-xs text-gray-400 hover:text-gray-600 px-1"
              >
                {t("common.clear")}
              </button>
            )}
          </div>

          {availableHotels.length > 1 && (
            <div className="flex items-center gap-2 sm:border-l sm:border-line sm:pl-4">
              <span className="text-xs font-semibold text-muted shrink-0">{t("vendor.rooms.hotelFilterLabel")}</span>
              <select
                value={filterHotel}
                onChange={(e) => setFilterHotel(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-line bg-white text-ink text-xs font-medium focus:ring-1 focus:ring-brand-500 outline-hidden"
              >
                <option value="all">{t("vendor.rooms.allHotels", { count: availableHotels.length })}</option>
                {availableHotels.map((h) => (
                  <option key={h._id} value={h._id}>
                    {h.title}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* If vendor does not offer hotel service */}
      {!hasHotelService ? (
        <div className="p-8 md:p-12 bg-white rounded-3xl border border-line text-center space-y-4 shadow-2xs">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center text-3xl mx-auto shadow-xs">
            🏨
          </div>
          <div className="max-w-md mx-auto">
            <h3 className="font-serif text-xl font-bold text-wine">
              {t("vendor.rooms.hotelRequiredTitle")}
            </h3>
            <p className="text-xs md:text-sm text-muted mt-2 leading-relaxed">
              {t("vendor.rooms.hotelRequiredDesc")}
            </p>
          </div>
          <div className="pt-2">
            <Link
              href="/vendor/items"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs transition shadow-sm cursor-pointer"
            >
              {t("vendor.rooms.goToServicesBtn")}
            </Link>
          </div>
        </div>
      ) : rooms.length === 0 ? (
        <div className="p-10 md:p-14 bg-white rounded-3xl border border-line text-center space-y-5 shadow-2xs">
          <div className="w-16 h-16 rounded-3xl bg-brand-50 border border-brand-200 text-brand-700 flex items-center justify-center text-3xl mx-auto shadow-xs">
            🛏️
          </div>
          <div className="max-w-md mx-auto">
            <h3 className="font-serif text-xl md:text-2xl font-bold text-wine">
              {t("vendor.rooms.emptyTitle")}
            </h3>
            <p className="text-xs md:text-sm text-muted mt-2 leading-relaxed">
              {t("vendor.rooms.emptyDesc")}
            </p>
          </div>
          <div>
            {isApproved ? (
              <button
                onClick={handleCreate}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 text-white font-bold text-sm transition shadow-md shadow-brand-500/20 cursor-pointer"
              >
                <span>+</span> {t("vendor.rooms.addFirstRoomBtn")}
              </button>
            ) : (
              <p className="text-xs text-amber-700 font-medium">
                {t("vendor.rooms.lockedEmptyHint")}
              </p>
            )}
          </div>
        </div>
      ) : filteredRooms.length === 0 ? (
        <div className="p-8 bg-white rounded-2xl border border-line text-center text-muted text-sm">
          {t("vendor.rooms.noSearchMatches")}
        </div>
      ) : (
        /* Rooms Grid / Cards */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredRooms.map((room) => {
            const coverImage = room.images?.[0] || room.hotel?.images?.[0] || "/images/categories/hotels.webp";
            const hotelTitle = room.hotel?.title || t("vendor.rooms.associatedHotel");
            const hotelId = room.hotel?._id || room.hotel;

            return (
              <div
                key={room._id}
                className="bg-white rounded-2xl border border-line shadow-2xs hover:shadow-md transition-all flex flex-col overflow-hidden group"
              >
                {/* Room Photo Preview */}
                <div className="relative aspect-[16/10] bg-gray-100 overflow-hidden">
                  <img
                    src={cldUrl(coverImage, "f_auto,q_auto,w_600")}
                    alt={room.name}
                    loading="lazy"
                    decoding="async"
                    width={600}
                    height={375}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap">
                    <span className="bg-brand-900/80 backdrop-blur-xs text-white text-[11px] font-bold px-2.5 py-1 rounded-lg shadow-xs">
                      {room.roomType || t("vendor.rooms.defaultRoomType")}
                    </span>
                    {!room.active && (
                      <span className="bg-rose-900/90 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-xs">
                        {t("common.inactive")}
                      </span>
                    )}
                  </div>
                  {room.images?.length > 1 && (
                    <span className="absolute bottom-2.5 right-2.5 bg-black/70 text-white text-[10px] font-semibold px-2 py-0.5 rounded-md backdrop-blur-xs flex items-center gap-1">
                      <span>📸</span> {t("vendor.rooms.photosCount", { count: room.images.length })}
                    </span>
                  )}
                </div>

                {/* Card Content */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    {/* Hotel Title & City */}
                    <div className="text-[11px] font-semibold text-muted uppercase tracking-wider mb-1 truncate">
                      🏢 {hotelTitle} {room.hotel?.city ? `• ${room.hotel.city}` : ""}
                    </div>

                    {/* Room Display Name */}
                    <h3 className="font-serif text-lg font-bold text-wine group-hover:text-brand-600 transition-colors line-clamp-1">
                      {room.name}
                    </h3>

                    {/* Tariff */}
                    <div className="flex items-baseline gap-1.5 mt-2">
                      <span className="text-2xl font-bold text-brand-700">
                        ₹{room.pricePerNight?.toLocaleString("en-IN")}
                      </span>
                      <span className="text-xs text-muted font-medium">{t("vendor.rooms.perNight")}</span>
                    </div>

                    {/* Key Attributes Pills */}
                    <div className="flex flex-wrap items-center gap-2 mt-3 text-xs">
                      <span className="inline-flex items-center gap-1 bg-brand-50 px-2.5 py-1 rounded-lg text-brand-900 font-semibold border border-brand-100">
                        👥 {t("vendor.dashboard.upToGuests", { count: room.maxGuests })}
                      </span>
                      <span className="inline-flex items-center gap-1 bg-surface px-2.5 py-1 rounded-lg text-ink font-medium border border-line">
                        🛏️ {room.bedType || t("vendor.rooms.bedCount", { count: room.numberOfBeds })}
                      </span>
                      <span className="inline-flex items-center gap-1 bg-emerald-50 px-2.5 py-1 rounded-lg text-emerald-800 font-medium border border-emerald-200">
                        📦 {t("vendor.rooms.availableCount", { count: room.availableRooms })}
                      </span>
                    </div>

                    {/* Amenities Badges */}
                    {room.facilities?.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {room.facilities.slice(0, 4).map((f, i) => (
                          <span
                            key={i}
                            className="text-[11px] px-2 py-0.5 rounded-md bg-gray-50 text-gray-700 border border-gray-200 truncate max-w-[140px]"
                          >
                            ✓ {f}
                          </span>
                        ))}
                        {room.facilities.length > 4 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 font-bold self-center">
                            {t("vendor.rooms.moreCount", { count: room.facilities.length - 4 })}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Actions Footer */}
                  <div className="pt-3 border-t border-line flex items-center justify-between gap-2">
                    {hotelId && (
                      <Link
                        href={`/product/${hotelId}`}
                        target="_blank"
                        className="text-xs text-brand-600 hover:text-brand-700 font-medium inline-flex items-center gap-1"
                        title={t("vendor.rooms.viewHotelPageTitle")}
                      >
                        {t("vendor.rooms.previewBtn")}
                      </Link>
                    )}

                    <div className="flex items-center gap-1.5 ml-auto">
                      <button
                        type="button"
                        onClick={() => handleEdit(room)}
                        className="px-3 py-1.5 rounded-lg border border-line hover:border-brand-500 hover:text-brand-600 text-ink text-xs font-semibold transition"
                      >
                        ✏️ {t("common.edit")}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(room._id, room.name)}
                        className="px-2.5 py-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 text-xs font-semibold transition"
                        title={t("vendor.rooms.deleteRoomTitle")}
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Room Form Modal (Add / Edit) */}
      <RoomFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={handleSaved}
        initialData={editingRoom}
        hotelItems={availableHotels}
      />
    </div>
  );
}
