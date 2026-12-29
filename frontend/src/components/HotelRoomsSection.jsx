"use client";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useRouter } from "@/compat/navigation";
import api from "@/api/axios";
import { cldUrl } from "@/lib/cloudinary";
import AddToCartButton from "@/components/AddToCartButton";
import MusicAvailabilityCalendar from "@/components/MusicAvailabilityCalendar";
import { addDaysIso, computeStayNights, getLocalTodayIso } from "@/lib/hotelDateUtils";
import { computeHotelPaymentBreakdown, formatPolicyLabel } from "@/lib/hotelPaymentUtils";

function getAmenityIcon(name) {
  const lower = (name || "").toLowerCase();
  if (lower.includes("wifi") || lower.includes("wi-fi") || lower.includes("internet")) return "📶";
  if (lower.includes("ac") || lower.includes("air condition")) return "❄️";
  if (lower.includes("tv")) return "📺";
  if (lower.includes("breakfast")) return "☕";
  if (lower.includes("hot water") || lower.includes("geyser")) return "♨️";
  if (lower.includes("bathroom")) return "🚿";
  if (lower.includes("room service")) return "🛎️";
  if (lower.includes("kettle") || lower.includes("tea")) return "🫖";
  if (lower.includes("balcony") || lower.includes("view")) return "🪟";
  if (lower.includes("fridge") || lower.includes("refrigerator")) return "🧊";
  if (lower.includes("desk") || lower.includes("work")) return "💼";
  if (lower.includes("housekeeping") || lower.includes("cleaning")) return "🧹";
  if (lower.includes("safe")) return "🔒";
  if (lower.includes("couple")) return "❤️";
  if (lower.includes("cancel")) return "🛡️";
  if (lower.includes("parking")) return "🅿️";
  if (lower.includes("elevator") || lower.includes("lift")) return "🛗";
  if (lower.includes("toiletries") || lower.includes("towel")) return "🧼";
  return "✓";
}

