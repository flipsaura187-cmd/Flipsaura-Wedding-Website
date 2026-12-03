import { z } from "zod";
import { dbConnect } from "../lib/db.js";
import Invitation from "../models/Invitation.js";
import InvitationPackage from "../models/InvitationPackage.js";
import InvitationRsvp from "../models/InvitationRsvp.js";
import InvitationWish from "../models/InvitationWish.js";
import {
  isValidObjectId,
  normalizeSlug,
  sanitizePlainText,
  validateSlugFormat,
} from "../lib/invitationUtils.js";

const SubmitRsvpSchema = z
  .object({
    guestName: z.string().trim().min(2, "Please enter your name").max(80),
    attendance: z.enum(["attending", "declined", "maybe"]),
    partySize: z.coerce.number().int().min(1).max(15).optional(),
    contactPhone: z.string().trim().max(30).optional(),
    contactEmail: z
      .string()
      .trim()
      .max(120)
      .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Invalid email address")
      .optional(),
    note: z.string().trim().max(300).optional(),
  })
  .strict();

const SubmitWishSchema = z
  .object({
    guestName: z.string().trim().min(2, "Please enter your name").max(80),
    relationship: z.string().trim().max(60).optional(),
    message: z.string().trim().min(3, "Please enter your wedding wish").max(500),
  })
  .strict();

async function loadPublishedLuxuryInvitationBySlug(rawSlug) {
  const slug = normalizeSlug(rawSlug || "");
  const slugCheck = validateSlugFormat(slug);
  if (!slugCheck.valid) {
    return { status: 404, error: "Invitation not found" };
  }

  await dbConnect();
  const invitation = await Invitation.findOne({
    slug: slugCheck.slug,
    status: "PUBLISHED",
  }).lean();

  if (!invitation) {
    return { status: 404, error: "Invitation not found" };
  }

  if (invitation.paidPackageCode !== "luxury") {
    return {
      status: 403,
      error: "Guest RSVP and Wishes are available exclusively on published Luxury invitations",
    };
  }

  const pkg = await InvitationPackage.findOne({ code: "luxury", active: true }).lean();
  if (!pkg?.limits) {
    return { status: 500, error: "Luxury package configuration unavailable" };
  }

  return { invitation, pkg };
}

export async function submitPublicInvitationRsvp(req, res) {
  try {
    const resolved = await loadPublishedLuxuryInvitationBySlug(req.params.slug);
    if (resolved.error) {
      return res.status(resolved.status).json({ ok: false, error: resolved.error });
    }

    const { invitation, pkg } = resolved;
    if (!pkg.limits.allowRsvp || !invitation.content?.rsvpEnabled) {
      return res.status(403).json({
        ok: false,
        error: "Guest RSVP is not enabled for this invitation",
      });
    }

    const parsed = SubmitRsvpSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid RSVP submission",
      });
    }

    const cleanName = sanitizePlainText(parsed.data.guestName, 80);
    if (cleanName.length < 2) {
      return res.status(400).json({ ok: false, error: "Please enter a valid guest name" });
    }

    const attendance = parsed.data.attendance;
    const partySize = attendance === "declined" ? 0 : parsed.data.partySize || 1;

    const rsvpDoc = await InvitationRsvp.create({
      invitation: invitation._id,
      guestName: cleanName,
      attendance,
      partySize,
      contactPhone: sanitizePlainText(parsed.data.contactPhone || "", 30),
      contactEmail: sanitizePlainText(parsed.data.contactEmail || "", 120).toLowerCase(),
      note: sanitizePlainText(parsed.data.note || "", 300),
    });

    // Public response omits personal contactPhone/contactEmail/note and other guests' records
    return res.status(201).json({
      ok: true,
      data: {
        rsvp: {
          id: String(rsvpDoc._id),
          guestName: rsvpDoc.guestName,
          attendance: rsvpDoc.attendance,
          partySize: rsvpDoc.partySize,
          createdAt: rsvpDoc.createdAt,
        },
      },
    });
  } catch (err) {
    console.error("[Invitations] submitPublicInvitationRsvp error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to record RSVP" });
  }
}

export async function listPublicInvitationWishes(req, res) {
  try {
    const resolved = await loadPublishedLuxuryInvitationBySlug(req.params.slug);
    if (resolved.error) {
      return res.status(resolved.status).json({ ok: false, error: resolved.error });
    }

    const { invitation, pkg } = resolved;
    if (!pkg.limits.allowGuestWishes || !invitation.content?.guestWishesEnabled) {
      return res.status(403).json({
        ok: false,
        error: "Guest Wishes wall is not enabled for this invitation",
      });
    }

    const wishes = await InvitationWish.find({ invitation: invitation._id })
      .sort({ createdAt: -1 })
      .limit(100)
      .select("guestName relationship message createdAt")
      .lean();

    return res.json({
      ok: true,
      data: {
        wishes: wishes.map((w) => ({
          id: String(w._id),
          guestName: w.guestName,
          relationship: w.relationship || "",
          message: w.message,
          createdAt: w.createdAt,
        })),
      },
    });
  } catch (err) {
    console.error("[Invitations] listPublicInvitationWishes error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to load guest wishes" });
  }
}

