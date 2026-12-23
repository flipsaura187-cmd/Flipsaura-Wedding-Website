import { dbConnect } from "../lib/db.js";
import Room from "../models/Room.js";
import Item from "../models/Item.js";
import User from "../models/User.js";
import {
  cacheGetJSON,
  cacheSetJSON,
  hashQuery,
  invalidateRoomCache,
} from "../lib/redis.js";
import { checkRoomRangeAvailability } from "../lib/roomAvailability.js";
import mongoose from "mongoose";

/**
 * List rooms:
 * - If `hotelId` / `hotel` query param is provided: Public customer list of active rooms for that hotel item.
 * - If called by logged-in vendor: Returns all rooms created by this vendor (across all their hotels).
 * - If called by admin: Returns all rooms or filters by hotel/vendor.
 */
export async function getRooms(req, res) {
  try {
    await dbConnect();

    const hotelId = req.query.hotelId || req.query.hotel;
    const vendorId = req.query.vendorId || req.query.vendor;
    const search = req.query.search || req.query.q;

    // Public customer request for a specific hotel's rooms (only cache unauthenticated requests)
    if (hotelId) {
      const isPublicRequest = !req.user;
      const cacheKey = `rooms:hotel:${hotelId}:${hashQuery(req.query)}`;
      if (isPublicRequest) {
        const cached = await cacheGetJSON(cacheKey);
        if (cached) {
          res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=120");
          res.setHeader("X-Cache", "HIT");
          return res.json({ ok: true, data: cached });
        }
      }

      const filter = { hotel: hotelId };
      // Non-admin / non-vendor / public only sees active rooms
      const isAdminOrVendor = req.user && ["admin", "vendor"].includes(String(req.user.role || "").toLowerCase());
      if (!isAdminOrVendor || req.query.activeOnly === "true") {
        filter.active = true;
      }
      if (search && search.trim()) {
        const sRegex = new RegExp(search.trim(), "i");
        filter.$or = [{ name: sRegex }, { roomType: sRegex }, { bedType: sRegex }];
      }

      const rooms = await Room.find(filter)
        .populate("hotel", "title city state images category")
        .sort({ pricePerNight: 1, createdAt: -1 })
        .lean();

      const responseData = { rooms };
      if (isPublicRequest) {
        await cacheSetJSON(cacheKey, responseData, 120);
        res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=120");
        res.setHeader("X-Cache", "MISS");
      }

      return res.json({ ok: true, data: responseData });
    }

    // Authenticated vendor or admin listing rooms
    if (req.user) {
      const userRole = String(req.user.role || "").toLowerCase();

      if (userRole === "vendor") {
        const filter = { vendor: req.user.id };
        if (search && search.trim()) {
          const sRegex = new RegExp(search.trim(), "i");
          filter.$or = [{ name: sRegex }, { roomType: sRegex }, { bedType: sRegex }];
        }
        const rooms = await Room.find(filter)
          .populate("hotel", "title city state images category")
          .sort({ createdAt: -1 })
          .lean();

        return res.json({ ok: true, data: { rooms } });
      }

      if (userRole === "admin") {
        const filter = {};
        if (vendorId) filter.vendor = vendorId;
        if (req.query.active !== undefined && req.query.active !== "all") {
          filter.active = req.query.active === "true" || req.query.active === true;
        }
        if (search && search.trim()) {
          const sRegex = new RegExp(search.trim(), "i");
          filter.$or = [{ name: sRegex }, { roomType: sRegex }, { bedType: sRegex }];
        }

        const rooms = await Room.find(filter)
          .populate("hotel", "title city state images category")
          .populate("vendor", "name email vendorProfile.businessName")
          .sort({ createdAt: -1 })
          .lean();

        return res.json({ ok: true, data: { rooms } });
      }
    }

    return res.status(400).json({
      ok: false,
      error: "Please provide hotelId query parameter or authenticate as a vendor/admin.",
    });
  } catch (error) {
    console.error("getRooms error:", error);
    return res.status(500).json({ ok: false, error: error.message || "Failed to fetch rooms" });
  }
}

