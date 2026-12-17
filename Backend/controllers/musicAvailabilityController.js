import { z } from "zod";
import { dbConnect } from "../lib/db.js";
import Item from "../models/Item.js";
import User from "../models/User.js";
import { getCurrentUser } from "../middleware/auth.js";
import { invalidateItemCache } from "../lib/redis.js";
import {
  getItemScheduleData,
  getMusicItemAvailabilityData,
  getTodayIsoDate,
  isDateInPastIst,
  isMusicSingerItem,
  isValidIsoDateStr,
  normalizeUniqueDates,
} from "../lib/musicAvailability.js";

const UpdateAvailabilitySchema = z
  .object({
    busyDates: z.array(z.string()).max(1000).optional(),
    updates: z
      .array(
        z.object({
          date: z.string(),
          status: z.enum(["available", "busy"]),
        })
      )
      .max(400)
      .optional(),
    date: z.string().optional(),
    status: z.enum(["available", "busy"]).optional(),
  })
  .strict();

async function checkItemWriteAuthorization(req, item) {
  const role = String(req.user?.role || "").toLowerCase();
  if (role === "admin") return { ok: true };

  if (role === "vendor") {
    const dbUser = await User.findById(req.user.id).lean();
    const cleanPhone = (dbUser?.phone || "").replace(/\D/g, "").slice(-10);
    const hasLinkedItems =
      cleanPhone.length >= 10
        ? await Item.exists({ contactPhone: new RegExp(cleanPhone + "$") })
        : false;
    const isApproved = Boolean(
      (dbUser?.vendorProfile?.approved &&
        dbUser?.vendorProfile?.verificationStatus === "approved") ||
        hasLinkedItems
    );
    if (!isApproved) {
      return {
        ok: false,
        status: 403,
        error:
          "Vendor account is not approved yet. Availability management unlocks once verified.",
      };
    }
  }

  const userPhone = (req.user?.phone || "").replace(/\D/g, "").slice(-10);
  const itemPhone = (item.contactPhone || "").replace(/\D/g, "").slice(-10);
  const isOwner =
    String(item.vendor?._id || item.vendor || "") === String(req.user?.id) ||
    (userPhone.length >= 10 && itemPhone === userPhone);

  if (!isOwner) {
    return {
      ok: false,
      status: 403,
      error: "You are not authorized to update this listing's schedule.",
    };
  }
  return { ok: true };
}

async function handleGetAvailability(req, res, { musicOnly = false } = {}) {
  try {
    await dbConnect();
    const viewer = await getCurrentUser(req);
    const data = musicOnly
      ? await getMusicItemAvailabilityData(req.params.id)
      : await getItemScheduleData(req.params.id);

    if (!data.ok) {
      return res.status(data.status || 404).json({ ok: false, error: data.error });
    }
    if (!data.supported) {
      return res.json({
        ok: true,
        data: {
          supported: false,
          busyDates: [],
          bookedDates: [],
          unavailableDates: [],
          today: getTodayIsoDate(),
        },
      });
    }

    const viewerRole = String(viewer?.role || "").toLowerCase();
    const viewerIsOwnerOrAdmin = Boolean(
      viewer &&
        (viewerRole === "admin" ||
          String(data.item.vendor || "") === String(viewer.id))
    );

    const payload = {
      supported: true,
      itemId: String(data.item._id),
      title: data.item.title,
      busyDates: data.busyDates,
      bookedDates: data.bookedDates,
      unavailableDates: data.unavailableDates,
      today: getTodayIsoDate(),
    };

    if (viewerIsOwnerOrAdmin) {
      payload.bookedSummary = (data.activeBookings || []).map((b) => ({
        date: b.eventDate,
        status: b.status,
        packageName: b.packageName || "",
      }));
    }

    res.setHeader("Cache-Control", "no-store");
    return res.json({ ok: true, data: payload });
  } catch (err) {
    console.error("getAvailability error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load availability schedule." });
  }
}

