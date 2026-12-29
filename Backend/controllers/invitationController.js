import { z } from "zod";
import { dbConnect } from "../lib/db.js";
import InvitationPackage from "../models/InvitationPackage.js";
import InvitationTemplate from "../models/InvitationTemplate.js";
import Invitation from "../models/Invitation.js";
import InvitationPayment from "../models/InvitationPayment.js";
import User from "../models/User.js";
import { createUploadSignature } from "../lib/cloudinary.js";
import { cacheGetJSON, cacheSetJSON, cacheDel } from "../lib/redis.js";
import {
  isValidObjectId,
  normalizeSlug,
  validateSlugFormat,
  sanitizeContentPayload,
  normalizeInvitationContentForRead,
  validateContentAgainstPackage,
  buildPublicInvitationPayload,
  buildPublicInvitationUrl,
  buildWhatsAppSharePayload,
  generatePreviewToken,
  isValidPreviewToken,
  sanitizeDesignPreferences,
  buildSharedPreviewPayload,
  buildPreviewSharePayload,
  buildPreviewShareUrl,
  renderOpenGraphHtml,
} from "../lib/invitationUtils.js";

const PUBLIC_CACHE_PREFIX = "invitations:public:";
const OG_CACHE_PREFIX = "invitations:og:";
const CATALOG_CACHE_TTL_SEC = 300;
const PUBLIC_CACHE_TTL_SEC = 300;
const OG_CACHE_TTL_SEC = 300;

export async function invalidatePublicInvitationCache(slug) {
  await cacheDel("invitations:showcase:published").catch(() => {});
  if (!slug) return;
  const clean = String(slug).trim().toLowerCase();
  await cacheDel(`${PUBLIC_CACHE_PREFIX}${clean}`, `${OG_CACHE_PREFIX}${clean}`).catch(() => { });
}

const DesignPreferencesSchema = z
  .object({
    primaryWine: z.string().max(16).optional(),
    accentGold: z.string().max(16).optional(),
    headingFont: z.string().max(60).optional(),
    showDressCode: z.boolean().optional(),
    showHospitality: z.boolean().optional(),
    familyDisplayOrder: z.enum(["groom-first", "bride-first"]).optional(),
    colorTheme: z.enum(["burgundy-gold", "cream-blush-botanical"]).optional(),
  })
  .strict();

const CreateDraftSchema = z
  .object({
    templateSlug: z.string().min(1).max(100).optional(),
    templateId: z.string().min(1).max(100).optional(),
    selectedPackageCode: z.enum(["basic", "premium", "luxury"]).optional(),
    slug: z.string().max(80).optional(),
    content: z.record(z.string(), z.any()).optional(),
    designPreferences: DesignPreferencesSchema.optional(),
  })
  .strict();

const UpdateInvitationSchema = z
  .object({
    templateSlug: z.string().min(1).max(100).optional(),
    selectedPackageCode: z.enum(["basic", "premium", "luxury"]).optional(),
    slug: z.string().max(80).optional(),
    content: z.record(z.string(), z.any()).optional(),
    designPreferences: DesignPreferencesSchema.optional(),
  })
  .strict();

const UploadSignatureRequestSchema = z
  .object({
    fileType: z.enum(["image/jpeg", "image/png", "image/webp"]),
    fileSizeBytes: z.number().int().min(1).max(10 * 1024 * 1024),
  })
  .strict();

const SameTierSwitchSchema = z
  .object({
    targetTemplateSlug: z.string().min(1).max(100),
  })
  .strict();

const FORBIDDEN_POST_PUBLISH_TOP_KEYS = new Set([
  "slug",
  "selectedPackageCode",
  "paidPackageCode",
  "package",
  "template",
  "templateSlug",
  "layoutKeySnapshot",
  "status",
  "owner",
  "initialPayment",
  "latestPayment",
  "publishedAt",
  "slugLockedAt",
  "previewToken",
  "previewShareEnabled",
  "publishedByAdmin",
]);

async function verifyPaidInvitationOwnership(invitation, userId) {
  if (!invitation || !userId) return false;
  if (String(invitation.owner) !== String(userId)) return false;
  const paidRecord = await InvitationPayment.findOne({
    invitation: invitation._id,
    owner: userId,
    status: "PAID",
  })
    .select("_id")
    .lean();
  return Boolean(paidRecord);
}

const FORBIDDEN_POST_PUBLISH_CONTENT_KEYS = new Set([
  "gallery",
  "coverImageUrl",
  "coverPhotoCrop",
  "bridePhoto",
  "groomPhoto",
  "venuePhoto",
  "events",
  "music",
  "openingAnimationEnabled",
  "loveStory",
  "familyDetails",
  "rsvpEnabled",
  "guestWishesEnabled",
]);