/**
 * Check live date-range availability & dynamic night-based pricing for a hotel room.
 * GET /api/rooms/:id/availability?checkIn=YYYY-MM-DD&checkOut=YYYY-MM-DD
 */
export async function getRoomAvailability(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(String(id || ""))) {
      return res.status(400).json({ ok: false, error: "Invalid room ID" });
    }

    await dbConnect();
    const checkIn = String(req.query.checkIn || req.query.date || "").trim();
    const checkOut = String(req.query.checkOut || req.query.endDate || "").trim();
    const excludeBookingId = req.query.excludeBookingId || null;

    const result = await checkRoomRangeAvailability({
      roomId: id,
      checkIn,
      checkOut,
      excludeBookingId,
      userId: req.user?.id || null,
      requireCheckOut: false,
      allowSingleNightFallback: Boolean(checkIn && !checkOut),
    });

    if (result.status === 404) {
      return res.status(404).json({ ok: false, error: result.error });
    }
    if (result.status === 400 && !result.room) {
      return res.status(400).json({ ok: false, error: result.error });
    }

    res.setHeader("Cache-Control", "no-store");
    return res.json({
      ok: true,
      data: {
        roomId: String(result.room?._id || id),
        hotelId: result.hotel?._id ? String(result.hotel._id) : null,
        roomName: result.room?.name || "",
        checkIn: result.checkIn || checkIn,
        checkOut: result.checkOut || checkOut,
        nights: result.nights || 0,
        perNightPrice: result.perNightPrice ?? Number(result.room?.pricePerNight || 0),
        totalPrice: result.totalPrice || 0,
        available: Boolean(result.available),
        remainingRooms: result.remainingRooms ?? 0,
        totalRooms: result.totalRooms ?? 0,
        busyDates: result.busyDates || [],
        bookedDates: result.bookedOutDates || [],
        unavailableDates: result.unavailableDates || [],
        unavailableNights: result.unavailableNights || [],
        today: result.today || "",
        error: result.available ? "" : result.error || "",
      },
    });
  } catch (error) {
    console.error("getRoomAvailability error:", error);
    return res.status(500).json({ ok: false, error: error.message || "Failed to check room availability" });
  }
}

/**
 * Get a single room by ID
 */
export async function getRoom(req, res) {
  try {
    const { id } = req.params;
    const isPublicRequest = !req.user;
    const cacheKey = `room:detail:${id}`;
    if (isPublicRequest) {
      const cached = await cacheGetJSON(cacheKey);
      if (cached) {
        res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=120");
        res.setHeader("X-Cache", "HIT");
        return res.json({ ok: true, data: cached });
      }
    }

    await dbConnect();
    const room = await Room.findById(id)
      .populate("hotel", "title city state images category vendor")
      .lean();

    if (!room) {
      return res.status(404).json({ ok: false, error: "Room not found" });
    }

    const responseData = { room };
    if (isPublicRequest) {
      await cacheSetJSON(cacheKey, responseData, 180);
      res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=120");
      res.setHeader("X-Cache", "MISS");
    }

    return res.json({ ok: true, data: responseData });
  } catch (error) {
    console.error("getRoom error:", error);
    return res.status(500).json({ ok: false, error: error.message || "Failed to fetch room" });
  }
}

/**
 * Create a new room for a hotel (Vendor or Admin)
 */