export default function HotelRoomsSection({ item, isTopPriority = false }) {
  const { t } = useTranslation("listings");
  const router = useRouter();
  const [rooms, setRooms] = useState(item?.rooms || []);
  const [loading, setLoading] = useState(!item?.rooms);
  const [cardPhotoIndices, setCardPhotoIndices] = useState({});
  const [modalPaymentOption, setModalPaymentOption] = useState("advance");
  
  // Full screen photo gallery lightbox
  const [galleryModal, setGalleryModal] = useState({
    isOpen: false,
    roomName: "",
    images: [],
    activeIndex: 0,
  });

  // MakeMyTrip style "Click to View Details" modal
  const [detailsModal, setDetailsModal] = useState({
    isOpen: false,
    room: null,
    activePhotoIndex: 0,
  });

  // Availability & Check-in / Check-out Date modal triggered when clicking "Book Room"
  const [bookingModal, setBookingModal] = useState({
    isOpen: false,
    room: null,
    checkIn: "",
    checkOut: "",
    dateError: "",
  });
  const [roomAvailState, setRoomAvailState] = useState({
    loading: false,
    available: false,
    remainingRooms: 0,
    totalRooms: 0,
    nights: 0,
    perNightPrice: 0,
    totalPrice: 0,
    error: "",
  });
  const todayIso = getLocalTodayIso();

  const hotelId = item?._id;

  const handleCardNextPhoto = (e, roomId, total) => {
    e.stopPropagation();
    setCardPhotoIndices((prev) => ({
      ...prev,
      [roomId]: ((prev[roomId] || 0) + 1) % total,
    }));
  };

  const handleCardPrevPhoto = (e, roomId, total) => {
    e.stopPropagation();
    setCardPhotoIndices((prev) => ({
      ...prev,
      [roomId]: ((prev[roomId] || 0) - 1 + total) % total,
    }));
  };

  const openGallery = (room, initialIndex = 0) => {
    const list =
      Array.isArray(room.images) && room.images.length > 0
        ? room.images
        : [item?.images?.[0] || "/images/categories/hotels.jpg"];
    setGalleryModal({
      isOpen: true,
      roomName: room.name,
      images: list,
      activeIndex: initialIndex,
    });
  };

  const nextGalleryPhoto = (e) => {
    if (e) e.stopPropagation();
    setGalleryModal((prev) => ({
      ...prev,
      activeIndex: (prev.activeIndex + 1) % prev.images.length,
    }));
  };

  const prevGalleryPhoto = (e) => {
    if (e) e.stopPropagation();
    setGalleryModal((prev) => ({
      ...prev,
      activeIndex: (prev.activeIndex - 1 + prev.images.length) % prev.images.length,
    }));
  };

  const openRoomDetails = (room, e) => {
    if (e) e.stopPropagation();
    setDetailsModal({
      isOpen: true,
      room,
      activePhotoIndex: 0,
    });
  };

  const closeRoomDetails = () => {
    setDetailsModal({
      isOpen: false,
      room: null,
      activePhotoIndex: 0,
    });
  };

  // Lock body scroll when any modal is open
  useEffect(() => {
    if (galleryModal.isOpen || detailsModal.isOpen || bookingModal.isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [galleryModal.isOpen, detailsModal.isOpen, bookingModal.isOpen]);

  // Gallery keyboard controls
  useEffect(() => {
    if (!galleryModal.isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setGalleryModal((prev) => ({ ...prev, isOpen: false }));
      } else if (e.key === "ArrowRight") {
        setGalleryModal((prev) => ({
          ...prev,
          activeIndex: (prev.activeIndex + 1) % prev.images.length,
        }));
      } else if (e.key === "ArrowLeft") {
        setGalleryModal((prev) => ({
          ...prev,
          activeIndex: (prev.activeIndex - 1 + prev.images.length) % prev.images.length,
        }));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [galleryModal.isOpen]);

  // Details Modal keyboard controls
  useEffect(() => {
    if (!detailsModal.isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        closeRoomDetails();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [detailsModal.isOpen]);

  // Booking Availability Modal keyboard controls
  useEffect(() => {
    if (!bookingModal.isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        closeBookingModal();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [bookingModal.isOpen]);

  // Dynamically fetch rooms from MongoDB
  useEffect(() => {
    if (!hotelId) return;

    let isMounted = true;
    api
      .get(`/api/rooms?hotelId=${hotelId}`)
      .then((res) => {
        if (isMounted && res.data?.ok) {
          setRooms(res.data.data?.rooms || []);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch hotel rooms:", err);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [hotelId]);

  // Live availability & pricing check whenever Check-in / Check-out dates change
  useEffect(() => {
    if (!bookingModal.isOpen || !bookingModal.room?._id) return;
    if (!bookingModal.checkIn || !bookingModal.checkOut) {
      setRoomAvailState({
        loading: false,
        available: false,
        remainingRooms: bookingModal.room.availableRooms || 0,
        totalRooms: bookingModal.room.availableRooms || 0,
        nights: 0,
        perNightPrice: Number(bookingModal.room.pricePerNight) || 0,
        totalPrice: 0,
        error: "",
      });
      return;
    }

    const nights = computeStayNights(bookingModal.checkIn, bookingModal.checkOut);
    if (nights <= 0) {
      setRoomAvailState({
        loading: false,
        available: false,
        remainingRooms: 0,
        totalRooms: bookingModal.room.availableRooms || 0,
        nights: 0,
        perNightPrice: Number(bookingModal.room.pricePerNight) || 0,
        totalPrice: 0,
        error: t("hotelRooms.checkOutAfterCheckInError"),
      });
      return;
    }

    let active = true;
    setRoomAvailState((prev) => ({ ...prev, loading: true, error: "" }));

    api
      .get(`/api/rooms/${bookingModal.room._id}/availability`, {
        params: {
          checkIn: bookingModal.checkIn,
          checkOut: bookingModal.checkOut,
        },
      })
      .then((res) => {
        if (!active) return;
        const d = res.data?.data;
        if (d) {
          setRoomAvailState({
            loading: false,
            available: Boolean(d.available),
            remainingRooms: Number(d.remainingRooms ?? 0),
            totalRooms: Number(d.totalRooms ?? 0),
            nights: Number(d.nights ?? nights),
            perNightPrice: Number(d.perNightPrice ?? bookingModal.room.pricePerNight ?? 0),
            totalPrice: Number(d.totalPrice ?? 0),
            error: d.available ? "" : d.error || t("hotelRooms.datesUnavailableFallback"),
          });
        }
      })
      .catch((err) => {
        if (!active) return;
        setRoomAvailState((prev) => ({
          ...prev,
          loading: false,
          available: false,
          error: err?.response?.data?.error || t("hotelRooms.datesUnavailableFallback"),
        }));
      });

    return () => {
      active = false;
    };
  }, [bookingModal.isOpen, bookingModal.room?._id, bookingModal.checkIn, bookingModal.checkOut, t]);

  const handleBookRoom = (room) => {
    const defaultIn = todayIso;
    const defaultOut = addDaysIso(todayIso, 1);
    setModalPaymentOption("advance");
    setBookingModal({
      isOpen: true,
      room,
      checkIn: defaultIn,
      checkOut: defaultOut,
      dateError: "",
    });
  };

  const closeBookingModal = () => {
    setBookingModal({
      isOpen: false,
      room: null,
      checkIn: "",
      checkOut: "",
      dateError: "",
    });
  };

  const handleModalCheckInChange = (nextCheckIn) => {
    setBookingModal((prev) => {
      const cleanIn = nextCheckIn || "";
      let nextOut = prev.checkOut;
      if (cleanIn && (!nextOut || nextOut <= cleanIn)) {
        nextOut = addDaysIso(cleanIn, 1);
      }
      return {
        ...prev,
        checkIn: cleanIn,
        checkOut: nextOut,
        dateError: "",
      };
    });
  };

  const handleModalCheckOutChange = (nextCheckOut) => {
    setBookingModal((prev) => ({
      ...prev,
      checkOut: nextCheckOut || "",
      dateError: "",
    }));
  };

  const proceedRoomBookingCheckout = () => {
    const room = bookingModal.room;
    if (!room) return;
    const nights = computeStayNights(bookingModal.checkIn, bookingModal.checkOut);
    if (!bookingModal.checkIn || !bookingModal.checkOut || nights <= 0) {
      setBookingModal((prev) => ({
        ...prev,
        dateError: t("hotelRooms.selectCheckInOutError"),
      }));
      return;
    }
    if (roomAvailState.loading) return;
    if (!roomAvailState.available) {
      setBookingModal((prev) => ({
        ...prev,
        dateError: roomAvailState.error || t("hotelRooms.datesUnavailableFallback"),
      }));
      return;
    }
    const perNight = roomAvailState.perNightPrice || Number(room.pricePerNight) || 0;
    const query = new URLSearchParams({
      itemId: hotelId,
      roomId: room._id,
      roomName: room.name,
      price: String(perNight),
      date: bookingModal.checkIn,
      endDate: bookingModal.checkOut,
      paymentOption: modalPaymentOption,
    });
    closeBookingModal();
    router.push(`/checkout?${query.toString()}`);
  };

  return (
    <section className={isTopPriority ? "pt-2" : "pt-10 border-t border-brand-100/80"}>
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 border border-brand-200/80 text-brand-700 text-xs font-bold uppercase tracking-wider mb-2">
            <span>🛏️</span>
            <span>{t("hotelRooms.badge")}</span>
          </div>
          <h2 className="font-serif text-2xl md:text-3xl font-bold text-ink">
            {t("hotelRooms.title")}
          </h2>
          <p className="text-xs md:text-sm text-muted mt-1 max-w-xl">
            {t("hotelRooms.subtitle", { title: item?.title || "" })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {item?.hotelPaymentConfig?.mode === "advance" && (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-50 text-amber-900 text-xs font-bold border border-amber-200 shadow-xs">
              <span>💳</span> {formatPolicyLabel(item.hotelPaymentConfig)}
            </span>
          )}
          {rooms.length > 0 && (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200 shadow-xs">
              <span>✓</span> {rooms.length === 1 ? t("hotelRooms.roomTypesSingle", { count: rooms.length }) : t("hotelRooms.roomTypesPlural", { count: rooms.length })}
            </span>
          )}
        </div>
      </div>

      {/* Loading state */}
      {loading ? (
        <div className="py-12 text-center bg-brand-50/40 rounded-3xl border border-brand-100">
          <div className="inline-block w-7 h-7 border-3 border-brand-200 border-t-brand-600 rounded-full animate-spin mb-3" />
          <p className="text-muted text-xs md:text-sm font-medium">{t("hotelRooms.loading")}</p>
        </div>
      ) : rooms.length === 0 ? (
        /* Empty State */
        <div className="p-8 sm:p-10 rounded-3xl bg-brand-50/50 border border-brand-100 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-white border border-brand-200 text-brand-700 flex items-center justify-center text-2xl mx-auto shadow-xs">
            🏨
          </div>
          <div className="max-w-md mx-auto">
            <h3 className="font-serif text-lg md:text-xl font-bold text-ink">
              {t("hotelRooms.emptyTitle")}
            </h3>
            <p className="text-xs md:text-sm text-muted mt-1 leading-relaxed">
              {t("hotelRooms.emptyDesc")}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {item?.contactPhone && (
              <a
                href={`tel:${item.contactPhone}`}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 text-white font-bold text-xs md:text-sm shadow-md shadow-brand-500/20 transition inline-flex items-center gap-2"
              >
                📞 {t("hotelRooms.callFrontDesk", { phone: item.contactPhone })}
              </a>
            )}
          </div>
        </div>
      ) : (
        /* Rooms Grid (MakeMyTrip compact card design) */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {rooms.map((room) => {
            const roomImages =
              Array.isArray(room.images) && room.images.length > 0
                ? room.images
                : [item?.images?.[0] || "/images/categories/hotels.webp"];
            const photosCount = roomImages.length;
            const currentCardIndex = (cardPhotoIndices[room._id] || 0) % photosCount;
            const currentImage = cldUrl(roomImages[currentCardIndex], "f_auto,q_auto,w_600");
            const isSingleLeft = room.availableRooms === 1;

            // Display facilities
            const displayFacilities = Array.isArray(room.facilities) ? [...room.facilities] : [];
            if (
              room.cancellationPolicy &&
              !displayFacilities.some((f) => f.toLowerCase().includes("cancellation"))
            ) {
              displayFacilities.push(room.cancellationPolicy);
            }

            const visiblePerks = displayFacilities.slice(0, 3);
            const remainingPerksCount = displayFacilities.length - visiblePerks.length;

            const originalPrice = Math.round((room.pricePerNight || 1000) * 1.35);
            const taxesEst = Math.round((room.pricePerNight || 1000) * 0.12);

            return (
              <div
                key={room._id}
                className="bg-white rounded-3xl border border-pink-200/80 overflow-hidden shadow-[0_14px_38px_-12px_rgba(184,36,107,0.16),0_4px_14px_-4px_rgba(15,23,42,0.08)] hover:shadow-[0_22px_50px_-12px_rgba(184,36,107,0.28)] hover:-translate-y-1 hover:border-pink-300 transition-all duration-300 flex flex-col group"
              >
                {/* Room Photo Gallery Container with Interactive Carousel */}
                <div
                  className="relative aspect-[16/10] bg-gray-100 overflow-hidden cursor-pointer"
                  onClick={() => openGallery(room, currentCardIndex)}
                >
                  <img
                    src={currentImage}
                    alt={`${room.name} photo ${currentCardIndex + 1}`}
                    width={600}
                    height={375}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />

                  {/* Room Type badge top-left */}
                  <div className="absolute top-3.5 left-3.5 flex items-center gap-2">
                    <span className="px-3.5 py-1 rounded-xl bg-amber-950/75 backdrop-blur-md text-white text-xs font-bold shadow-md">
                      {room.roomType || t("hotelRooms.deluxeFallback")}
                    </span>
                    {isSingleLeft && (
                      <span className="px-2.5 py-1 rounded-xl bg-rose-600 text-white text-[11px] font-bold animate-pulse shadow-md">
                        🔥 {t("hotelRooms.onlyOneLeft")}
                      </span>
                    )}
                  </div>

                  {/* Previous / Next buttons */}
                  {photosCount > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => handleCardPrevPhoto(e, room._id, photosCount)}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center text-lg font-bold shadow-md transition opacity-0 group-hover:opacity-100 cursor-pointer"
                        title={t("common.previousPhoto")}
                      >
                        ‹
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleCardNextPhoto(e, room._id, photosCount)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center text-lg font-bold shadow-md transition opacity-0 group-hover:opacity-100 cursor-pointer"
                        title={t("common.nextPhoto")}
                      >
                        ›
                      </button>

                      {/* Photo indicator dots at bottom center */}
                      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-xs">
                        {roomImages.slice(0, 6).map((_, dotIdx) => (
                          <span
                            key={dotIdx}
                            className={`w-1.5 h-1.5 rounded-full transition-all ${
                              dotIdx === currentCardIndex
                                ? "bg-white w-3"
                                : "bg-white/50"
                            }`}
                          />
                        ))}
                        {photosCount > 6 && (
                          <span className="text-[10px] text-white/80 font-bold ml-0.5">+</span>
                        )}
                      </div>
                    </>
                  )}

                  {/* Photos count bottom-right badge / Lightbox trigger */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openGallery(room, currentCardIndex);
                    }}
                    className="absolute bottom-3 right-3 bg-black/75 hover:bg-black/90 backdrop-blur-md text-white text-xs font-semibold px-3 py-1 rounded-full shadow-md flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <span>📷</span>
                    <span>
                      {photosCount === 1
                        ? t("hotelRooms.photosSingle", { count: photosCount })
                        : t("hotelRooms.photosPlural", { count: photosCount })}
                    </span>
                  </button>
                </div>

                {/* Compact Room Info (MakeMyTrip Style) */}
                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-4 bg-gradient-to-b from-white via-white to-brand-50/20">
                  <div className="space-y-3">
                    {/* Header + Capacity */}
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3
                          onClick={(e) => openRoomDetails(room, e)}
                          className="font-serif text-lg sm:text-xl font-bold text-ink leading-snug hover:text-brand-700 transition-colors cursor-pointer"
                          title={t("hotelRooms.clickToViewDetails")}
                        >
                          {room.name}
                        </h3>
                        {room.roomSize && (
                          <span className="text-[11px] font-semibold text-muted bg-gray-100 px-2 py-0.5 rounded-md shrink-0">
                            {room.roomSize}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-xs text-muted font-medium mt-1">
                        <span>🛏️ {room.bedType || t("hotelRooms.kingBedFallback")}</span>
                        <span>•</span>
                        <span>👥 {t("hotelRooms.maxGuests", { count: room.maxGuests || 2 })}</span>
                      </div>
                    </div>

                    {/* Key Perks Preview & 'View Details' Click Trigger */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {visiblePerks.map((fac, idx) => (
                        <span
                          key={idx}
                          className="text-xs px-2.5 py-1 rounded-xl bg-pink-50/70 text-brand-900 border border-pink-200/90 font-medium inline-flex items-center gap-1"
                        >
                          <span className="text-brand-600 font-bold text-[11px]">
                            {getAmenityIcon(fac)}
                          </span>
                          <span className="truncate max-w-[150px]">{fac}</span>
                        </span>
                      ))}

                      {remainingPerksCount > 0 && (
                        <button
                          type="button"
                          onClick={(e) => openRoomDetails(room, e)}
                          className="text-xs px-2.5 py-1 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-700 font-bold border border-brand-200 transition-colors inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>{t("common.moreCount", { count: remainingPerksCount })}</span>
                          <span>›</span>
                        </button>
                      )}
                    </div>

                    {/* Pricing Block (MakeMyTrip signature format) */}
                    <div className="pt-2 border-t border-gray-100 flex items-baseline justify-between gap-2">
                      <div>
                        <div className="flex items-baseline gap-2">
                          <span className="text-xs text-gray-400 line-through">
                            ₹{originalPrice.toLocaleString("en-IN")}
                          </span>
                          <span className="text-2xl font-extrabold text-ink">
                            ₹{room.pricePerNight?.toLocaleString("en-IN")}
                          </span>
                        </div>
                        <span className="text-[10px] text-gray-500 font-medium block">
                          {t("hotelRooms.taxesPerNight", { amount: taxesEst.toLocaleString("en-IN") })}
                        </span>
                        {item?.hotelPaymentConfig?.mode === "advance" &&
                          (() => {
                            const cardBd = computeHotelPaymentBreakdown({
                              hotelPaymentConfig: item.hotelPaymentConfig,
                              totalAmount: room.pricePerNight || 0,
                              paymentOption: "advance",
                            });
                            if (cardBd.remainingAmount <= 0) return null;
                            return (
                              <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-800">
                                Book with ₹{cardBd.advanceAmount.toLocaleString("en-IN")} Advance (Rest at Checkout)
                              </span>
                            );
                          })()}
                      </div>

                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                          room.availableRooms > 0
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : "bg-rose-50 text-rose-800 border-rose-200"
                        }`}
                      >
                        {room.availableRooms > 0
                          ? t("hotelRooms.roomsLeft", { count: room.availableRooms })
                          : t("hotelRooms.soldOut")}
                      </span>
                    </div>
                  </div>

                  {/* Actions Row: 'View Details', 'Add to Cart', and 'Book Room' */}
                  <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => openRoomDetails(room, e)}
                      className="py-2.5 px-3 rounded-xl border border-brand-200 hover:border-brand-300 hover:bg-brand-50/60 text-brand-800 font-bold text-xs transition-all flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <span>{t("hotelRooms.roomDetails")}</span>
                      <span className="text-brand-600 font-bold">›</span>
                    </button>

                    {room.availableRooms > 0 && (
                      <AddToCartButton
                        item={item}
                        roomId={room._id}
                        packageKey={`room:${room._id}`}
                        packageName={room.name || room.roomType}
                        price={room.pricePerNight}
                        variant="compact"
                        label="Add to Cart"
                      />
                    )}

                    <button
                      type="button"
                      onClick={() => handleBookRoom(room)}
                      disabled={room.availableRooms <= 0}
                      className="flex-1 py-2.5 px-3.5 rounded-xl bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 text-white font-bold text-xs sm:text-sm shadow-md shadow-brand-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <span>{t("hotelRooms.bookRoom")}</span>
                      <span>→</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MAKE MY TRIP STYLE: ROOM DETAILS MODAL / BOTTOM SHEET */}
      {detailsModal.isOpen && detailsModal.room && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 select-none animate-in fade-in duration-200"
          onClick={closeRoomDetails}
        >
          <div
            className="w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in slide-in-from-bottom duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between shrink-0 bg-white">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-brand-600 bg-brand-50 px-2 py-0.5 rounded-md border border-brand-200/60">
                  {detailsModal.room.roomType || t("hotelRooms.deluxeFallback")}
                </span>
                <h3 className="font-serif font-bold text-xl sm:text-2xl text-ink mt-0.5">
                  {detailsModal.room.name}
                </h3>
              </div>

              <button
                type="button"
                onClick={closeRoomDetails}
                className="w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center text-base font-bold transition cursor-pointer"
                title={t("common.closeEsc")}
              >
                ✕
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              {/* Photo Showcase */}
              {(() => {
                const modalImages =
                  Array.isArray(detailsModal.room.images) &&
                  detailsModal.room.images.length > 0
                    ? detailsModal.room.images
                    : [item?.images?.[0] || "/images/categories/hotels.webp"];
                const activePhoto = cldUrl(modalImages[detailsModal.activePhotoIndex || 0], "f_auto,q_auto,w_1000");

                return (
                  <div className="space-y-2">
                    <div
                      className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-gray-100 border border-gray-200 shadow-xs cursor-pointer group"
                      onClick={() => openGallery(detailsModal.room, detailsModal.activePhotoIndex)}
                    >
                      <img
                        src={activePhoto}
                        alt={`${detailsModal.room.name} preview`}
                        width={800}
                        height={500}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
                      />

                      {modalImages.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDetailsModal((prev) => ({
                                ...prev,
                                activePhotoIndex:
                                  (prev.activePhotoIndex - 1 + modalImages.length) %
                                  modalImages.length,
                              }));
                            }}
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center font-bold shadow-md"
                          >
                            ‹
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDetailsModal((prev) => ({
                                ...prev,
                                activePhotoIndex:
                                  (prev.activePhotoIndex + 1) % modalImages.length,
                              }));
                            }}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center font-bold shadow-md"
                          >
                            ›
                          </button>
                        </>
                      )}

                      <span className="absolute bottom-2.5 right-2.5 px-3 py-1 rounded-full bg-black/75 backdrop-blur-md text-white text-xs font-semibold shadow-md flex items-center gap-1">
                        <span>🔍</span>
                        <span>{t("hotelRooms.expandGallery")}</span>
                      </span>
                    </div>

                    {/* Thumbnail strip */}
                    {modalImages.length > 1 && (
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {modalImages.map((src, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() =>
                              setDetailsModal((prev) => ({
                                ...prev,
                                activePhotoIndex: i,
                              }))
                            }
                            className={`w-14 h-11 rounded-lg overflow-hidden border-2 shrink-0 transition-all ${
                              i === detailsModal.activePhotoIndex
                                ? "border-brand-600 ring-2 ring-brand-400/40 scale-105"
                                : "border-gray-200 opacity-70 hover:opacity-100"
                            }`}
                          >
                            <img
                              src={cldUrl(src, "f_auto,q_auto,w_200")}
                              alt="thumb"
                              width={56}
                              height={44}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 4 Quick Stat Highlights */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 bg-brand-50/70 rounded-2xl border border-brand-100 text-center">
                  <span className="text-base block mb-0.5">👥</span>
                  <span className="text-[10px] uppercase font-bold text-gray-500 block">
                    {t("hotelRooms.capacity")}
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-ink">
                    {t("hotelRooms.maxGuests", { count: detailsModal.room.maxGuests || 2 })}
                  </span>
                </div>

                <div className="p-3 bg-blue-50/70 rounded-2xl border border-blue-100 text-center">
                  <span className="text-base block mb-0.5">🛏️</span>
                  <span className="text-[10px] uppercase font-bold text-gray-500 block">
                    {t("hotelRooms.bedSetup")}
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-ink truncate block">
                    {detailsModal.room.bedType || t("hotelRooms.kingBedFallback")}
                  </span>
                </div>

                <div className="p-3 bg-amber-50/70 rounded-2xl border border-amber-100 text-center">
                  <span className="text-base block mb-0.5">📐</span>
                  <span className="text-[10px] uppercase font-bold text-gray-500 block">
                    {t("hotelRooms.roomSize")}
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-ink">
                    {detailsModal.room.roomSize || "280 sq.ft"}
                  </span>
                </div>

                <div className="p-3 bg-emerald-50/70 rounded-2xl border border-emerald-100 text-center">
                  <span className="text-base block mb-0.5">📦</span>
                  <span className="text-[10px] uppercase font-bold text-gray-500 block">
                    {t("hotelRooms.available")}
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-emerald-800">
                    {detailsModal.room.availableRooms > 0
                      ? t("hotelRooms.roomsLeft", { count: detailsModal.room.availableRooms })
                      : t("hotelRooms.soldOut")}
                  </span>
                </div>
              </div>

              {/* Description */}
              {detailsModal.room.description && (
                <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 space-y-1">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                    {t("hotelRooms.roomOverview")}
                  </h4>
                  <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                    {detailsModal.room.description}
                  </p>
                </div>
              )}

              {/* All Room Facilities & Amenities (Full Checklist) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-ink flex items-center gap-1.5">
                    <span>✨</span>
                    <span>{t("hotelRooms.facilitiesTitle")}</span>
                  </h4>
                  <span className="text-xs font-semibold text-brand-700 bg-brand-50 px-2.5 py-0.5 rounded-full border border-brand-200">
                    {t("hotelRooms.includedCount", {
                      count: Array.isArray(detailsModal.room.facilities)
                        ? detailsModal.room.facilities.length
                        : 0,
                    })}
                  </span>
                </div>

                {Array.isArray(detailsModal.room.facilities) &&
                detailsModal.room.facilities.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {detailsModal.room.facilities.map((fac, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-pink-50/50 hover:bg-pink-50 text-ink border border-pink-100 text-xs font-medium flex items-center gap-2 transition"
                      >
                        <span className="text-base">{getAmenityIcon(fac)}</span>
                        <span>{fac}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted italic">
                    {t("hotelRooms.defaultAmenities")}
                  </p>
                )}
              </div>

              {/* Policies & Perks */}
              <div className="p-4 rounded-2xl bg-brand-50/50 border border-brand-100 space-y-2 text-xs text-gray-700">
                <h4 className="font-bold uppercase tracking-wider text-brand-900 text-[11px] flex items-center gap-1.5">
                  <span>🛡️</span> {t("hotelRooms.policiesTitle")}
                </h4>
                <div className="space-y-1.5 leading-relaxed">
                  <div className="flex items-start gap-2">
                    <span className="text-emerald-600 font-bold">✓</span>
                    <span>
                      <b>{t("hotelRooms.cancellationLabel")}</b>{" "}
                      {detailsModal.room.cancellationPolicy || t("hotelRooms.defaultCancellation")}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-emerald-600 font-bold">✓</span>
                    <span>
                      <b>{t("hotelRooms.checkInOutLabel")}</b> {t("hotelRooms.checkInOutDesc")}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-emerald-600 font-bold">✓</span>
                    <span>
                      <b>{t("hotelRooms.guestVerificationLabel")}</b> {t("hotelRooms.guestVerificationDesc")}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Sticky Bottom Action Bar */}
            <div className="p-4 sm:p-5 border-t border-gray-100 bg-white flex items-center justify-between gap-4 shrink-0 shadow-lg">
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-xs text-gray-400 line-through">
                    ₹{Math.round((detailsModal.room.pricePerNight || 1000) * 1.35).toLocaleString("en-IN")}
                  </span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-[#b8246b]">
                    ₹{detailsModal.room.pricePerNight?.toLocaleString("en-IN")}
                  </span>
                </div>
                <span className="text-[11px] text-gray-500 font-medium block">
                  {t("hotelRooms.taxesPerNight", {
                    amount: Math.round((detailsModal.room.pricePerNight || 1000) * 0.12).toLocaleString("en-IN"),
                  })}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  const r = detailsModal.room;
                  closeRoomDetails();
                  handleBookRoom(r);
                }}
                disabled={detailsModal.room.availableRooms <= 0}
                className="px-6 sm:px-8 py-3 rounded-full bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 text-white font-bold text-sm shadow-lg shadow-brand-500/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
              >
                <span>{t("hotelRooms.bookThisRoom")}</span>
                <span>→</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Featured Room Photo Gallery Lightbox */}
      {galleryModal.isOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 select-none"
          onClick={() => setGalleryModal((prev) => ({ ...prev, isOpen: false }))}
        >
          {/* Gallery Top Bar */}
          <div
            className="flex items-center justify-between text-white max-w-5xl w-full mx-auto pb-3 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="font-serif font-bold text-lg sm:text-xl text-white">
                {galleryModal.roomName}
              </h3>
              <p className="text-xs text-gray-400">
                {t("common.photoOf", { current: galleryModal.activeIndex + 1, total: galleryModal.images.length })}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setGalleryModal((prev) => ({ ...prev, isOpen: false }))}
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-lg font-bold transition cursor-pointer"
              title={t("hotelRooms.closeGallery")}
            >
              ✕
            </button>
          </div>

          {/* Main Stage with Navigation Arrows */}
          <div
            className="relative flex-1 flex items-center justify-center max-w-5xl w-full mx-auto my-auto overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={cldUrl(galleryModal.images[galleryModal.activeIndex], "f_auto,q_auto,w_1200")}
              alt={`${galleryModal.roomName} photo ${galleryModal.activeIndex + 1}`}
              loading="lazy"
              decoding="async"
              className="max-h-[68vh] max-w-full rounded-2xl object-contain shadow-2xl transition-all duration-200"
            />

            {galleryModal.images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prevGalleryPhoto}
                  className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center text-2xl font-bold shadow-xl transition cursor-pointer"
                  title={t("hotelRooms.prevArrow")}
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={nextGalleryPhoto}
                  className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center text-2xl font-bold shadow-xl transition cursor-pointer"
                  title={t("hotelRooms.nextArrow")}
                >
                  ›
                </button>
              </>
            )}
          </div>

          {/* Bottom Thumbnails Strip */}
          {galleryModal.images.length > 1 && (
            <div
              className="max-w-5xl w-full mx-auto pt-3 shrink-0 flex items-center justify-center gap-2 overflow-x-auto py-2"
              onClick={(e) => e.stopPropagation()}
            >
              {galleryModal.images.map((thumbUrl, thumbIdx) => (
                <button
                  key={thumbIdx}
                  type="button"
                  onClick={() =>
                    setGalleryModal((prev) => ({ ...prev, activeIndex: thumbIdx }))
                  }
                  className={`w-16 h-12 rounded-xl overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                    thumbIdx === galleryModal.activeIndex
                      ? "border-pink-500 scale-105 ring-2 ring-pink-500/40"
                      : "border-white/30 opacity-60 hover:opacity-100"
                  }`}
                >
                  <img
                    src={cldUrl(thumbUrl, "f_auto,q_auto,w_200")}
                    alt={`Thumbnail ${thumbIdx + 1}`}
                    width={64}
                    height={48}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Room Availability & Check-in Date Selection Modal (opened on Book Room click) */}
      {bookingModal.isOpen && bookingModal.room && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 select-none animate-in fade-in duration-200"
          onClick={closeBookingModal}
        >
          <div
            className="w-full sm:max-w-3xl lg:max-w-5xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-in slide-in-from-bottom duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 sm:px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-3 shrink-0 bg-white">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-brand-600 bg-brand-50 px-2 py-0.5 rounded-md border border-brand-200/60">
                  {bookingModal.room.roomType || t("hotelRooms.deluxeFallback")}
                </span>
                <h3 className="font-serif font-bold text-lg sm:text-xl text-ink mt-0.5 truncate">
                  {bookingModal.room.name}
                </h3>
                <p className="text-xs text-muted truncate">
                  {t("hotelRooms.availabilityModalSubtitle")}
                </p>
              </div>

              <button
                type="button"
                onClick={closeBookingModal}
                className="w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center text-base font-bold transition shrink-0 cursor-pointer"
                title={t("common.closeEsc")}
              >
                ✕
              </button>
            </div>

            {/* Modal Scrollable Body (2 columns on desktop, single column on mobile) */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left Column: Room Summary, Date Inputs & Price Breakdown */}
                <div className="lg:col-span-5 space-y-4">
                  {/* Quick Room Rate Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-brand-50/70 border border-brand-100">
                    <div className="flex items-center gap-3 text-xs text-ink font-medium">
                      <span>🛏️ {bookingModal.room.bedType || t("hotelRooms.kingBedFallback")}</span>
                      <span>•</span>
                      <span>👥 {t("hotelRooms.maxGuests", { count: bookingModal.room.maxGuests || 2 })}</span>
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-lg font-extrabold text-[#b8246b]">
                        ₹{bookingModal.room.pricePerNight?.toLocaleString("en-IN")}
                      </span>
                      <span className="text-[11px] text-muted font-medium">
                        / {t("hotelRooms.perNightLabel")}
                      </span>
                    </div>
                  </div>

                  {/* Check-in & Check-out Date Pickers */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-ink mb-1">
                        {t("hotelRooms.checkInDateLabel")}
                      </label>
                      <input
                        type="date"
                        min={todayIso}
                        value={bookingModal.checkIn}
                        onChange={(e) => handleModalCheckInChange(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-ink mb-1">
                        {t("hotelRooms.checkOutDateLabel")}
                      </label>
                      <input
                        type="date"
                        min={bookingModal.checkIn ? addDaysIso(bookingModal.checkIn, 1) : addDaysIso(todayIso, 1)}
                        value={bookingModal.checkOut}
                        onChange={(e) => handleModalCheckOutChange(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                    </div>
                  </div>

                  {/* Live Room Availability & Nightly Price Breakdown */}
                  {bookingModal.checkIn && bookingModal.checkOut && (
                    <div
                      className={`p-4 rounded-2xl border space-y-3 ${
                        roomAvailState.loading
                          ? "bg-slate-50 border-slate-200"
                          : roomAvailState.available
                            ? "bg-emerald-50/70 border-emerald-200"
                            : "bg-rose-50/80 border-rose-200"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        {roomAvailState.loading ? (
                          <span className="text-slate-600">{t("hotelRooms.checkingAvailability")}</span>
                        ) : roomAvailState.available ? (
                          <span className="text-emerald-800">
                            ✓ {t("hotelRooms.availableForNights", {
                              nights: roomAvailState.nights,
                              remaining: roomAvailState.remainingRooms,
                            })}
                          </span>
                        ) : (
                          <span className="text-rose-700">
                            ⚠️ {roomAvailState.error || t("hotelRooms.datesUnavailableFallback")}
                          </span>
                        )}
                      </div>

                      {roomAvailState.nights > 0 && (
                        <div className="pt-2.5 border-t border-black/10 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between text-ink/80">
                            <span>{t("hotelRooms.perNightTariffLabel")}</span>
                            <span className="font-semibold text-ink">
                              ₹{roomAvailState.perNightPrice.toLocaleString("en-IN")} / {t("hotelRooms.perNightLabel")}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-ink/80">
                            <span>{t("hotelRooms.nightsCountLabel")}</span>
                            <span className="font-semibold text-ink">
                              {roomAvailState.nights} {roomAvailState.nights === 1 ? t("hotelRooms.nightSingular") : t("hotelRooms.nightsPlural")} (₹{roomAvailState.perNightPrice.toLocaleString("en-IN")} × {roomAvailState.nights})
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-sm font-extrabold text-ink pt-1.5 border-t border-black/10">
                            <span>{t("hotelRooms.finalPayableLabel")}</span>
                            <span className="text-[#b8246b] text-base">
                              ₹{roomAvailState.totalPrice.toLocaleString("en-IN")}
                            </span>
                          </div>
                          {item?.hotelPaymentConfig?.mode === "advance" &&
                            (() => {
                              const advOnly = computeHotelPaymentBreakdown({
                                hotelPaymentConfig: item.hotelPaymentConfig,
                                totalAmount: roomAvailState.totalPrice,
                                paymentOption: "advance",
                              });
                              const activeBd = computeHotelPaymentBreakdown({
                                hotelPaymentConfig: item.hotelPaymentConfig,
                                totalAmount: roomAvailState.totalPrice,
                                paymentOption: modalPaymentOption,
                              });
                              if (advOnly.remainingAmount <= 0) return null;
                              return (
                                <div className="pt-2.5 mt-2 border-t border-black/10 space-y-2">
                                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
                                    Select Payment Option
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setModalPaymentOption("advance")}
                                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                                        modalPaymentOption !== "full"
                                          ? "border-brand-600 bg-white ring-1 ring-brand-500 shadow-xs"
                                          : "border-black/10 bg-white/70 hover:bg-white"
                                      }`}
                                    >
                                      <div className="flex items-center justify-between font-bold text-ink">
                                        <span>Pay Advance Now</span>
                                        <span className="text-brand-700">
                                          ₹{advOnly.advanceAmount.toLocaleString("en-IN")}
                                        </span>
                                      </div>
                                      <div className="text-[10px] text-muted mt-0.5">
                                        Balance ₹{advOnly.remainingAmount.toLocaleString("en-IN")} before checkout
                                      </div>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setModalPaymentOption("full")}
                                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                                        modalPaymentOption === "full"
                                          ? "border-brand-600 bg-white ring-1 ring-brand-500 shadow-xs"
                                          : "border-black/10 bg-white/70 hover:bg-white"
                                      }`}
                                    >
                                      <div className="flex items-center justify-between font-bold text-ink">
                                        <span>Pay 100% Full</span>
                                        <span className="text-emerald-700">
                                          ₹{roomAvailState.totalPrice.toLocaleString("en-IN")}
                                        </span>
                                      </div>
                                      <div className="text-[10px] text-muted mt-0.5">
                                        Nothing due before checkout
                                      </div>
                                    </button>
                                  </div>
                                  {activeBd.remainingAmount > 0 && (
                                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 space-y-1 text-[11px]">
                                      <div className="flex justify-between font-semibold text-emerald-800">
                                        <span>Advance Payable Now</span>
                                        <span>₹{activeBd.advanceAmount.toLocaleString("en-IN")}</span>
                                      </div>
                                      <div className="flex justify-between font-semibold text-amber-800">
                                        <span>Remaining Due Before Checkout</span>
                                        <span>₹{activeBd.remainingAmount.toLocaleString("en-IN")}</span>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                        </div>
                      )}
                    </div>
                  )}

                  {bookingModal.dateError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                      ⚠️ {bookingModal.dateError}
                    </div>
                  )}
                </div>

                {/* Right Column: Live Room Availability Calendar */}
                <div className="lg:col-span-7">
                  <MusicAvailabilityCalendar
                    itemId={hotelId}
                    endpoint={`/api/rooms/${bookingModal.room._id}/availability`}
                    mode="customer"
                    compact={true}
                    selectedDate={bookingModal.checkIn}
                    onSelectDate={(nextDate) => {
                      if (nextDate) handleModalCheckInChange(nextDate);
                    }}
                    initialAvailability={item?.scheduleAvailability || item?.musicAvailability || null}
                  />
                </div>
              </div>
            </div>

            {/* Modal Sticky Footer */}
            {(() => {
              const footerBd =
                roomAvailState.nights > 0 && item?.hotelPaymentConfig?.mode === "advance"
                  ? computeHotelPaymentBreakdown({
                      hotelPaymentConfig: item.hotelPaymentConfig,
                      totalAmount: roomAvailState.totalPrice,
                      paymentOption: modalPaymentOption,
                    })
                  : null;
              const isAdvanceFooter = Boolean(footerBd && footerBd.remainingAmount > 0);
              return (
                <div className="p-4 sm:p-5 border-t border-gray-100 bg-white flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-lg">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider font-bold text-gray-500 block">
                      {roomAvailState.nights > 0
                        ? isAdvanceFooter
                          ? `ADVANCE PAYABLE NOW (${roomAvailState.nights} NIGHT${roomAvailState.nights === 1 ? "" : "S"})`
                          : t("hotelRooms.stayTotalLabel", { nights: roomAvailState.nights })
                        : t("hotelRooms.chooseDatePrompt")}
                    </span>
                    <span className="text-sm sm:text-lg font-extrabold text-[#b8246b]">
                      {roomAvailState.nights > 0
                        ? `₹${(isAdvanceFooter ? footerBd.advanceAmount : roomAvailState.totalPrice).toLocaleString("en-IN")}`
                        : `₹${bookingModal.room.pricePerNight?.toLocaleString("en-IN")} / ${t("hotelRooms.perNightLabel")}`}
                    </span>
                    {isAdvanceFooter && (
                      <span className="text-[11px] text-amber-700 font-semibold block">
                        Total ₹{footerBd.totalAmount.toLocaleString("en-IN")} • Remaining ₹{footerBd.remainingAmount.toLocaleString("en-IN")} at checkout
                      </span>
                    )}
                  </div>

              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={closeBookingModal}
                  className="px-4 py-2.5 rounded-full border border-gray-200 hover:bg-gray-50 text-xs sm:text-sm font-semibold text-gray-700 transition cursor-pointer"
                >
                  {t("hotelRooms.cancelBtn")}
                </button>
                <button
                  type="button"
                  onClick={proceedRoomBookingCheckout}
                  disabled={roomAvailState.loading || (bookingModal.checkIn && bookingModal.checkOut && !roomAvailState.available)}
                  className="px-5 sm:px-7 py-2.5 sm:py-3 rounded-full bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 text-white font-bold text-xs sm:text-sm shadow-lg shadow-brand-500/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{t("hotelRooms.continueToCheckout")}</span>
                  <span>→</span>
                </button>
              </div>
            </div>
              );
            })()}
          </div>
        </div>
      )}
    </section>
  );
}