const PublishedMinorContentSchema = z
  .object({
    brideName: z.string().max(100).optional(),
    groomName: z.string().max(100).optional(),
    brideBio: z.string().max(320).optional(),
    groomBio: z.string().max(320).optional(),
    monogramInitials: z.string().max(16).optional(),
    headerBlessing: z.string().max(200).optional(),
    coverHeadline: z.string().max(160).optional(),
    coverTagline: z.string().max(60).optional(),
    sealCtaLabel: z.string().max(36).optional(),
    formalInviteLabel: z.string().max(60).optional(),
    weddingDate: z.string().max(40).optional(),
    weddingTime: z.string().max(40).optional(),
    primaryVenue: z
      .object({
        venueName: z.string().max(180).optional(),
        manualAddress: z.string().max(450).optional(),
        landmark: z.string().max(160).optional(),
        mapUrl: z.string().max(600).optional(),
      })
      .strict()
      .optional(),
    personalMessage: z.string().max(1200).optional(),
    dressCodeNote: z.string().max(240).optional(),
    specialNotes: z.string().max(500).optional(),
    thankYouNote: z.string().max(320).optional(),
  })
  .strict();

function mapTemplateSummary(tpl) {
  return {
    id: String(tpl._id),
    templateId: tpl.templateId,
    slug: tpl.slug,
    name: tpl.name,
    category: tpl.category,
    description: tpl.description,
    layoutKey: tpl.layoutKey,
    animationStyle: tpl.animationStyle,
    previewImage: tpl.previewImage,
    secondaryPreviewImage: tpl.secondaryPreviewImage || "",
    isPlaceholderPreview: Boolean(tpl.isPlaceholderPreview),
    supportedPackages: tpl.supportedPackages || [],
    minPackageCode: tpl.minPackageCode,
    designConfig: tpl.designConfig || {},
    sortOrder: tpl.sortOrder || 0,
  };
}

function mapOwnerInvitation(inv, pkgDoc = null) {
  const isPublished = inv.status === "PUBLISHED";
  return {
    id: String(inv._id),
    owner: String(inv.owner),
    templateId: String(inv.template),
    templateSlug: inv.templateSlug,
    layoutKey: inv.layoutKeySnapshot,
    design: inv.designSnapshot || {},
    selectedPackageCode: inv.selectedPackageCode,
    paidPackageCode: inv.paidPackageCode || null,
    package: pkgDoc
      ? {
        code: pkgDoc.code,
        name: pkgDoc.name,
        priceInr: pkgDoc.priceInr,
        limits: pkgDoc.limits,
      }
      : undefined,
    status: inv.status,
    watermarked: !isPublished,
    slug: inv.slug || null,
    publicUrl: isPublished && inv.slug ? buildPublicInvitationUrl(inv.slug) : null,
    previewShareUrl:
      !isPublished && inv.previewShareEnabled && inv.previewToken
        ? buildPreviewShareUrl(inv.previewToken)
        : null,
    content: normalizeInvitationContentForRead(inv.content || {}),
    publishedAt: inv.publishedAt || null,
    lastEditedAt: inv.lastEditedAt || null,
    minorEditCount: inv.minorEditCount || 0,
    viewCount: inv.viewCount || 0,
    createdAt: inv.createdAt,
    updatedAt: inv.updatedAt,
  };
}

export async function listActivePackages(req, res) {
  try {
    const cacheKey = "invitations:packages:active";
    const cached = await cacheGetJSON(cacheKey);
    if (cached) {
      res.setHeader("X-Cache", "HIT");
      return res.json({ ok: true, data: { packages: cached } });
    }

    await dbConnect();
    const packages = await InvitationPackage.find({ active: true })
      .sort({ sortOrder: 1 })
      .lean();

    await cacheSetJSON(cacheKey, packages, CATALOG_CACHE_TTL_SEC);
    res.setHeader("X-Cache", "MISS");
    return res.json({ ok: true, data: { packages } });
  } catch (err) {
    console.error("[Invitations] listActivePackages error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to load invitation packages" });
  }
}

export async function listActiveTemplates(req, res) {
  try {
    const category = req.query.category ? String(req.query.category).trim() : "";
    const packageCode = req.query.packageCode
      ? String(req.query.packageCode).trim().toLowerCase()
      : "";

    if (packageCode && !["basic", "premium", "luxury"].includes(packageCode)) {
      return res.status(400).json({ ok: false, error: "Invalid packageCode filter" });
    }

    const filter = { active: true };
    if (category) filter.category = category;
    if (packageCode) filter.supportedPackages = packageCode;

    const cacheKey = `invitations:templates:${category || "all"}:${packageCode || "all"}`;
    const cached = await cacheGetJSON(cacheKey);
    if (cached) {
      res.setHeader("X-Cache", "HIT");
      return res.json({ ok: true, data: { templates: cached } });
    }

    await dbConnect();
    const templates = await InvitationTemplate.find(filter)
      .sort({ sortOrder: 1, createdAt: 1 })
      .lean();

    const mapped = templates.map(mapTemplateSummary);
    await cacheSetJSON(cacheKey, mapped, CATALOG_CACHE_TTL_SEC);
    res.setHeader("X-Cache", "MISS");
    return res.json({ ok: true, data: { templates: mapped } });
  } catch (err) {
    console.error("[Invitations] listActiveTemplates error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to load invitation templates" });
  }
}