async function handleUpdateAvailability(req, res, { musicOnly = false } = {}) {
  try {
    if (!req.user) {
      return res.status(401).json({ ok: false, error: "Unauthorized" });
    }

    const parsed = UpdateAvailabilitySchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues?.[0]?.message || "Invalid schedule payload.",
      });
    }

    await dbConnect();
    const item = await Item.findById(req.params.id).populate("category", "name slug");
    if (!item) {
      return res.status(404).json({ ok: false, error: "Service not found." });
    }

    if (musicOnly && !isMusicSingerItem(item)) {
      return res.status(400).json({
        ok: false,
        error: "Calendar availability scheduling is exclusively enabled for Music & Singers listings.",
      });
    }

    const authCheck = await checkItemWriteAuthorization(req, item);
    if (!authCheck.ok) {
      return res.status(authCheck.status || 403).json({ ok: false, error: authCheck.error });
    }

    const liveData = await getItemScheduleData(item);
    const bookedSet = new Set(liveData.bookedDates || []);
    let nextBusySet = new Set(normalizeUniqueDates(item.unavailableDates));

    const { busyDates, updates, date, status } = parsed.data;

    if (Array.isArray(busyDates)) {
      nextBusySet = new Set();
      for (const d of busyDates) {
        const clean = String(d || "").trim();
        if (!isValidIsoDateStr(clean)) {
          return res.status(400).json({ ok: false, error: `Invalid date format: "${clean}". Use YYYY-MM-DD.` });
        }
        if (!isDateInPastIst(clean) && !bookedSet.has(clean)) {
          nextBusySet.add(clean);
        }
      }
    } else {
      const changeList = Array.isArray(updates)
        ? updates
        : date && status
        ? [{ date, status }]
        : null;

      if (!changeList || changeList.length === 0) {
        return res.status(400).json({
          ok: false,
          error: "Provide busyDates array or date updates to save availability.",
        });
      }

      for (const entry of changeList) {
        const clean = String(entry.date || "").trim();
        if (!isValidIsoDateStr(clean)) {
          return res.status(400).json({ ok: false, error: `Invalid date format: "${clean}". Use YYYY-MM-DD.` });
        }
        if (isDateInPastIst(clean)) {
          return res.status(400).json({ ok: false, error: `Past date ${clean} cannot be edited.` });
        }
        if (bookedSet.has(clean) && entry.status === "available") {
          return res.status(409).json({
            ok: false,
            error: `Date ${clean} has an active confirmed booking and cannot be marked available unless that booking is cancelled.`,
          });
        }
        if (entry.status === "busy") {
          if (!bookedSet.has(clean)) nextBusySet.add(clean);
        } else {
          nextBusySet.delete(clean);
        }
      }
    }

    const today = getTodayIsoDate();
    const cleanedBusyDates = Array.from(nextBusySet)
      .filter((d) => d >= today && !bookedSet.has(d))
      .sort();

    item.unavailableDates = cleanedBusyDates;
    item.bookedDates = liveData.bookedDates || [];
    await item.save();
    await invalidateItemCache(item._id);

    const unavailableDates = normalizeUniqueDates([
      ...cleanedBusyDates,
      ...(liveData.bookedDates || []),
    ]);

    return res.json({
      ok: true,
      message: musicOnly ? "Music & Singers schedule updated successfully." : "Availability schedule updated successfully.",
      data: {
        supported: true,
        itemId: String(item._id),
        busyDates: cleanedBusyDates,
        bookedDates: liveData.bookedDates || [],
        unavailableDates,
        today,
      },
    });
  } catch (err) {
    console.error("updateAvailability error:", err);
    return res.status(500).json({ ok: false, error: "Failed to update availability schedule." });
  }
}

export async function getMusicItemAvailability(req, res) {
  return handleGetAvailability(req, res, { musicOnly: true });
}

export async function updateMusicItemAvailability(req, res) {
  return handleUpdateAvailability(req, res, { musicOnly: true });
}

/**
 * Universal schedule endpoints for ALL Item categories (Hotels, Venues, Photography,
 * Planning & Decor, Catering, Makeup, Mehndi, Pandit, Home Setup, Invites & Gifts, Music & Singers).
 */
export async function getItemSchedule(req, res) {
  return handleGetAvailability(req, res, { musicOnly: false });
}

export async function updateItemSchedule(req, res) {
  return handleUpdateAvailability(req, res, { musicOnly: false });
}
