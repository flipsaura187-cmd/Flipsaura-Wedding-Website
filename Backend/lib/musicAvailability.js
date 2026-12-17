import crypto from "crypto";
import Item from "../models/Item.js";
import Booking from "../models/Booking.js";
import {
  invalidateItemCache,
  redisAcquireLock,
  redisReleaseLock,
} from "./redis.js";

export const ACTIVE_MUSIC_BOOKING_STATUSES = [
  "paid",
  "confirmed",
  "scheduled",
  "in_progress",
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDateStr(value) {
  const str = String(value || "").trim();
  if (!ISO_DATE_RE.test(str)) return false;
  const d = new Date(`${str}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === str;
}

export function getTodayIsoDate() {
  // Use IST (UTC+5:30) boundary so Indian wedding bookings do not roll early around UTC midnight
  const now = new Date();
  const istMs = now.getTime() + 330 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

export function isDateInPastIst(dateStr) {
  if (!isValidIsoDateStr(dateStr)) return false;
  return dateStr < getTodayIsoDate();
}

export function normalizeUniqueDates(dates = []) {
  if (!Array.isArray(dates)) return [];
  const set = new Set();
  for (const raw of dates) {
    const clean = String(raw || "").trim();
    if (isValidIsoDateStr(clean)) {
      set.add(clean);
    }
  }
  return Array.from(set).sort();
}

/**
 * Determine whether an Item (or category object) belongs exclusively to Music & Singers.
 */
export function isMusicSingerItem(itemOrCategory) {
  if (!itemOrCategory) return false;
  const cat = itemOrCategory.category || itemOrCategory;
  const slug = String(cat?.slug || itemOrCategory.categorySlug || "").toLowerCase().trim();
  const name = String(cat?.name || "").toLowerCase().trim();

  return (
    slug === "music-dance" ||
    slug === "orchestra-live-band" ||
    slug.includes("music") ||
    slug.includes("singer") ||
    slug.includes("orchestra") ||
    slug.includes("live-band") ||
    name.includes("music") ||
    name.includes("singer") ||
    name.includes("orchestra") ||
    name.includes("live band")
  );
}

/**
 * Core schedule loader for any Item listing (Hotels, Venues, Photography,
 * Planning & Decor, Catering, Makeup, Invites & Gifts, Music & Singers, etc.).
 */
export async function getItemScheduleData(itemOrId) {
  let item = itemOrId;
  if (!item || typeof item === "string" || !item.category || typeof item.category === "string") {
    const id = item?._id || itemOrId;
    item = await Item.findById(id)
      .select("title category vendor unavailableDates bookedDates active")
      .populate("category", "name slug")
      .lean();
  }

  if (!item) {
    return { ok: false, status: 404, error: "Service not found." };
  }

  const activeBookings = await Booking.find({
    item: item._id,
    status: { $in: ACTIVE_MUSIC_BOOKING_STATUSES },
    eventDate: { $exists: true, $ne: "" },
  })
    .select("eventDate status name packageName")
    .lean();

  const busyDates = normalizeUniqueDates(item.unavailableDates);
  const bookedDates = normalizeUniqueDates(activeBookings.map((b) => b.eventDate));
  const unavailableDates = normalizeUniqueDates([...busyDates, ...bookedDates]);

  return {
    ok: true,
    supported: true,
    item,
    busyDates,
    bookedDates,
    unavailableDates,
    activeBookings,
  };
}

/**
 * Compute authoritative schedule data (busyDates, bookedDates, union unavailableDates)
 * strictly for Music & Singers items.
 */
export async function getMusicItemAvailabilityData(itemOrId) {
  const schedule = await getItemScheduleData(itemOrId);
  if (!schedule.ok) return schedule;
  if (!isMusicSingerItem(schedule.item)) {
    return { ok: true, supported: false, item: schedule.item };
  }
  return schedule;
}

/**
 * Synchronize Item.bookedDates from active bookings across ALL Item categories
 * whenever a booking is paid, confirmed, cancelled, or rejected.
 */
export async function syncItemBookedDates(itemId) {
  if (!itemId) return null;
  const item = await Item.findById(itemId)
    .select("_id category unavailableDates bookedDates")
    .populate("category", "name slug")
    .lean();

  if (!item) {
    return null;
  }

  const activeBookings = await Booking.find({
    item: item._id,
    status: { $in: ACTIVE_MUSIC_BOOKING_STATUSES },
    eventDate: { $exists: true, $ne: "" },
  })
    .select("eventDate")
    .lean();

  const bookedDates = normalizeUniqueDates(activeBookings.map((b) => b.eventDate));
  await Item.findByIdAndUpdate(item._id, {
    $set: { bookedDates },
  });

  await invalidateItemCache(item._id);
  return bookedDates;
}

export async function syncMusicSingerBookedDates(itemId) {
  return syncItemBookedDates(itemId);
}

/**
 * Universal availability check before creating or confirming any Item booking.
 * Rejects past dates, vendor-marked busy dates, and conflicting active bookings.
 */
export async function assertItemDateAvailable(
  itemOrId,
  eventDate,
  { excludeBookingId = null, requireDate = false, allowMultipleRooms = false } = {}
) {
  let item = itemOrId;
  if (!item || typeof item === "string" || !item.category || typeof item.category === "string") {
    const id = item?._id || itemOrId;
    item = await Item.findById(id)
      .select("title category unavailableDates bookedDates active")
      .populate("category", "name slug")
      .lean();
  }

  if (!item) {
    return { ok: false, status: 404, error: "Service not found." };
  }

  const cleanDate = String(eventDate || "").trim();
  if (!cleanDate) {
    if (requireDate) {
      return {
        ok: false,
        status: 400,
        error: `Please select an available date for "${item.title}".`,
      };
    }
    return { ok: true, supported: true };
  }

  if (!isValidIsoDateStr(cleanDate)) {
    return {
      ok: false,
      status: 400,
      error: "Invalid date format (use YYYY-MM-DD).",
    };
  }

  if (isDateInPastIst(cleanDate)) {
    return {
      ok: false,
      status: 400,
      error: `Selected date ${cleanDate} is in the past. Please choose an upcoming date.`,
    };
  }

  const busyDates = normalizeUniqueDates(item.unavailableDates);
  if (busyDates.includes(cleanDate)) {
    return {
      ok: false,
      status: 409,
      reason: "busy",
      error: `"${item.title}" is marked Busy on ${cleanDate}. Please pick an Available date from the calendar.`,
    };
  }

  const catSlug = String(item.category?.slug || "").toLowerCase();
  const isHotel = allowMultipleRooms || catSlug === "hotels" || catSlug === "hotels-resorts";

  if (!isHotel) {
    const conflictFilter = {
      item: item._id,
      eventDate: cleanDate,
      status: { $in: ACTIVE_MUSIC_BOOKING_STATUSES },
    };
    if (excludeBookingId) {
      conflictFilter._id = { $ne: excludeBookingId };
    }

    const conflict = await Booking.findOne(conflictFilter).select("_id").lean();
    if (conflict) {
      return {
        ok: false,
        status: 409,
        reason: "booked",
        error: `"${item.title}" is already booked on ${cleanDate}. Please select another available date.`,
      };
    }
  }

  return { ok: true, supported: true, date: cleanDate };
}

/**
 * Authoritative validation check before creating or confirming a Music & Singers booking.
 * Rejects past dates, vendor-marked busy dates, and already-booked dates.
 */
export async function assertMusicSingerDateAvailable(
  itemOrId,
  eventDate,
  { excludeBookingId = null, requireDate = true } = {}
) {
  let item = itemOrId;
  if (!item || typeof item === "string" || !item.category || typeof item.category === "string") {
    const id = item?._id || itemOrId;
    item = await Item.findById(id)
      .select("title category unavailableDates bookedDates active")
      .populate("category", "name slug")
      .lean();
  }

  if (!item) {
    return { ok: false, status: 404, error: "Service not found." };
  }

  if (!isMusicSingerItem(item)) {
    return { ok: true, supported: false };
  }

  return assertItemDateAvailable(item, eventDate, { excludeBookingId, requireDate });
}

export async function withItemDateLock(itemId, eventDate, fn) {
  if (!itemId || !eventDate) return fn();
  const lockKey = `item:date:${String(itemId)}:${String(eventDate)}`;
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

/**
 * Acquire a short per-(item, date) lock around booking/payment confirmation
 * to eliminate double-booking races between concurrent customers.
 */
export async function withMusicDateLock(itemId, eventDate, fn) {
  return withItemDateLock(itemId, eventDate, fn);
}