export async function getTemplateDetails(req, res) {
  try {
    const identifier = String(req.params.slug || "").trim();
    if (!identifier) {
      return res.status(400).json({ ok: false, error: "Template slug or id is required" });
    }

    await dbConnect();
    const query = {
      active: true,
      $or: [
        { slug: identifier.toLowerCase() },
        { templateId: identifier },
        ...(isValidObjectId(identifier) ? [{ _id: identifier }] : []),
      ],
    };

    const tpl = await InvitationTemplate.findOne(query).lean();
    if (!tpl) {
      return res.status(404).json({ ok: false, error: "Invitation template not found" });
    }

    return res.json({
      ok: true,
      data: {
        template: {
          ...mapTemplateSummary(tpl),
          sampleContent: tpl.sampleContent || {},
        },
      },
    });
  } catch (err) {
    console.error("[Invitations] getTemplateDetails error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to load template details" });
  }
}

export async function listPublicShowcaseInvitations(req, res) {
  try {
    const cacheKey = "invitations:showcase:published";
    const cached = await cacheGetJSON(cacheKey);
    if (cached) {
      res.setHeader("X-Cache", "HIT");
      return res.json({ ok: true, data: { invitations: cached } });
    }

    await dbConnect();
    const adminUsers = await User.find({ role: "admin" }).select("_id").lean();
    const adminIds = adminUsers.map((u) => u._id);

    const showcaseDocs = await Invitation.find({
      status: "PUBLISHED",
      slug: { $exists: true, $ne: "" },
      $or: [
        { showInCustomerGallery: true },
        { showInCustomerGallery: { $ne: false }, createdByAdmin: true },
        { showInCustomerGallery: { $ne: false }, initialPayment: null },
        ...(adminIds.length > 0
          ? [{ showInCustomerGallery: { $ne: false }, owner: { $in: adminIds } }]
          : []),
      ],
    })
      .select("-owner -initialPayment -latestPayment -minorEditCount")
      .populate("template", "name slug category layoutKey animationStyle previewImage")
      .sort({ publishedAt: -1, updatedAt: -1 })
      .limit(24)
      .lean();

    const mapped = showcaseDocs.map((doc) => {
      const base = buildPublicInvitationPayload(doc);
      return {
        ...base,
        templateName: doc.template?.name || doc.templateSlug,
        templateCategory: doc.template?.category || "Royal",
        animationStyle:
          doc.template?.animationStyle || doc.designSnapshot?.animationStyle || "classic",
        previewImage: doc.template?.previewImage || "",
      };
    });

    await cacheSetJSON(cacheKey, mapped, CATALOG_CACHE_TTL_SEC);
    res.setHeader("X-Cache", "MISS");
    return res.json({ ok: true, data: { invitations: mapped } });
  } catch (err) {
    console.error("[Invitations] listPublicShowcaseInvitations error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to load digital invitation showcase" });
  }
}

export async function checkSlugAvailability(req, res) {
  try {
    const rawSlug = req.query.slug ? String(req.query.slug) : "";
    const excludeId = req.query.excludeId ? String(req.query.excludeId).trim() : "";

    if (excludeId && !isValidObjectId(excludeId)) {
      return res.status(400).json({ ok: false, error: "Invalid excludeId" });
    }

    const normalized = normalizeSlug(rawSlug);
    const check = validateSlugFormat(normalized);
    if (!check.valid) {
      return res.status(400).json({
        ok: false,
        available: false,
        slug: normalized,
        error: check.reason,
      });
    }

    await dbConnect();
    const filter = { slug: check.slug };
    if (excludeId) {
      filter._id = { $ne: excludeId };
    }

    const existing = await Invitation.findOne(filter).select("_id status").lean();
    const available = !existing;

    return res.json({
      ok: true,
      data: {
        slug: check.slug,
        available,
        reason: available ? "" : "This invitation URL is already taken",
      },
    });
  } catch (err) {
    console.error("[Invitations] checkSlugAvailability error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to verify slug availability" });
  }
}

