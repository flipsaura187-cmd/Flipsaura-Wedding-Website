import crypto from "crypto";
import Item from "../models/Item.js";
import Room from "../models/Room.js";
import Booking from "../models/Booking.js";
import {
  getTodayIsoDate,
  isDateInPastIst,
  isValidIsoDateStr,
  normalizeUniqueDates,
} from "./musicAvailability.js";
import { redisAcquireLock, redisReleaseLock } from "./redis.js";

export const ACTIVE_ROOM_BOOKING_STATUSES = [
  "paid",
  "confirmed",
  "scheduled",
  "in_progress",
];

/**
 * Add an integer number of days to an ISO date string (YYYY-MM-DD) in UTC.
 */
export function addDaysIso(isoDate, days) {
  if (!isValidIsoDateStr(isoDate)) return "";
  const dt = new Date(`${isoDate}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + Number(days || 0));
  return dt.toISOString().slice(0, 10);
}

/**
 * Compute whole nights between checkIn (inclusive) and checkOut (exclusive).
 * Returns 0 when checkOut <= checkIn or dates are invalid.
 */
export function computeHotelNights(checkIn, checkOut) {
  if (!isValidIsoDateStr(checkIn) || !isValidIsoDateStr(checkOut)) return 0;
  const startMs = new Date(`${checkIn}T00:00:00Z`).getTime();
  const endMs = new Date(`${checkOut}T00:00:00Z`).getTime();
  const diff = Math.round((endMs - startMs) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 0;
}

/**
 * Expand a hotel stay [checkIn, checkOut) into individual occupied night ISO dates.
 * Maximum capped at 90 nights to prevent unbounded allocations.
 */
export function expandHotelStayNights(checkIn, checkOut, maxNights = 90) {
  const nights = computeHotelNights(checkIn, checkOut);
  if (nights <= 0 || nights > maxNights) return [];
  const dates = [];
  for (let i = 0; i < nights; i++) {
    dates.push(addDaysIso(checkIn, i));
  }
  return dates;
}

/**
 * Resolve effective stay nights [eventDate, effectiveEndDate) for an existing Booking document.
 */
function getBookingOccupiedNights(booking) {
  const start = String(booking?.eventDate || "").trim();
  if (!isValidIsoDateStr(start)) return [];
  const rawEnd = String(booking?.endDate || "").trim();
  const validEnd = isValidIsoDateStr(rawEnd) && rawEnd > start ? rawEnd : addDaysIso(start, 1);
  return expandHotelStayNights(start, validEnd, 180);
}

/**
 * Compute room occupancy map { [isoDate]: bookedRoomCount } across all active bookings
 * for a given Room ID, optionally excluding one booking (during payment verify/update).
 */
export async function getRoomOccupancySummary({
  roomId,
  hotelBusyDates = [],
  totalRooms = 1,
  excludeBookingId = null,
}) {
  const filter = {
    room: roomId,
    status: { $in: ACTIVE_ROOM_BOOKING_STATUSES },
    eventDate: { $exists: true, $ne: "" },
  };
  if (excludeBookingId) {
    filter._id = { $ne: excludeBookingId };
  }

  const activeBookings = await Booking.find(filter)
    .select("user eventDate endDate status")
    .lean();

  const occupancyByDate = new Map();
  for (const b of activeBookings) {
    const nights = getBookingOccupiedNights(b);
    for (const d of nights) {
      occupancyByDate.set(d, (occupancyByDate.get(d) || 0) + 1);
    }
  }

  const today = getTodayIsoDate();
  const bookedOutDates = [];
  for (const [iso, count] of occupancyByDate.entries()) {
    if (iso >= today && totalRooms > 0 && count >= totalRooms) {
      bookedOutDates.push(iso);
    }
  }
  bookedOutDates.sort();

  const busyDates = normalizeUniqueDates(hotelBusyDates);
  const unavailableDates = normalizeUniqueDates([...busyDates, ...bookedOutDates]);

  return {
    occupancyByDate,
    activeBookings,
    busyDates,
    bookedOutDates,
    unavailableDates,
  };
}

/**
 * Authoritative hotel room availability & dynamic night-based pricing check.
 * Used across room availability endpoint, booking creation, payment creation/verification,
 * and cart/multi-checkout flows.
 */
export async function checkRoomRangeAvailability({
  roomId,
  hotelId = null,
  checkIn = "",
  checkOut = "",
  excludeBookingId = null,
  userId = null,
  requireCheckOut = true,
  allowSingleNightFallback = false,
}) {
  if (!roomId) {
    return { ok: false, available: false, status: 400, error: "roomId is required." };
  }

  const room = await Room.findById(roomId).lean();
  if (!room || room.active === false) {
    return { ok: false, available: false, status: 404, error: "Selected room is unavailable or no longer active." };
  }

  if (hotelId && room.hotel && String(room.hotel) !== String(hotelId)) {
    return { ok: false, available: false, status: 404, error: "Selected room does not belong to this hotel." };
  }

  const hotel = room.hotel
    ? await Item.findById(room.hotel)
        .select("title active unavailableDates category")
        .populate("category", "name slug")
        .lean()
    : null;

  if (hotel && hotel.active === false) {
    return { ok: false, available: false, status: 404, error: "This hotel property is currently unavailable." };
  }

  const totalRooms = Math.max(0, Number(room.availableRooms ?? 0));
  const perNightPrice = Math.max(0, Number(room.pricePerNight ?? 0));

  const summary = await getRoomOccupancySummary({
    roomId: room._id,
    hotelBusyDates: hotel?.unavailableDates || [],
    totalRooms,
    excludeBookingId,
  });

  const cleanCheckIn = String(checkIn || "").trim();
  const cleanCheckOut = String(checkOut || "").trim();
  const today = getTodayIsoDate();

  // Schedule metadata without dates (e.g. initial modal/calendar open)
  if (!cleanCheckIn) {
    return {
      ok: true,
      available: totalRooms > 0,
      room,
      hotel,
      today,
      checkIn: "",
      checkOut: "",
      nights: 0,
      perNightPrice,
      totalPrice: 0,
      totalRooms,
      remainingRooms: totalRooms,
      busyDates: summary.busyDates,
      bookedOutDates: summary.bookedOutDates,
      unavailableDates: summary.unavailableDates,
      unavailableNights: [],
    };
  }

  if (!isValidIsoDateStr(cleanCheckIn)) {
    return { ok: false, available: false, status: 400, error: "Invalid check-in date format (use YYYY-MM-DD)." };
  }

  if (isDateInPastIst(cleanCheckIn)) {
    return { ok: false, available: false, status: 400, error: `Check-in date ${cleanCheckIn} cannot be in the past.` };
  }

  let effectiveCheckOut = cleanCheckOut;
  if (!effectiveCheckOut) {
    if (requireCheckOut && !allowSingleNightFallback) {
      return {
        ok: false,
        available: false,
        status: 400,
        error: "Please select a check-out date.",
        room,
        hotel,
        today,
        perNightPrice,
        totalRooms,
        busyDates: summary.busyDates,
        bookedOutDates: summary.bookedOutDates,
        unavailableDates: summary.unavailableDates,
      };
    }
    effectiveCheckOut = addDaysIso(cleanCheckIn, 1);
  }

  if (!isValidIsoDateStr(effectiveCheckOut)) {
    return { ok: false, available: false, status: 400, error: "Invalid check-out date format (use YYYY-MM-DD)." };
  }

  const nights = computeHotelNights(cleanCheckIn, effectiveCheckOut);
  if (nights <= 0) {
    return {
      ok: false,
      available: false,
      status: 400,
      error: "Check-out date must be after check-in date (minimum 1 night stay).",
      room,
      hotel,
      today,
      perNightPrice,
      totalRooms,
      busyDates: summary.busyDates,
      bookedOutDates: summary.bookedOutDates,
      unavailableDates: summary.unavailableDates,
    };
  }

  if (nights > 90) {
    return {
      ok: false,
      available: false,
      status: 400,
      error: "Maximum online stay duration is 90 nights per booking.",
    };
  }

  const totalPrice = Math.round(perNightPrice * nights);

  if (totalRooms <= 0) {
    return {
      ok: false,
      available: false,
      status: 409,
      reason: "sold_out",
      error: `Room "${room.name}" is currently sold out.`,
      room,
      hotel,
      today,
      checkIn: cleanCheckIn,
      checkOut: effectiveCheckOut,
      nights,
      perNightPrice,
      totalPrice,
      totalRooms,
      remainingRooms: 0,
      busyDates: summary.busyDates,
      bookedOutDates: summary.bookedOutDates,
      unavailableDates: summary.unavailableDates,
      unavailableNights: expandHotelStayNights(cleanCheckIn, effectiveCheckOut),
    };
  }

  const stayNights = expandHotelStayNights(cleanCheckIn, effectiveCheckOut);
  const busySet = new Set(summary.busyDates);
  const unavailableNights = [];
  const busyNights = [];
  const soldOutNights = [];
  let minRemaining = totalRooms;

  for (const nightDate of stayNights) {
    if (busySet.has(nightDate)) {
      busyNights.push(nightDate);
      unavailableNights.push(nightDate);
      minRemaining = 0;
      continue;
    }
    const occupied = summary.occupancyByDate.get(nightDate) || 0;
    const rem = Math.max(0, totalRooms - occupied);
    if (rem < minRemaining) {
      minRemaining = rem;
    }
    if (rem <= 0) {
      soldOutNights.push(nightDate);
      unavailableNights.push(nightDate);
    }
  }

  // Prevent accidental duplicate active booking by the same customer on overlapping nights
  if (userId) {
    const stayNightSet = new Set(stayNights);
    const sameUserOverlap = summary.activeBookings.find((b) => {
      if (String(b.user) !== String(userId)) return false;
      const bNights = getBookingOccupiedNights(b);
      return bNights.some((d) => stayNightSet.has(d));
    });
    if (sameUserOverlap) {
      return {
        ok: false,
        available: false,
        status: 409,
        reason: "duplicate",
        error: `You already have a confirmed booking for "${room.name}" covering ${sameUserOverlap.eventDate}${
          sameUserOverlap.endDate ? ` to ${sameUserOverlap.endDate}` : ""
        }.`,
        room,
        hotel,
        today,
        checkIn: cleanCheckIn,
        checkOut: effectiveCheckOut,
        nights,
        perNightPrice,
        totalPrice,
        totalRooms,
        remainingRooms: minRemaining,
        busyDates: summary.busyDates,
        bookedOutDates: summary.bookedOutDates,
        unavailableDates: summary.unavailableDates,
        unavailableNights,
      };
    }
  }

  if (unavailableNights.length > 0) {
    const firstConflict = unavailableNights[0];
    const reason = busyNights.includes(firstConflict) ? "busy" : "booked";
    const errorMsg =
      reason === "busy"
        ? `"${room.name}" is unavailable on ${firstConflict} (marked busy by the hotel). Please select different dates.`
        : `"${room.name}" is fully booked on ${firstConflict}. Please choose another room or check-in/check-out date.`;

    return {
      ok: false,
      available: false,
      status: 409,
      reason,
      error: errorMsg,
      room,
      hotel,
      today,
      checkIn: cleanCheckIn,
      checkOut: effectiveCheckOut,
      nights,
      perNightPrice,
      totalPrice,
      totalRooms,
      remainingRooms: 0,
      busyDates: summary.busyDates,
      bookedOutDates: summary.bookedOutDates,
      unavailableDates: summary.unavailableDates,
      unavailableNights,
    };
  }

  return {
    ok: true,
    available: true,
    status: 200,
    room,
    hotel,
    today,
    checkIn: cleanCheckIn,
    checkOut: effectiveCheckOut,
    nights,
    perNightPrice,
    totalPrice,
    totalRooms,
    remainingRooms: minRemaining,
    busyDates: summary.busyDates,
    bookedOutDates: summary.bookedOutDates,
    unavailableDates: summary.unavailableDates,
    unavailableNights: [],
  };
}

/**
 * Acquire a short per-room distributed lock around hotel room booking creation
 * and payment verification to prevent concurrent double-bookings.
 */
export async function withRoomBookingLock(roomId, fn) {
  if (!roomId) return fn();
  const lockKey = `room:booking:lock:${String(roomId)}`;
  const token = crypto.randomBytes(8).toString("hex");
  const acquired = await redisAcquireLock(lockKey, 15, token);
  try {
    return await fn();
  } finally {
    if (acquired) {
      await redisReleaseLock(lockKey, token).catch(() => {});
    }
  }
}
