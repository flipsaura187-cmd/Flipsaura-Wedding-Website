import mongoose from "mongoose";
import { dbConnect } from "../lib/db.js";
import BookingEnquiry from "../models/BookingEnquiry.js";
import Item from "../models/Item.js";
import { getCurrentUser } from "../middleware/auth.js";
import {
  AI_GUEST_COOKIE_NAME,
  hashIdentifier,
  verifySignedGuestSessionToken,
} from "../lib/aiPromptGuard.js";

function sanitizeEnquiryText(val, maxLen = 200) {
  return String(val ?? "")
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

/**
 * Public: Customer submits a booking enquiry for a venue or service
 */
export async function createBookingEnquiry(req, res) {
  try {
    await dbConnect();
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const {
      item: itemId,
      customerName,
      customerPhone,
      customerEmail = "",
      eventDate = "",
      guestCount = 0,
      selectedPackage = "",
      selectedServices = [],
      notes = "",
      source = "web",
    } = body;

    if (!itemId) {
      return res.status(400).json({ ok: false, error: "Venue / Item ID is required" });
    }
    if (!mongoose.Types.ObjectId.isValid(String(itemId))) {
      return res.status(400).json({ ok: false, error: "Invalid Venue / Item ID" });
    }

    const cleanName = sanitizeEnquiryText(customerName, 120);
    const cleanPhone = sanitizeEnquiryText(customerPhone, 24);
    const cleanEmail = sanitizeEnquiryText(customerEmail, 160).toLowerCase();
    const cleanDate = sanitizeEnquiryText(eventDate, 40);
    const cleanPkg = sanitizeEnquiryText(selectedPackage, 120);
    const cleanNotes = sanitizeEnquiryText(notes, 2000);
    const cleanServices = Array.isArray(selectedServices)
      ? selectedServices
          .map((s) => sanitizeEnquiryText(s, 120))
          .filter(Boolean)
          .slice(0, 30)
      : [];
    const safeGuests = Math.min(100000, Math.max(0, Math.round(Number(guestCount) || 0)));

    if (!cleanName) {
      return res.status(400).json({ ok: false, error: "Your name is required" });
    }
    if (!cleanPhone) {
      return res.status(400).json({ ok: false, error: "Valid phone number is required" });
    }

    const item = await Item.findById(itemId);
    if (!item) {
      return res.status(404).json({ ok: false, error: "Selected venue/service not found" });
    }

    // Check if event date is available
    if (cleanDate && item.unavailableDates && item.unavailableDates.includes(cleanDate)) {
      return res.status(400).json({
        ok: false,
        error: `Sorry, this venue is marked unavailable on ${cleanDate}. Please choose another date or contact support.`,
      });
    }

    const normalizedSource = source === "ai_chatbox" ? "ai_chatbox" : "web";
    let aiSessionHash = "";
    if (normalizedSource === "ai_chatbox") {
      try {
        const user = await getCurrentUser(req);
        if (user?.id) {
          aiSessionHash = hashIdentifier(`u:${String(user.id)}`);
        } else {
          const rawGuestTok =
            req.cookies?.[AI_GUEST_COOKIE_NAME] ||
            req.headers["x-ai-session-token"] ||
            "";
          const verifiedGuestId = verifySignedGuestSessionToken(String(rawGuestTok || "").trim());
          if (verifiedGuestId) {
            aiSessionHash = hashIdentifier(`g:${verifiedGuestId}`);
          }
        }
      } catch {
        aiSessionHash = "";
      }
    }

    const enquiry = await BookingEnquiry.create({
      item: item._id,
      customerName: cleanName,
      customerPhone: cleanPhone,
      customerEmail: cleanEmail,
      eventDate: cleanDate,
      guestCount: safeGuests,
      selectedPackage: cleanPkg,
      selectedServices: cleanServices,
      notes: cleanNotes,
      status: "pending",
      source: normalizedSource,
      aiSessionHash,
    });

    return res.status(201).json({
      ok: true,
      message: "Your booking enquiry has been submitted successfully! The team will contact you shortly.",
      data: enquiry,
    });
  } catch (error) {
    console.error("createBookingEnquiry error:", error);
    return res.status(500).json({ ok: false, error: error.message || "Failed to submit enquiry" });
  }
}

/**
 * Admin: Get list of all booking enquiries with filter by status or item
 */
export async function getAdminEnquiries(req, res) {
  try {
    await dbConnect();
    const { status, itemId, search } = req.query;

    const filter = {};
    if (status && status !== "all") {
      filter.status = status;
    }
    if (itemId) {
      filter.item = itemId;
    }

    if (search && search.trim()) {
      const sRegex = new RegExp(search.trim(), "i");
      filter.$or = [
        { customerName: sRegex },
        { customerPhone: sRegex },
        { customerEmail: sRegex },
        { notes: sRegex },
      ];
    }

    const enquiries = await BookingEnquiry.find(filter)
      .populate("item", "title city images contactPhone rentalPrice price")
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      ok: true,
      data: {
        enquiries,
        total: enquiries.length,
      },
    });
  } catch (error) {
    console.error("getAdminEnquiries error:", error);
    return res.status(500).json({ ok: false, error: error.message || "Failed to fetch enquiries" });
  }
}

/**
 * Admin: Update enquiry status or notes (e.g. mark confirmed, contacted, cancelled)
 */
export async function updateAdminEnquiryStatus(req, res) {
  try {
    await dbConnect();
    const { id } = req.params;
    const { status, adminNotes } = req.body;

    const enquiry = await BookingEnquiry.findById(id).populate("item");
    if (!enquiry) {
      return res.status(404).json({ ok: false, error: "Enquiry not found" });
    }

    if (status) {
      enquiry.status = status;
    }
    if (adminNotes !== undefined) {
      enquiry.adminNotes = adminNotes.trim();
    }

    await enquiry.save();

    // If confirmed and there is an eventDate, add to item's unavailableDates if not already present
    if (status === "confirmed" && enquiry.eventDate && enquiry.item) {
      const item = await Item.findById(enquiry.item._id);
      if (item) {
        if (!item.unavailableDates) item.unavailableDates = [];
        if (!item.unavailableDates.includes(enquiry.eventDate)) {
          item.unavailableDates.push(enquiry.eventDate);
          await item.save();
        }
      }
    }

    return res.json({
      ok: true,
      message: "Enquiry status updated successfully",
      data: enquiry,
    });
  } catch (error) {
    console.error("updateAdminEnquiryStatus error:", error);
    return res.status(500).json({ ok: false, error: error.message || "Failed to update enquiry" });
  }
}