export async function createInvitationDraft(req, res) {
  try {
    const parsed = CreateDraftSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid invitation draft payload",
      });
    }

    const { templateSlug, templateId, selectedPackageCode, slug, content, designPreferences } = parsed.data;
    if (!templateSlug && !templateId) {
      return res.status(400).json({
        ok: false,
        error: "templateSlug or templateId is required",
      });
    }

    await dbConnect();

    const tpl = await InvitationTemplate.findOne({
      active: true,
      $or: [
        ...(templateSlug ? [{ slug: templateSlug.toLowerCase() }] : []),
        ...(templateId
          ? isValidObjectId(templateId)
            ? [{ _id: templateId }]
            : [{ templateId }]
          : []),
      ],
    }).lean();

    if (!tpl) {
      return res.status(404).json({ ok: false, error: "Selected template not found or inactive" });
    }

    const requestedPkgCode = selectedPackageCode || tpl.minPackageCode || "basic";
    if (!tpl.supportedPackages.includes(requestedPkgCode)) {
      return res.status(400).json({
        ok: false,
        error: `Template '${tpl.name}' requires one of: ${tpl.supportedPackages.join(", ")}`,
      });
    }

    const pkg = await InvitationPackage.findOne({ code: requestedPkgCode, active: true }).lean();
    if (!pkg) {
      return res.status(400).json({ ok: false, error: "Selected package is unavailable" });
    }

    let validSlug = undefined;
    if (slug && slug.trim()) {
      if (!pkg.limits?.allowCustomSlug) {
        return res.status(403).json({
          ok: false,
          error: "Custom personalized slugs require Premium or Luxury package",
        });
      }
      const normalized = normalizeSlug(slug);
      const slugCheck = validateSlugFormat(normalized);
      if (!slugCheck.valid) {
        return res.status(400).json({ ok: false, error: slugCheck.reason });
      }
      const existing = await Invitation.findOne({ slug: slugCheck.slug }).select("_id").lean();
      if (existing) {
        return res.status(409).json({ ok: false, error: "This invitation URL is already taken" });
      }
      validSlug = slugCheck.slug;
    }

    const defaultBase = tpl.sampleContent || {};
    const sanitized = sanitizeContentPayload(content || {}, defaultBase);
    if (!sanitized.ok) {
      return res.status(400).json({ ok: false, error: sanitized.error });
    }

    const limitCheck = validateContentAgainstPackage(sanitized.content, pkg);
    if (!limitCheck.ok) {
      return res.status(403).json({
        ok: false,
        error: limitCheck.errors[0],
        errors: limitCheck.errors,
      });
    }

    const safeDesignPrefs = sanitizeDesignPreferences(designPreferences);
    const created = await Invitation.create({
      owner: req.user.id,
      template: tpl._id,
      templateSlug: tpl.slug,
      layoutKeySnapshot: tpl.layoutKey,
      designSnapshot: {
        ...(tpl.designConfig || {}),
        animationStyle: tpl.animationStyle,
        ...(safeDesignPrefs ? { customPreferences: safeDesignPrefs } : {}),
      },
      package: pkg._id,
      selectedPackageCode: pkg.code,
      paidPackageCode: null,
      status: "DRAFT",
      ...(validSlug ? { slug: validSlug } : {}),
      content: sanitized.content,
    });

    return res.status(201).json({
      ok: true,
      data: {
        invitation: mapOwnerInvitation(created.toObject(), pkg),
      },
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ ok: false, error: "This invitation URL is already taken" });
    }
    console.error("[Invitations] createInvitationDraft error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to create invitation draft" });
  }
}

export async function listMyInvitations(req, res) {
  try {
    const statusFilter = req.query.status ? String(req.query.status).trim().toUpperCase() : "";
    if (
      statusFilter &&
      !["DRAFT", "PAYMENT_PENDING", "PUBLISHED", "ARCHIVED_BY_ADMIN"].includes(statusFilter)
    ) {
      return res.status(400).json({ ok: false, error: "Invalid status filter" });
    }

    await dbConnect();
    const query = { owner: req.user.id };
    if (statusFilter) {
      query.status = statusFilter;
    } else {
      query.status = { $ne: "ARCHIVED_BY_ADMIN" };
    }

    const invitations = await Invitation.find(query)
      .populate("package", "code name priceInr limits")
      .sort({ updatedAt: -1 })
      .lean();

    return res.json({
      ok: true,
      data: {
        invitations: invitations.map((inv) => mapOwnerInvitation(inv, inv.package || null)),
      },
    });
  } catch (err) {
    console.error("[Invitations] listMyInvitations error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to load your invitations" });
  }
}

export async function getMyInvitationDetails(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid invitation ID" });
    }

    await dbConnect();
    const invitation = await Invitation.findById(id)
      .populate("package", "code name priceInr limits")
      .lean();

    if (!invitation) {
      return res.status(404).json({ ok: false, error: "Invitation not found" });
    }
    if (String(invitation.owner) !== String(req.user.id)) {
      return res.status(403).json({ ok: false, error: "Forbidden" });
    }

    const payments = await InvitationPayment.find({
      invitation: invitation._id,
      owner: req.user.id,
    })
      .select(
        "paymentType targetPackageCode amountInr currency status razorpayOrderId razorpayPaymentId verifiedVia paidAt createdAt"
      )
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      ok: true,
      data: {
        invitation: mapOwnerInvitation(invitation, invitation.package || null),
        payments: payments.map((p) => ({
          id: String(p._id),
          paymentType: p.paymentType,
          targetPackageCode: p.targetPackageCode,
          amountInr: p.amountInr,
          currency: p.currency,
          status: p.status,
          razorpayOrderId: p.razorpayOrderId || null,
          razorpayPaymentId: p.razorpayPaymentId || null,
          verifiedVia: p.verifiedVia || null,
          paidAt: p.paidAt || null,
          createdAt: p.createdAt,
        })),
      },
    });
  } catch (err) {
    console.error("[Invitations] getMyInvitationDetails error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to fetch invitation details" });
  }
}