export async function createRoom(req, res) {
  try {
    await dbConnect();

    if (!req.user) {
      return res.status(401).json({ ok: false, error: "Unauthorized" });
    }

    const {
      hotel: hotelId,
      name,
      roomType = "Deluxe Room",
      pricePerNight,
      availableRooms = 1,
      maxGuests = 2,
      bedType = "Double Bed",
      numberOfBeds = 1,
      roomSize = "",
      cancellationPolicy = "Free Cancellation Till Check-in",
      facilities = [],
      description = "",
      images = [],
      active = true,
    } = req.body;

    if (!hotelId) {
      return res.status(400).json({ ok: false, error: "Hotel is required" });
    }
    if (!name || !name.trim()) {
      return res.status(400).json({ ok: false, error: "Room name is required" });
    }
    if (pricePerNight === undefined || pricePerNight === null || Number(pricePerNight) < 0) {
      return res.status(400).json({ ok: false, error: "Valid price per night is required" });
    }

    // Verify hotel exists
    const hotel = await Item.findById(hotelId);
    if (!hotel) {
      return res.status(404).json({ ok: false, error: "Selected hotel listing not found" });
    }

    // Strict ownership check: vendor can only add rooms to their own hotel
    const isAdmin = String(req.user.role || "").toLowerCase() === "admin";
    const hotelVendorId = String(hotel.vendor?._id || hotel.vendor || "");
    if (!isAdmin && hotelVendorId !== String(req.user.id)) {
      return res.status(403).json({
        ok: false,
        error: "Forbidden: You can only add rooms to your own hotel listing.",
      });
    }

    // Clean facilities & images array
    const cleanFacilities = Array.isArray(facilities)
      ? facilities.map((f) => String(f).trim()).filter(Boolean)
      : typeof facilities === "string"
      ? facilities.split(",").map((f) => f.trim()).filter(Boolean)
      : [];

    const cleanImages = Array.isArray(images)
      ? images.map((img) => String(img).trim()).filter(Boolean)
      : typeof images === "string" && images.trim()
      ? [images.trim()]
      : [];

    const room = await Room.create({
      hotel: hotel._id,
      vendor: hotel.vendor || req.user.id,
      name: name.trim(),
      roomType: roomType ? roomType.trim() : "Deluxe Room",
      pricePerNight: Number(pricePerNight),
      availableRooms: Math.max(0, Number(availableRooms) || 1),
      maxGuests: Math.max(1, Number(maxGuests) || 2),
      bedType: bedType ? bedType.trim() : "Double Bed",
      numberOfBeds: Math.max(1, Number(numberOfBeds) || 1),
      roomSize: roomSize ? roomSize.trim() : "",
      cancellationPolicy: cancellationPolicy ? cancellationPolicy.trim() : "Free Cancellation Till Check-in",
      facilities: cleanFacilities,
      description: description ? description.trim() : "",
      images: cleanImages,
      active: active !== undefined ? Boolean(active) : true,
    });

    // Optionally update hotel's base price if room price is lower or hotel price is 0
    const roomPriceNum = Number(pricePerNight);
    if (roomPriceNum > 0 && (!hotel.price || hotel.price <= 0 || roomPriceNum < hotel.price)) {
      hotel.price = roomPriceNum;
      await hotel.save();
    }

    const populatedRoom = await Room.findById(room._id)
      .populate("hotel", "title city state images category")
      .lean();

    await invalidateRoomCache(room._id, hotel._id);

    return res.status(201).json({
      ok: true,
      message: "Room created successfully.",
      data: { room: populatedRoom },
    });
  } catch (error) {
    console.error("createRoom error:", error);
    return res.status(500).json({ ok: false, error: error.message || "Failed to create room" });
  }
}

/**
 * Update an existing room (Vendor or Admin)
 */