export async function submitPublicInvitationWish(req, res) {
  try {
    const resolved = await loadPublishedLuxuryInvitationBySlug(req.params.slug);
    if (resolved.error) {
      return res.status(resolved.status).json({ ok: false, error: resolved.error });
    }

    const { invitation, pkg } = resolved;
    if (!pkg.limits.allowGuestWishes || !invitation.content?.guestWishesEnabled) {
      return res.status(403).json({
        ok: false,
        error: "Guest Wishes wall is not enabled for this invitation",
      });
    }

    const parsed = SubmitWishSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid wish submission",
      });
    }

    const cleanName = sanitizePlainText(parsed.data.guestName, 80);
    const cleanMsg = sanitizePlainText(parsed.data.message, 500);
    if (cleanName.length < 2 || cleanMsg.length < 3) {
      return res.status(400).json({
        ok: false,
        error: "Please enter a valid name and wedding blessing message",
      });
    }

    const wishDoc = await InvitationWish.create({
      invitation: invitation._id,
      guestName: cleanName,
      relationship: sanitizePlainText(parsed.data.relationship || "", 60),
      message: cleanMsg,
    });

    return res.status(201).json({
      ok: true,
      data: {
        wish: {
          id: String(wishDoc._id),
          guestName: wishDoc.guestName,
          relationship: wishDoc.relationship || "",
          message: wishDoc.message,
          createdAt: wishDoc.createdAt,
        },
      },
    });
  } catch (err) {
    console.error("[Invitations] submitPublicInvitationWish error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to submit guest wish" });
  }
}

async function loadOwnedLuxuryInvitation(id, userId) {
  if (!isValidObjectId(id)) {
    return { status: 400, error: "Invalid invitation ID" };
  }

  await dbConnect();
  const invitation = await Invitation.findById(id).lean();
  if (!invitation) {
    return { status: 404, error: "Invitation not found" };
  }
  if (String(invitation.owner) !== String(userId)) {
    return { status: 403, error: "Forbidden" };
  }

  const tier =
    invitation.status === "PUBLISHED"
      ? invitation.paidPackageCode
      : invitation.paidPackageCode || invitation.selectedPackageCode;

  if (tier !== "luxury") {
    return {
      status: 403,
      error: "Guest RSVP and Wishes management requires the Luxury package",
    };
  }

  return { invitation };
}

export async function getOwnerInvitationResponses(req, res) {
  try {
    const owned = await loadOwnedLuxuryInvitation(req.params.id, req.user.id);
    if (owned.error) {
      return res.status(owned.status).json({ ok: false, error: owned.error });
    }

    const { invitation } = owned;
    const [rsvps, wishes] = await Promise.all([
      InvitationRsvp.find({ invitation: invitation._id })
        .sort({ createdAt: -1 })
        .limit(500)
        .lean(),
      InvitationWish.find({ invitation: invitation._id })
        .sort({ createdAt: -1 })
        .limit(500)
        .lean(),
    ]);

    const summary = {
      totalResponses: rsvps.length,
      attendingCount: rsvps.filter((r) => r.attendance === "attending").length,
      maybeCount: rsvps.filter((r) => r.attendance === "maybe").length,
      declinedCount: rsvps.filter((r) => r.attendance === "declined").length,
      totalAttendingGuests: rsvps
        .filter((r) => r.attendance === "attending")
        .reduce((acc, r) => acc + Number(r.partySize || 0), 0),
      wishesCount: wishes.length,
    };

    return res.json({
      ok: true,
      data: {
        summary,
        rsvps: rsvps.map((r) => ({
          id: String(r._id),
          guestName: r.guestName,
          attendance: r.attendance,
          partySize: r.partySize,
          contactPhone: r.contactPhone || "",
          contactEmail: r.contactEmail || "",
          note: r.note || "",
          createdAt: r.createdAt,
        })),
        wishes: wishes.map((w) => ({
          id: String(w._id),
          guestName: w.guestName,
          relationship: w.relationship || "",
          message: w.message,
          createdAt: w.createdAt,
        })),
      },
    });
  } catch (err) {
    console.error("[Invitations] getOwnerInvitationResponses error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to load invitation responses" });
  }
}

export async function deleteOwnerInvitationRsvp(req, res) {
  try {
    if (!isValidObjectId(req.params.rsvpId)) {
      return res.status(400).json({ ok: false, error: "Invalid RSVP ID" });
    }
    const owned = await loadOwnedLuxuryInvitation(req.params.id, req.user.id);
    if (owned.error) {
      return res.status(owned.status).json({ ok: false, error: owned.error });
    }

    const result = await InvitationRsvp.deleteOne({
      _id: req.params.rsvpId,
      invitation: owned.invitation._id,
    });
    if (result.deletedCount === 0) {
      return res.status(404).json({ ok: false, error: "RSVP entry not found" });
    }
    return res.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error("[Invitations] deleteOwnerInvitationRsvp error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to remove RSVP entry" });
  }
}

export async function deleteOwnerInvitationWish(req, res) {
  try {
    if (!isValidObjectId(req.params.wishId)) {
      return res.status(400).json({ ok: false, error: "Invalid wish ID" });
    }
    const owned = await loadOwnedLuxuryInvitation(req.params.id, req.user.id);
    if (owned.error) {
      return res.status(owned.status).json({ ok: false, error: owned.error });
    }

    const result = await InvitationWish.deleteOne({
      _id: req.params.wishId,
      invitation: owned.invitation._id,
    });
    if (result.deletedCount === 0) {
      return res.status(404).json({ ok: false, error: "Guest wish not found" });
    }
    return res.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error("[Invitations] deleteOwnerInvitationWish error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to remove guest wish" });
  }
}