export async function getMyInvitationPreview(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid invitation ID" });
    }

    await dbConnect();
    const invitation = await Invitation.findById(id).lean();
    if (!invitation) {
      return res.status(404).json({ ok: false, error: "Invitation not found" });
    }
    if (String(invitation.owner) !== String(req.user.id)) {
      return res.status(403).json({ ok: false, error: "Forbidden" });
    }

    const watermarked = invitation.status !== "PUBLISHED";
    return res.json({
      ok: true,
      data: {
        watermarked,
        watermarkLabel: watermarked ? "BEPLANR PREVIEW • PAY TO PUBLISH" : null,
        invitation: mapOwnerInvitation(invitation),
      },
    });
  } catch (err) {
    console.error("[Invitations] getMyInvitationPreview error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to render preview payload" });
  }
}

export async function updateMyInvitation(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid invitation ID" });
    }

    const rawBody = req.body && typeof req.body === "object" ? req.body : {};

    await dbConnect();
    const invitation = await Invitation.findById(id);
    if (!invitation) {
      return res.status(404).json({ ok: false, error: "Invitation not found" });
    }
    if (String(invitation.owner) !== String(req.user.id)) {
      return res.status(403).json({ ok: false, error: "Forbidden" });
    }
    if (invitation.status === "ARCHIVED_BY_ADMIN") {
      return res.status(403).json({ ok: false, error: "This invitation has been archived by admin" });
    }

    // 1. PUBLISHED FLOW: Verified PAID owners can edit full content & supported designPreferences without re-charging.
    // Top-level ownership, payment, package, status, template, slug, and admin flags remain strictly locked.
    if (invitation.status === "PUBLISHED") {
      const hasVerifiedPayment = await verifyPaidInvitationOwnership(invitation, req.user.id);
      if (!hasVerifiedPayment) {
        return res.status(403).json({
          ok: false,
          error: "Verified payment ownership is required to edit a published invitation",
        });
      }

      for (const key of Object.keys(rawBody)) {
        if (FORBIDDEN_POST_PUBLISH_TOP_KEYS.has(key)) {
          return res.status(403).json({
            ok: false,
            error: `Field '${key}' cannot be modified after publication; existing URL and payment state are preserved`,
          });
        }
      }

      const parsedPublished = z
        .object({
          content: z.record(z.string(), z.any()).optional(),
          designPreferences: DesignPreferencesSchema.optional(),
        })
        .strict()
        .safeParse(rawBody);
      const hasContentPatch = Boolean(
        parsedPublished.success &&
          parsedPublished.data.content &&
          Object.keys(parsedPublished.data.content).length > 0
      );
      const safePublishedPrefs = parsedPublished.success
        ? sanitizeDesignPreferences(parsedPublished.data.designPreferences)
        : null;
      if (!parsedPublished.success || (!hasContentPatch && !safePublishedPrefs)) {
        return res.status(400).json({
          ok: false,
          error: "At least one invitation content or design customization field is required",
        });
      }

      const paidCode = invitation.paidPackageCode || invitation.selectedPackageCode;
      const paidPkg = await InvitationPackage.findOne({ code: paidCode }).lean();
      if (!paidPkg) {
        return res.status(500).json({ ok: false, error: "Paid package record missing" });
      }

      if (hasContentPatch) {
        const sanitized = sanitizeContentPayload(parsedPublished.data.content, invitation.content);
        if (!sanitized.ok) {
          return res.status(400).json({ ok: false, error: sanitized.error });
        }

        const limitCheck = validateContentAgainstPackage(sanitized.content, paidPkg);
        if (!limitCheck.ok) {
          return res.status(403).json({
            ok: false,
            error: limitCheck.errors[0],
            errors: limitCheck.errors,
          });
        }

        invitation.content = sanitized.content;
      }

      if (safePublishedPrefs) {
        const prevSnapshot =
          invitation.designSnapshot && typeof invitation.designSnapshot === "object"
            ? invitation.designSnapshot
            : {};
        invitation.designSnapshot = {
          ...prevSnapshot,
          customPreferences: {
            ...(prevSnapshot.customPreferences || {}),
            ...safePublishedPrefs,
          },
        };
        invitation.markModified("designSnapshot");
      }

      invitation.lastEditedAt = new Date();
      invitation.minorEditCount = (invitation.minorEditCount || 0) + 1;
      await invitation.save();

      await invalidatePublicInvitationCache(invitation.slug);

      return res.json({
        ok: true,
        data: {
          invitation: mapOwnerInvitation(invitation.toObject(), paidPkg),
        },
      });
    }

    // 2. DRAFT / PAYMENT_PENDING FLOW
    const parsedDraft = UpdateInvitationSchema.safeParse(rawBody);
    if (!parsedDraft.success) {
      return res.status(400).json({
        ok: false,
        error: parsedDraft.error.issues[0]?.message || "Invalid update payload",
      });
    }

    const { templateSlug, selectedPackageCode, slug, content, designPreferences } = parsedDraft.data;

    let activeTemplate = null;
    if (templateSlug !== undefined) {
      activeTemplate = await InvitationTemplate.findOne({
        slug: templateSlug.toLowerCase(),
        active: true,
      }).lean();
      if (!activeTemplate) {
        return res.status(404).json({ ok: false, error: "Target template not found or inactive" });
      }
      invitation.template = activeTemplate._id;
      invitation.templateSlug = activeTemplate.slug;
      invitation.layoutKeySnapshot = activeTemplate.layoutKey;
      invitation.designSnapshot = {
        ...(activeTemplate.designConfig || {}),
        animationStyle: activeTemplate.animationStyle,
      };
    }

    const nextPkgCode = selectedPackageCode || invitation.selectedPackageCode;
    const pkg = await InvitationPackage.findOne({ code: nextPkgCode, active: true }).lean();
    if (!pkg) {
      return res.status(400).json({ ok: false, error: "Selected package is unavailable" });
    }

    const tplToValidate =
      activeTemplate || (await InvitationTemplate.findById(invitation.template).lean());
    if (tplToValidate && !tplToValidate.supportedPackages.includes(nextPkgCode)) {
      return res.status(400).json({
        ok: false,
        error: `Template '${tplToValidate.name}' is not available in the ${pkg.name} package`,
      });
    }

    invitation.package = pkg._id;
    invitation.selectedPackageCode = pkg.code;

    if (slug !== undefined) {
      const trimmedSlug = slug.trim();
      if (!trimmedSlug) {
        invitation.slug = undefined;
      } else {
        if (!pkg.limits?.allowCustomSlug) {
          return res.status(403).json({
            ok: false,
            error: "Custom personalized slugs require Premium or Luxury package",
          });
        }
        const normalized = normalizeSlug(trimmedSlug);
        const slugCheck = validateSlugFormat(normalized);
        if (!slugCheck.valid) {
          return res.status(400).json({ ok: false, error: slugCheck.reason });
        }
        const collision = await Invitation.findOne({
          slug: slugCheck.slug,
          _id: { $ne: invitation._id },
        })
          .select("_id")
          .lean();
        if (collision) {
          return res.status(409).json({ ok: false, error: "This invitation URL is already taken" });
        }
        invitation.slug = slugCheck.slug;
      }
    } else if (!pkg.limits?.allowCustomSlug && invitation.slug) {
      // Clear previously selected custom slug if draft tier was switched down to Basic.
      invitation.slug = undefined;
    }

    if (content !== undefined) {
      const sanitized = sanitizeContentPayload(content, invitation.content);
      if (!sanitized.ok) {
        return res.status(400).json({ ok: false, error: sanitized.error });
      }
      invitation.content = sanitized.content;
    }

    const draftLimitCheck = validateContentAgainstPackage(invitation.content, pkg);
    if (!draftLimitCheck.ok) {
      return res.status(403).json({
        ok: false,
        error: draftLimitCheck.errors[0],
        errors: draftLimitCheck.errors,
      });
    }

    const safeDraftPrefs = sanitizeDesignPreferences(designPreferences);
    if (safeDraftPrefs) {
      const prevSnapshot =
        invitation.designSnapshot && typeof invitation.designSnapshot === "object"
          ? invitation.designSnapshot
          : {};
      invitation.designSnapshot = {
        ...prevSnapshot,
        customPreferences: {
          ...(prevSnapshot.customPreferences || {}),
          ...safeDraftPrefs,
        },
      };
      invitation.markModified("designSnapshot");
    }

    invitation.lastEditedAt = new Date();
    await invitation.save();

    return res.json({
      ok: true,
      data: {
        invitation: mapOwnerInvitation(invitation.toObject(), pkg),
      },
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ ok: false, error: "This invitation URL is already taken" });
    }
    console.error("[Invitations] updateMyInvitation error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to update invitation" });
  }
}