export async function updateRoom(req, res) {
  try {
    await dbConnect();

    if (!req.user) {
      return res.status(401).json({ ok: false, error: "Unauthorized" });
    }

    const room = await Room.findById(req.params.id);
    if (!room) {
      return res.status(404).json({ ok: false, error: "Room not found" });
    }

    const isAdmin = String(req.user.role || "").toLowerCase() === "admin";
    const roomVendorId = String(room.vendor?._id || room.vendor || "");
    if (!isAdmin && roomVendorId !== String(req.user.id)) {
      return res.status(403).json({
        ok: false,
        error: "Forbidden: You do not have permission to edit this room.",
      });
    }

    const {
      hotel: hotelId,
      name,
      roomType,
      pricePerNight,
      availableRooms,
      maxGuests,
      bedType,
      numberOfBeds,
      roomSize,
      cancellationPolicy,
      facilities,
      description,
      images,
      active,
    } = req.body;

    // If changing hotel, verify ownership of the new hotel
    if (hotelId && String(hotelId) !== String(room.hotel)) {
      const newHotel = await Item.findById(hotelId);
      if (!newHotel) {
        return res.status(404).json({ ok: false, error: "New hotel listing not found" });
      }
      const newHotelVendorId = String(newHotel.vendor?._id || newHotel.vendor || "");
      if (!isAdmin && newHotelVendorId !== String(req.user.id)) {
        return res.status(403).json({
          ok: false,
          error: "Forbidden: You can only assign rooms to your own hotel.",
        });
      }
      room.hotel = newHotel._id;
      room.vendor = newHotel.vendor?._id || newHotel.vendor || req.user.id;
    }

    if (name !== undefined) room.name = name.trim();
    if (roomType !== undefined) room.roomType = roomType.trim();
    if (pricePerNight !== undefined) room.pricePerNight = Math.max(0, Number(pricePerNight));
    if (availableRooms !== undefined) room.availableRooms = Math.max(0, Number(availableRooms));
    if (maxGuests !== undefined) room.maxGuests = Math.max(1, Number(maxGuests));
    if (bedType !== undefined) room.bedType = bedType.trim();
    if (numberOfBeds !== undefined) room.numberOfBeds = Math.max(1, Number(numberOfBeds));
    if (roomSize !== undefined) room.roomSize = roomSize.trim();
    if (cancellationPolicy !== undefined) room.cancellationPolicy = cancellationPolicy.trim();
    if (description !== undefined) room.description = description.trim();
    if (active !== undefined) room.active = Boolean(active);

    if (facilities !== undefined) {
      room.facilities = Array.isArray(facilities)
        ? facilities.map((f) => String(f).trim()).filter(Boolean)
        : typeof facilities === "string"
        ? facilities.split(",").map((f) => f.trim()).filter(Boolean)
        : [];
    }

    if (images !== undefined) {
      room.images = Array.isArray(images)
        ? images.map((img) => String(img).trim()).filter(Boolean)
        : typeof images === "string" && images.trim()
        ? [images.trim()]
        : [];
    }

    await room.save();

    // Check if hotel lowest price needs update
    if (room.pricePerNight > 0) {
      const lowestRoom = await Room.findOne({ hotel: room.hotel, active: true }).sort({ pricePerNight: 1 }).lean();
      if (lowestRoom && lowestRoom.pricePerNight > 0) {
        await Item.findByIdAndUpdate(room.hotel, { price: lowestRoom.pricePerNight });
      }
    }

    const updated = await Room.findById(room._id)
      .populate("hotel", "title city state images category")
      .lean();

    await invalidateRoomCache(room._id, room.hotel);

    return res.json({
      ok: true,
      message: "Room updated successfully.",
      data: { room: updated },
    });
  } catch (error) {
    console.error("updateRoom error:", error);
    return res.status(500).json({ ok: false, error: error.message || "Failed to update room" });
  }
}

/**
 * Delete a room (Vendor or Admin)
 */
export async function deleteRoom(req, res) {
  try {
    await dbConnect();

    if (!req.user) {
      return res.status(401).json({ ok: false, error: "Unauthorized" });
    }

    const room = await Room.findById(req.params.id);
    if (!room) {
      return res.status(404).json({ ok: false, error: "Room not found" });
    }

    const isAdmin = String(req.user.role || "").toLowerCase() === "admin";
    const roomVendorId = String(room.vendor?._id || room.vendor || "");
    if (!isAdmin && roomVendorId !== String(req.user.id)) {
      return res.status(403).json({
        ok: false,
        error: "Forbidden: You do not have permission to delete this room.",
      });
    }

    await room.deleteOne();

    await invalidateRoomCache(req.params.id, room.hotel);

    return res.json({
      ok: true,
      message: "Room deleted successfully.",
      data: { deleted: true },
    });
  } catch (error) {
    console.error("deleteRoom error:", error);
    return res.status(500).json({ ok: false, error: error.message || "Failed to delete room" });
  }
}