export async function switchPublishedTemplateSameTier(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid invitation ID" });
    }

    const parsed = SameTierSwitchSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues[0]?.message || "targetTemplateSlug is required",
      });
    }

    await dbConnect();
    const invitation = await Invitation.findById(id);
    if (!invitation) {
      return res.status(404).json({ ok: false, error: "Invitation not found" });
    }
    if (String(invitation.owner) !== String(req.user.id)) {
      return res.status(403).json({ ok: false, error: "Forbidden" });
    }
    if (invitation.status !== "PUBLISHED") {
      return res.status(400).json({
        ok: false,
        error: "Use draft update while invitation is unpublished",
      });
    }

    const paidCode = invitation.paidPackageCode;
    if (!paidCode) {
      return res.status(402).json({ ok: false, error: "Verified paid package required" });
    }

    const targetTpl = await InvitationTemplate.findOne({
      slug: parsed.data.targetTemplateSlug.toLowerCase(),
      active: true,
    }).lean();
    if (!targetTpl) {
      return res.status(404).json({ ok: false, error: "Target template not found or inactive" });
    }

    // Same-tier switching is free; upgrading into a higher-tier template requires payment.
    if (!targetTpl.supportedPackages.includes(paidCode)) {
      return res.status(402).json({
        ok: false,
        requiresUpgrade: true,
        error: `Template '${targetTpl.name}' requires upgrading your package tier`,
      });
    }

    invitation.template = targetTpl._id;
    invitation.templateSlug = targetTpl.slug;
    invitation.layoutKeySnapshot = targetTpl.layoutKey;
    invitation.designSnapshot = {
      ...(targetTpl.designConfig || {}),
      animationStyle: targetTpl.animationStyle,
    };
    invitation.lastEditedAt = new Date();
    await invitation.save();

    await invalidatePublicInvitationCache(invitation.slug);

    return res.json({
      ok: true,
      message: "Template switched at no extra charge within your current package tier",
      data: {
        invitation: mapOwnerInvitation(invitation.toObject()),
      },
    });
  } catch (err) {
    console.error("[Invitations] switchPublishedTemplateSameTier error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to switch invitation template" });
  }
}

export async function deleteDraftInvitation(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid invitation ID" });
    }

    await dbConnect();
    const invitation = await Invitation.findById(id);
    if (!invitation) {
      return res.status(404).json({ ok: false, error: "Invitation not found" });
    }
    if (String(invitation.owner) !== String(req.user.id)) {
      return res.status(403).json({ ok: false, error: "Forbidden" });
    }
    if (invitation.status === "PUBLISHED") {
      return res.status(400).json({
        ok: false,
        error: "Published permanent invitations cannot be deleted",
      });
    }

    const paidRecord = await InvitationPayment.findOne({
      invitation: invitation._id,
      status: "PAID",
    })
      .select("_id")
      .lean();
    if (paidRecord) {
      return res.status(400).json({
        ok: false,
        error: "Invitations with verified payments cannot be deleted",
      });
    }

    await Invitation.deleteOne({ _id: invitation._id, owner: req.user.id });
    return res.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error("[Invitations] deleteDraftInvitation error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to delete draft" });
  }
}

export async function getPublicInvitation(req, res) {
  try {
    const slug = normalizeSlug(req.params.slug || "");
    const slugCheck = validateSlugFormat(slug);
    if (!slugCheck.valid) {
      return res.status(404).json({ ok: false, error: "Invitation not found" });
    }

    await dbConnect();

    const cacheKey = `${PUBLIC_CACHE_PREFIX}${slugCheck.slug}`;
    let publicPayload = await cacheGetJSON(cacheKey);
    let cacheStatus = "HIT";

    if (!publicPayload) {
      cacheStatus = "MISS";
      const invitation = await Invitation.findOne({
        slug: slugCheck.slug,
        status: "PUBLISHED",
      })
        .select("-owner -initialPayment -latestPayment -minorEditCount")
        .lean();

      if (!invitation) {
        return res.status(404).json({ ok: false, error: "Invitation not found" });
      }

      if (!invitation.publishedByAdmin) {
        const hasPaidRecord = await InvitationPayment.exists({
          invitation: invitation._id,
          status: "PAID",
        });
        if (!hasPaidRecord) {
          return res.status(404).json({ ok: false, error: "Invitation not found" });
        }
      }

      publicPayload = buildPublicInvitationPayload(invitation);
      await cacheSetJSON(cacheKey, publicPayload, PUBLIC_CACHE_TTL_SEC);
    }

    // Increment view counter asynchronously without blocking guest view
    Invitation.updateOne(
      { slug: slugCheck.slug, status: "PUBLISHED" },
      { $inc: { viewCount: 1 } }
    ).catch(() => { });

    res.setHeader("X-Cache", cacheStatus);
    return res.json({
      ok: true,
      data: {
        invitation: publicPayload,
      },
    });
  } catch (err) {
    console.error("[Invitations] getPublicInvitation error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to load invitation" });
  }
}

export async function getInvitationOpenGraph(req, res) {
  try {
    const slug = normalizeSlug(req.params.slug || "");
    const slugCheck = validateSlugFormat(slug);
    if (!slugCheck.valid) {
      return res.status(404).type("text/html").send("<!doctype html><html><body>Not Found</body></html>");
    }

    const cacheKey = `${OG_CACHE_PREFIX}${slugCheck.slug}`;
    const cachedHtml = await cacheGetJSON(cacheKey);
    if (typeof cachedHtml === "string" && cachedHtml.length > 0) {
      res.setHeader("X-Cache", "HIT");
      res.setHeader("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
      return res.status(200).type("text/html").send(cachedHtml);
    }

    await dbConnect();
    const invitation = await Invitation.findOne({
      slug: slugCheck.slug,
      status: "PUBLISHED",
    })
      .select("slug status content")
      .lean();

    if (!invitation) {
      return res.status(404).type("text/html").send("<!doctype html><html><body>Not Found</body></html>");
    }

    const html = renderOpenGraphHtml(invitation);
    await cacheSetJSON(cacheKey, html, OG_CACHE_TTL_SEC);
    res.setHeader("X-Cache", "MISS");
    res.setHeader("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
    return res.status(200).type("text/html").send(html);
  } catch (err) {
    console.error("[Invitations] getInvitationOpenGraph error:", err.message);
    return res.status(500).type("text/html").send("<!doctype html><html><body>Error</body></html>");
  }
}

export async function getInvitationShareInfo(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid invitation ID" });
    }

    await dbConnect();
    const invitation = await Invitation.findById(id).lean();
    if (!invitation) {
      return res.status(404).json({ ok: false, error: "Invitation not found" });
    }
    if (String(invitation.owner) !== String(req.user.id)) {
      return res.status(403).json({ ok: false, error: "Forbidden" });
    }
    if (invitation.status !== "PUBLISHED" || !invitation.slug) {
      return res.status(402).json({
        ok: false,
        error: "Complete payment and publish your invitation before sharing publicly",
      });
    }

    const hasVerifiedPayment = await verifyPaidInvitationOwnership(invitation, req.user.id);
    if (!hasVerifiedPayment) {
      return res.status(403).json({
        ok: false,
        error: "Verified payment ownership is required to share an unwatermarked invitation",
      });
    }

    return res.json({
      ok: true,
      data: buildWhatsAppSharePayload(invitation),
    });
  } catch (err) {
    console.error("[Invitations] getInvitationShareInfo error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to build sharing metadata" });
  }
}

export async function createOrGetPreviewShareLink(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid invitation ID" });
    }

    await dbConnect();
    const invitation = await Invitation.findById(id);
    if (!invitation) {
      return res.status(404).json({ ok: false, error: "Invitation not found" });
    }
    if (String(invitation.owner) !== String(req.user.id)) {
      return res.status(403).json({ ok: false, error: "Forbidden" });
    }
    if (invitation.status === "ARCHIVED_BY_ADMIN") {
      return res.status(403).json({ ok: false, error: "This invitation has been archived by admin" });
    }
    if (invitation.status === "PUBLISHED") {
      return res.status(409).json({
        ok: false,
        error: "This invitation is already published; use the live public link instead",
      });
    }

    if (!invitation.previewToken || !isValidPreviewToken(invitation.previewToken)) {
      invitation.previewToken = generatePreviewToken();
    }
    invitation.previewShareEnabled = true;
    await invitation.save();

    return res.json({
      ok: true,
      data: buildPreviewSharePayload(invitation),
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ ok: false, error: "Please retry generating the preview link" });
    }
    console.error("[Invitations] createOrGetPreviewShareLink error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to generate preview link" });
  }
}

export async function getSharedPreviewByToken(req, res) {
  try {
    const rawToken = String(req.params.token || "").trim().toLowerCase();
    if (!isValidPreviewToken(rawToken)) {
      return res.status(404).json({ ok: false, error: "Preview link not found or expired" });
    }

    await dbConnect();
    const invitation = await Invitation.findOne({
      previewToken: rawToken,
      previewShareEnabled: true,
      status: { $in: ["DRAFT", "PAYMENT_PENDING"] },
    })
      .select(
        "-owner -initialPayment -latestPayment -activeInitialOrder -orderCreationLockUntil -orderCreationLockId -slug -minorEditCount -viewCount -paidPackageCode"
      )
      .lean();

    if (!invitation) {
      return res.status(404).json({ ok: false, error: "Preview link not found or expired" });
    }

    res.setHeader("Cache-Control", "no-store");
    return res.json({
      ok: true,
      data: {
        preview: buildSharedPreviewPayload(invitation),
      },
    });
  } catch (err) {
    console.error("[Invitations] getSharedPreviewByToken error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to load invitation preview" });
  }
}

export async function createInvitationUploadSignature(req, res) {
  try {
    const parsed = UploadSignatureRequestSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error:
          "Only JPEG, PNG, or WEBP images up to 10MB are permitted for invitation uploads",
      });
    }

    if (
      !process.env.CLOUDINARY_CLOUD_NAME ||
      !process.env.CLOUDINARY_API_KEY ||
      !process.env.CLOUDINARY_API_SECRET
    ) {
      return res.status(503).json({
        ok: false,
        error: "Image upload storage is currently unavailable",
      });
    }

    // Scope upload folder strictly per authenticated user on server side and bind image-only formats in Cloudinary signature.
    const uploadPreset = String(process.env.CLOUDINARY_INVITATION_UPLOAD_PRESET || "").trim() || undefined;
    const data = createUploadSignature({
      folder: `beplanr/invitations/${req.user.id}`,
      allowedFormats: "jpg,jpeg,png,webp",
      resourceType: "image",
      uploadPreset,
    });

    return res.json({
      ok: true,
      data: {
        ...data,
        resourceType: "image",
        maxFileSizeBytes: 10 * 1024 * 1024,
        allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
      },
    });
  } catch (err) {
    console.error("[Invitations] createInvitationUploadSignature error:", err.message);
    return res.status(503).json({
      ok: false,
      error: "Failed to initialize invitation media upload",
    });
  }
}
