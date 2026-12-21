import { z } from "zod";
import { dbConnect } from "../lib/db.js";
import Invitation from "../models/Invitation.js";
import InvitationTemplate from "../models/InvitationTemplate.js";
import InvitationPackage from "../models/InvitationPackage.js";
import User from "../models/User.js";
import { cacheDel, cacheDelByPrefix } from "../lib/redis.js";
import {
  isValidObjectId,
  normalizeSlug,
  validateSlugFormat,
  generateDefaultSlug,
  sanitizePlainText,
  sanitizeContentPayload,
  normalizeInvitationContentForRead,
  buildPublicInvitationUrl,
  buildWhatsAppSharePayload,
} from "../lib/invitationUtils.js";
import { invalidatePublicInvitationCache } from "./invitationController.js";

const PACKAGE_CODES = ["basic", "premium", "luxury"];
const TEMPLATE_CATEGORIES = ["Royal", "Vedic", "Floral", "Minimal", "Nikah", "Reception", "Luxury"];
const ANIMATION_STYLES = ["classic", "envelope", "gates"];

const AdminCreateInvitationSchema = z
  .object({
    templateSlug: z.string().min(1).max(100),
    selectedPackageCode: z.enum(["basic", "premium", "luxury"]).optional(),
    slug: z.string().max(80).optional(),
    ownerEmail: z.string().email().optional().or(z.literal("")),
    publishImmediately: z.boolean().optional(),
    showInCustomerGallery: z.boolean().optional(),
    content: z.record(z.string(), z.any()).optional(),
  })
  .strict();

const AdminUpdateInvitationSchema = z
  .object({
    templateSlug: z.string().min(1).max(100).optional(),
    selectedPackageCode: z.enum(["basic", "premium", "luxury"]).optional(),
    slug: z.string().max(80).optional(),
    status: z.enum(["DRAFT", "PAYMENT_PENDING", "PUBLISHED", "ARCHIVED_BY_ADMIN"]).optional(),
    showInCustomerGallery: z.boolean().optional(),
    content: z.record(z.string(), z.any()).optional(),
  })
  .strict();

const AdminPublishSchema = z
  .object({
    packageCode: z.enum(["basic", "premium", "luxury"]).optional(),
    slug: z.string().max(80).optional(),
    showInCustomerGallery: z.boolean().optional(),
  })
  .strict();

const AdminTemplateSchema = z
  .object({
    name: z.string().min(2).max(100),
    slug: z.string().min(2).max(100).optional(),
    category: z.enum(TEMPLATE_CATEGORIES),
    description: z.string().max(500).optional(),
    layoutKey: z.string().min(2).max(80).default("royal-darbar"),
    animationStyle: z.enum(ANIMATION_STYLES).default("classic"),
    previewImage: z.string().min(1).max(600),
    secondaryPreviewImage: z.string().max(600).optional(),
    supportedPackages: z.array(z.enum(["basic", "premium", "luxury"])).min(1).default(["basic", "premium", "luxury"]),
    minPackageCode: z.enum(["basic", "premium", "luxury"]).default("basic"),
    designConfig: z.record(z.string(), z.any()).optional(),
    active: z.boolean().optional(),
    sortOrder: z.number().int().min(0).max(9999).optional(),
  })
  .strict();

const AdminPackageUpdateSchema = z
  .object({
    name: z.string().min(2).max(80).optional(),
    tagline: z.string().max(180).optional(),
    badgeText: z.string().max(60).optional(),
    priceInr: z.number().min(1).max(100000).optional(),
    featuresList: z.array(z.string().max(140)).max(20).optional(),
    active: z.boolean().optional(),
  })
  .strict();

async function invalidateCatalogCaches() {
  await Promise.all([
    cacheDel("invitations:packages:active").catch(() => { }),
    cacheDelByPrefix("invitations:templates:").catch(() => { }),
  ]);
}

async function resolveUniqueAdminSlug(preferredSlug, content, excludeId = null) {
  const candidates = [];
  if (preferredSlug && String(preferredSlug).trim()) {
    const clean = normalizeSlug(preferredSlug);
    const check = validateSlugFormat(clean);
    if (!check.valid) {
      return { ok: false, status: 400, error: check.reason };
    }
    const collision = await Invitation.findOne({
      slug: check.slug,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    })
      .select("_id")
      .lean();
    if (collision) {
      return { ok: false, status: 409, error: "This invitation URL slug is already taken." };
    }
    return { ok: true, slug: check.slug };
  }

  for (let i = 0; i < 4; i++) {
    candidates.push(
      generateDefaultSlug({
        brideName: content?.brideName,
        groomName: content?.groomName,
      })
    );
  }
  for (const cand of candidates) {
    const exists = await Invitation.findOne({
      slug: cand,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    })
      .select("_id")
      .lean();
    if (!exists) return { ok: true, slug: cand };
  }
  return {
    ok: true,
    slug: `invite-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  };
}

function mapAdminInvitation(inv) {
  const isPublished = inv.status === "PUBLISHED";
  const ownerObj =
    inv.owner && typeof inv.owner === "object"
      ? {
        id: String(inv.owner._id),
        name: inv.owner.name || "",
        email: inv.owner.email || "",
        phone: inv.owner.phone || "",
        role: inv.owner.role || "customer",
      }
      : { id: String(inv.owner || "") };

  const pkgObj =
    inv.package && typeof inv.package === "object"
      ? {
        id: String(inv.package._id),
        code: inv.package.code,
        name: inv.package.name,
        priceInr: inv.package.priceInr,
      }
      : null;

  const tplObj =
    inv.template && typeof inv.template === "object"
      ? {
        id: String(inv.template._id),
        name: inv.template.name,
        slug: inv.template.slug,
        category: inv.template.category,
        layoutKey: inv.template.layoutKey,
        previewImage: inv.template.previewImage || "",
      }
      : null;

  return {
    id: String(inv._id),
    owner: ownerObj,
    templateId: tplObj?.id || String(inv.template || ""),
    templateSlug: inv.templateSlug,
    template: tplObj,
    layoutKey: inv.layoutKeySnapshot,
    design: inv.designSnapshot || {},
    selectedPackageCode: inv.selectedPackageCode || "basic",
    paidPackageCode: inv.paidPackageCode || null,
    package: pkgObj,
    status: inv.status,
    slug: inv.slug || "",
    publicUrl: isPublished && inv.slug ? buildPublicInvitationUrl(inv.slug) : "",
    createdByAdmin: Boolean(inv.createdByAdmin),
    showInCustomerGallery: Boolean(inv.showInCustomerGallery),
    content: normalizeInvitationContentForRead(inv.content || {}),
    publishedAt: inv.publishedAt || null,
    lastEditedAt: inv.lastEditedAt || null,
    viewCount: inv.viewCount || 0,
    createdAt: inv.createdAt,
    updatedAt: inv.updatedAt,
  };
}

/**
 * GET /api/admin/invitations
 */
export async function getAdminInvitations(req, res) {
  try {
    await dbConnect();
    const { status, q, packageCode } = req.query;

    const filter = {};
    if (status && status !== "all") {
      filter.status = String(status).trim().toUpperCase();
    }
    if (packageCode && PACKAGE_CODES.includes(String(packageCode).toLowerCase())) {
      const code = String(packageCode).toLowerCase();
      filter.$or = [{ paidPackageCode: code }, { selectedPackageCode: code }];
    }
    if (q && String(q).trim()) {
      const rx = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      const searchCond = [
        { slug: rx },
        { templateSlug: rx },
        { "content.brideName": rx },
        { "content.groomName": rx },
        { "content.primaryVenue.venueName": rx },
      ];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
        delete filter.$or;
      } else {
        filter.$or = searchCond;
      }
    }

    const [docs, allCounts, templatesCount, activeTemplatesCount, packagesCount] =
      await Promise.all([
        Invitation.find(filter)
          .populate("owner", "name email phone role")
          .populate("package", "code name priceInr")
          .populate("template", "name slug category layoutKey previewImage")
          .sort({ updatedAt: -1 })
          .limit(200)
          .lean(),
        Invitation.aggregate([
          { $group: { _id: "$status", count: { $sum: 1 } } },
        ]),
        InvitationTemplate.countDocuments(),
        InvitationTemplate.countDocuments({ active: true }),
        InvitationPackage.countDocuments({ active: true }),
      ]);

    const countMap = {};
    let total = 0;
    for (const row of allCounts) {
      countMap[row._id] = row.count;
      total += row.count;
    }

    return res.json({
      ok: true,
      data: {
        invitations: docs.map(mapAdminInvitation),
        stats: {
          total,
          published: countMap.PUBLISHED || 0,
          drafts: countMap.DRAFT || 0,
          paymentPending: countMap.PAYMENT_PENDING || 0,
          archived: countMap.ARCHIVED_BY_ADMIN || 0,
          templatesCount,
          activeTemplatesCount,
          packagesCount,
        },
      },
    });
  } catch (err) {
    console.error("[AdminInvitations] getAdminInvitations error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load digital invitations." });
  }
}

/**
 * GET /api/admin/invitations/:id
 */
export async function getAdminInvitationDetail(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid invitation ID." });
    }

    await dbConnect();
    const inv = await Invitation.findById(id)
      .populate("owner", "name email phone role")
      .populate("package", "code name priceInr")
      .populate("template", "name slug category layoutKey previewImage")
      .lean();

    if (!inv) {
      return res.status(404).json({ ok: false, error: "Digital invitation not found." });
    }

    const mapped = mapAdminInvitation(inv);
    if (inv.status === "PUBLISHED" && inv.slug) {
      mapped.sharePayload = buildWhatsAppSharePayload(inv);
    }

    return res.json({ ok: true, data: { invitation: mapped } });
  } catch (err) {
    console.error("[AdminInvitations] getAdminInvitationDetail error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load invitation details." });
  }
}

/**
 * POST /api/admin/invitations
 * Admin creates (and optionally publishes immediately for free) a digital invitation.
 */
export async function createAdminInvitation(req, res) {
  try {
    const parsed = AdminCreateInvitationSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid invitation payload.",
      });
    }

    const {
      templateSlug,
      selectedPackageCode = "luxury",
      slug,
      ownerEmail,
      publishImmediately = true,
      showInCustomerGallery,
      content = {},
    } = parsed.data;

    await dbConnect();

    const tpl = await InvitationTemplate.findOne({
      slug: templateSlug.trim().toLowerCase(),
    }).lean();
    if (!tpl) {
      return res.status(404).json({ ok: false, error: "Selected invitation template not found." });
    }

    const pkgCode = tpl.supportedPackages?.includes(selectedPackageCode)
      ? selectedPackageCode
      : tpl.minPackageCode || "basic";
    const pkg = await InvitationPackage.findOne({ code: pkgCode }).lean();
    if (!pkg) {
      return res.status(400).json({ ok: false, error: "Selected package tier not found." });
    }

    let ownerId = req.user.id;
    if (ownerEmail && ownerEmail.trim()) {
      const targetUser = await User.findOne({
        email: ownerEmail.trim().toLowerCase(),
      })
        .select("_id")
        .lean();
      if (!targetUser) {
        return res.status(404).json({
          ok: false,
          error: `No registered user found with email ${ownerEmail.trim()}.`,
        });
      }
      ownerId = targetUser._id;
    }

    const sanitized = sanitizeContentPayload(content || {}, tpl.sampleContent || {});
    if (!sanitized.ok) {
      return res.status(400).json({ ok: false, error: sanitized.error });
    }

    let resolvedSlug = undefined;
    if ((slug && slug.trim()) || publishImmediately) {
      const slugRes = await resolveUniqueAdminSlug(slug, sanitized.content);
      if (!slugRes.ok) {
        return res.status(slugRes.status).json({ ok: false, error: slugRes.error });
      }
      resolvedSlug = slugRes.slug;
    }

    const now = new Date();
    const shouldShowInGallery =
      typeof showInCustomerGallery === "boolean" ? showInCustomerGallery : true;
    const created = await Invitation.create({
      owner: ownerId,
      template: tpl._id,
      templateSlug: tpl.slug,
      layoutKeySnapshot: tpl.layoutKey,
      designSnapshot: {
        ...(tpl.designConfig || {}),
        animationStyle: tpl.animationStyle,
      },
      package: pkg._id,
      selectedPackageCode: pkg.code,
      paidPackageCode: publishImmediately ? pkg.code : null,
      status: publishImmediately ? "PUBLISHED" : "DRAFT",
      publishedByAdmin: Boolean(publishImmediately),
      createdByAdmin: true,
      showInCustomerGallery: shouldShowInGallery,
      ...(resolvedSlug ? { slug: resolvedSlug } : {}),
      slugLockedAt: publishImmediately ? now : null,
      publishedAt: publishImmediately ? now : null,
      content: sanitized.content,
    });

    if (publishImmediately && resolvedSlug) {
      await invalidatePublicInvitationCache(resolvedSlug);
    }

    const populated = await Invitation.findById(created._id)
      .populate("owner", "name email phone role")
      .populate("package", "code name priceInr")
      .populate("template", "name slug category layoutKey previewImage")
      .lean();

    return res.status(201).json({
      ok: true,
      message: publishImmediately
        ? "Digital invitation created and published successfully."
        : "Digital invitation draft saved.",
      data: { invitation: mapAdminInvitation(populated) },
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ ok: false, error: "This invitation URL slug is already taken." });
    }
    console.error("[AdminInvitations] createAdminInvitation error:", err);
    return res.status(500).json({ ok: false, error: "Failed to create digital invitation." });
  }
}

/**
 * PUT /api/admin/invitations/:id
 * Admin edits any invitation (template, package, slug, status, or content).
 */
export async function updateAdminInvitation(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid invitation ID." });
    }

    const parsed = AdminUpdateInvitationSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid update payload.",
      });
    }

    await dbConnect();
    const invitation = await Invitation.findById(id);
    if (!invitation) {
      return res.status(404).json({ ok: false, error: "Digital invitation not found." });
    }

    const prevSlug = invitation.slug || "";
    const {
      templateSlug,
      selectedPackageCode,
      slug,
      status,
      showInCustomerGallery,
      content,
    } = parsed.data;

    if (templateSlug) {
      const tpl = await InvitationTemplate.findOne({
        slug: templateSlug.trim().toLowerCase(),
      }).lean();
      if (!tpl) {
        return res.status(404).json({ ok: false, error: "Target template not found." });
      }
      invitation.template = tpl._id;
      invitation.templateSlug = tpl.slug;
      invitation.layoutKeySnapshot = tpl.layoutKey;
      invitation.designSnapshot = {
        ...(tpl.designConfig || {}),
        animationStyle: tpl.animationStyle,
      };
    }

    if (selectedPackageCode) {
      const pkg = await InvitationPackage.findOne({ code: selectedPackageCode }).lean();
      if (!pkg) {
        return res.status(400).json({ ok: false, error: "Target package tier not found." });
      }
      invitation.package = pkg._id;
      invitation.selectedPackageCode = pkg.code;
      if (invitation.status === "PUBLISHED" || status === "PUBLISHED") {
        invitation.paidPackageCode = pkg.code;
      }
    }

    if (content) {
      const sanitized = sanitizeContentPayload(content, invitation.content || {});
      if (!sanitized.ok) {
        return res.status(400).json({ ok: false, error: sanitized.error });
      }
      invitation.content = sanitized.content;
    }

    if (slug !== undefined && slug.trim() && normalizeSlug(slug) !== prevSlug) {
      const slugRes = await resolveUniqueAdminSlug(slug, invitation.content, invitation._id);
      if (!slugRes.ok) {
        return res.status(slugRes.status).json({ ok: false, error: slugRes.error });
      }
      invitation.slug = slugRes.slug;
    }

    if (status) {
      invitation.status = status;
      if (status === "PUBLISHED") {
        const now = new Date();
        if (!invitation.slug) {
          const slugRes = await resolveUniqueAdminSlug("", invitation.content, invitation._id);
          if (!slugRes.ok) {
            return res.status(slugRes.status).json({ ok: false, error: slugRes.error });
          }
          invitation.slug = slugRes.slug;
        }
        invitation.publishedAt = invitation.publishedAt || now;
        invitation.slugLockedAt = invitation.slugLockedAt || now;
        invitation.paidPackageCode = invitation.paidPackageCode || invitation.selectedPackageCode || "basic";
        invitation.publishedByAdmin = true;
      }
    }

    if (typeof showInCustomerGallery === "boolean") {
      invitation.showInCustomerGallery = showInCustomerGallery;
    }

    invitation.lastEditedAt = new Date();
    await invitation.save();

    if (prevSlug) await invalidatePublicInvitationCache(prevSlug);
    if (invitation.slug && invitation.slug !== prevSlug) {
      await invalidatePublicInvitationCache(invitation.slug);
    }

    const populated = await Invitation.findById(invitation._id)
      .populate("owner", "name email phone role")
      .populate("package", "code name priceInr")
      .populate("template", "name slug category layoutKey previewImage")
      .lean();

    return res.json({
      ok: true,
      message: "Digital invitation updated successfully.",
      data: { invitation: mapAdminInvitation(populated) },
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ ok: false, error: "This invitation URL slug is already taken." });
    }
    console.error("[AdminInvitations] updateAdminInvitation error:", err);
    return res.status(500).json({ ok: false, error: "Failed to update digital invitation." });
  }
}

/**
 * POST /api/admin/invitations/:id/publish
 * Admin direct publish bypass (no Razorpay checkout needed).
 */
export async function publishAdminInvitation(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid invitation ID." });
    }

    const parsed = AdminPublishSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid publish payload.",
      });
    }

    await dbConnect();
    const invitation = await Invitation.findById(id);
    if (!invitation) {
      return res.status(404).json({ ok: false, error: "Digital invitation not found." });
    }

    const prevSlug = invitation.slug || "";
    const targetPkgCode =
      parsed.data.packageCode || invitation.paidPackageCode || invitation.selectedPackageCode || "basic";
    const pkg = await InvitationPackage.findOne({ code: targetPkgCode }).lean();
    if (!pkg) {
      return res.status(400).json({ ok: false, error: "Target package tier not found." });
    }

    const preferredSlug = parsed.data.slug !== undefined ? parsed.data.slug : invitation.slug;
    if (!invitation.slug || (parsed.data.slug && normalizeSlug(parsed.data.slug) !== prevSlug)) {
      const slugRes = await resolveUniqueAdminSlug(preferredSlug, invitation.content, invitation._id);
      if (!slugRes.ok) {
        return res.status(slugRes.status).json({ ok: false, error: slugRes.error });
      }
      invitation.slug = slugRes.slug;
    }

    const now = new Date();
    invitation.status = "PUBLISHED";
    invitation.publishedByAdmin = true;
    invitation.package = pkg._id;
    invitation.selectedPackageCode = pkg.code;
    invitation.paidPackageCode = pkg.code;
    invitation.publishedAt = invitation.publishedAt || now;
    invitation.slugLockedAt = invitation.slugLockedAt || now;
    invitation.lastEditedAt = now;
    if (typeof parsed.data.showInCustomerGallery === "boolean") {
      invitation.showInCustomerGallery = parsed.data.showInCustomerGallery;
    } else if (!invitation.initialPayment) {
      invitation.createdByAdmin = true;
      invitation.showInCustomerGallery = true;
    }
    await invitation.save();

    if (prevSlug) await invalidatePublicInvitationCache(prevSlug);
    if (invitation.slug) await invalidatePublicInvitationCache(invitation.slug);

    const populated = await Invitation.findById(invitation._id)
      .populate("owner", "name email phone role")
      .populate("package", "code name priceInr")
      .populate("template", "name slug category layoutKey previewImage")
      .lean();

    const mapped = mapAdminInvitation(populated);
    return res.json({
      ok: true,
      message: "Digital invitation published cleanly via Admin.",
      data: {
        invitation: mapped,
        status: mapped.status,
        slug: mapped.slug,
        publicUrl: mapped.publicUrl,
        paidPackageCode: mapped.paidPackageCode,
      },
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ ok: false, error: "This invitation URL slug is already taken." });
    }
    console.error("[AdminInvitations] publishAdminInvitation error:", err);
    return res.status(500).json({ ok: false, error: "Failed to publish digital invitation." });
  }
}

/**
 * PATCH /api/admin/invitations/:id/toggle
 */
export async function toggleAdminInvitationStatus(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid invitation ID." });
    }

    await dbConnect();
    const invitation = await Invitation.findById(id);
    if (!invitation) {
      return res.status(404).json({ ok: false, error: "Digital invitation not found." });
    }

    if (invitation.status === "ARCHIVED_BY_ADMIN") {
      invitation.status =
        invitation.paidPackageCode || invitation.publishedAt ? "PUBLISHED" : "DRAFT";
    } else {
      invitation.status = "ARCHIVED_BY_ADMIN";
    }
    await invitation.save();

    if (invitation.slug) {
      await invalidatePublicInvitationCache(invitation.slug);
    }

    return res.json({
      ok: true,
      message:
        invitation.status === "ARCHIVED_BY_ADMIN"
          ? "Invitation archived."
          : `Invitation restored (${invitation.status}).`,
      data: { id: String(invitation._id), status: invitation.status },
    });
  } catch (err) {
    console.error("[AdminInvitations] toggleAdminInvitationStatus error:", err);
    return res.status(500).json({ ok: false, error: "Failed to update invitation status." });
  }
}

/**
 * DELETE /api/admin/invitations/:id
 */
export async function deleteAdminInvitation(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid invitation ID." });
    }

    await dbConnect();
    const deleted = await Invitation.findByIdAndDelete(id).lean();
    if (!deleted) {
      return res.status(404).json({ ok: false, error: "Digital invitation not found." });
    }

    if (deleted.slug) {
      await invalidatePublicInvitationCache(deleted.slug);
    }

    return res.json({ ok: true, message: "Digital invitation deleted." });
  } catch (err) {
    console.error("[AdminInvitations] deleteAdminInvitation error:", err);
    return res.status(500).json({ ok: false, error: "Failed to delete digital invitation." });
  }
}

/**
 * GET /api/admin/invitations/catalog
 * Returns all templates (active + inactive) and all packages for admin inspection & editing.
 */
export async function getAdminInvitationCatalog(req, res) {
  try {
    await dbConnect();
    const [templates, packages] = await Promise.all([
      InvitationTemplate.find().sort({ sortOrder: 1, createdAt: 1 }).lean(),
      InvitationPackage.find().sort({ sortOrder: 1 }).lean(),
    ]);

    return res.json({
      ok: true,
      data: {
        templates: templates.map((t) => ({
          id: String(t._id),
          templateId: t.templateId,
          slug: t.slug,
          name: t.name,
          category: t.category,
          description: t.description || "",
          layoutKey: t.layoutKey,
          animationStyle: t.animationStyle,
          previewImage: t.previewImage,
          secondaryPreviewImage: t.secondaryPreviewImage || "",
          supportedPackages: t.supportedPackages || [],
          minPackageCode: t.minPackageCode,
          designConfig: t.designConfig || {},
          active: Boolean(t.active),
          sortOrder: t.sortOrder || 0,
        })),
        packages: packages.map((p) => ({
          id: String(p._id),
          code: p.code,
          name: p.name,
          tagline: p.tagline || "",
          badgeText: p.badgeText || "",
          priceInr: p.priceInr,
          limits: p.limits || {},
          featuresList: p.featuresList || [],
          active: Boolean(p.active),
          sortOrder: p.sortOrder || 0,
        })),
      },
    });
  } catch (err) {
    console.error("[AdminInvitations] getAdminInvitationCatalog error:", err);
    return res.status(500).json({ ok: false, error: "Failed to load invitation catalog." });
  }
}

/**
 * POST /api/admin/invitations/templates
 */
export async function createAdminInvitationTemplate(req, res) {
  try {
    const parsed = AdminTemplateSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid template payload.",
      });
    }

    await dbConnect();
    const {
      name,
      slug,
      category,
      description = "",
      layoutKey,
      animationStyle,
      previewImage,
      secondaryPreviewImage = "",
      supportedPackages,
      minPackageCode,
      designConfig = {},
      active = true,
      sortOrder = 0,
    } = parsed.data;

    const finalSlug = normalizeSlug(slug || name);
    if (!finalSlug || finalSlug.length < 3) {
      return res.status(400).json({ ok: false, error: "Valid template slug (min 3 chars) is required." });
    }

    const exists = await InvitationTemplate.findOne({ slug: finalSlug }).select("_id").lean();
    if (exists) {
      return res.status(409).json({ ok: false, error: `Template slug '${finalSlug}' already exists.` });
    }

    const created = await InvitationTemplate.create({
      templateId: `tpl_${finalSlug.replace(/-/g, "_")}`,
      slug: finalSlug,
      name: sanitizePlainText(name, 100),
      category,
      description: sanitizePlainText(description, 500),
      layoutKey,
      animationStyle,
      previewImage: previewImage.trim(),
      secondaryPreviewImage: secondaryPreviewImage.trim(),
      isPlaceholderPreview: false,
      supportedPackages,
      minPackageCode: supportedPackages.includes(minPackageCode)
        ? minPackageCode
        : supportedPackages[0],
      designConfig,
      active,
      sortOrder,
    });

    await invalidateCatalogCaches();
    return res.status(201).json({
      ok: true,
      message: "Invitation template created.",
      data: { template: { id: String(created._id), ...created.toObject() } },
    });
  } catch (err) {
    console.error("[AdminInvitations] createAdminInvitationTemplate error:", err);
    return res.status(500).json({ ok: false, error: "Failed to create invitation template." });
  }
}

/**
 * PUT /api/admin/invitations/templates/:id
 */
export async function updateAdminInvitationTemplate(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid template ID." });
    }

    const parsed = AdminTemplateSchema.partial().safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid template update payload.",
      });
    }

    await dbConnect();
    const tpl = await InvitationTemplate.findById(id);
    if (!tpl) {
      return res.status(404).json({ ok: false, error: "Template not found." });
    }

    const data = parsed.data;
    if (data.name !== undefined) tpl.name = sanitizePlainText(data.name, 100);
    if (data.category !== undefined) tpl.category = data.category;
    if (data.description !== undefined) tpl.description = sanitizePlainText(data.description, 500);
    if (data.layoutKey !== undefined) tpl.layoutKey = data.layoutKey;
    if (data.animationStyle !== undefined) tpl.animationStyle = data.animationStyle;
    if (data.previewImage !== undefined) tpl.previewImage = data.previewImage.trim();
    if (data.secondaryPreviewImage !== undefined) {
      tpl.secondaryPreviewImage = data.secondaryPreviewImage.trim();
    }
    if (data.supportedPackages !== undefined) tpl.supportedPackages = data.supportedPackages;
    if (data.minPackageCode !== undefined) tpl.minPackageCode = data.minPackageCode;
    if (data.designConfig !== undefined) {
      tpl.designConfig = { ...(tpl.designConfig || {}), ...data.designConfig };
    }
    if (data.active !== undefined) tpl.active = data.active;
    if (data.sortOrder !== undefined) tpl.sortOrder = data.sortOrder;

    await tpl.save();
    await invalidateCatalogCaches();

    return res.json({
      ok: true,
      message: "Invitation template updated.",
      data: { template: { id: String(tpl._id), ...tpl.toObject() } },
    });
  } catch (err) {
    console.error("[AdminInvitations] updateAdminInvitationTemplate error:", err);
    return res.status(500).json({ ok: false, error: "Failed to update invitation template." });
  }
}

/**
 * PATCH /api/admin/invitations/templates/:id/toggle
 */
export async function toggleAdminInvitationTemplateStatus(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid template ID." });
    }

    await dbConnect();
    const tpl = await InvitationTemplate.findById(id);
    if (!tpl) {
      return res.status(404).json({ ok: false, error: "Template not found." });
    }

    tpl.active = !tpl.active;
    await tpl.save();
    await invalidateCatalogCaches();

    return res.json({
      ok: true,
      message: `Template ${tpl.active ? "activated" : "deactivated"}.`,
      data: { id: String(tpl._id), active: tpl.active },
    });
  } catch (err) {
    console.error("[AdminInvitations] toggleAdminInvitationTemplateStatus error:", err);
    return res.status(500).json({ ok: false, error: "Failed to toggle template status." });
  }
}

/**
 * PUT /api/admin/invitations/packages/:id
 */
export async function updateAdminInvitationPackage(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid package ID." });
    }

    const parsed = AdminPackageUpdateSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid package payload.",
      });
    }

    await dbConnect();
    const pkg = await InvitationPackage.findById(id);
    if (!pkg) {
      return res.status(404).json({ ok: false, error: "Package not found." });
    }

    const d = parsed.data;
    if (d.name !== undefined) pkg.name = sanitizePlainText(d.name, 80);
    if (d.tagline !== undefined) pkg.tagline = sanitizePlainText(d.tagline, 180);
    if (d.badgeText !== undefined) pkg.badgeText = sanitizePlainText(d.badgeText, 60);
    if (d.priceInr !== undefined) {
      pkg.priceInr = Math.round(d.priceInr);
      pkg.pricePaise = Math.round(pkg.priceInr * 100);
    }
    if (d.featuresList !== undefined) {
      pkg.featuresList = d.featuresList.map((f) => sanitizePlainText(f, 140)).filter(Boolean);
    }
    if (d.active !== undefined) pkg.active = d.active;

    await pkg.save();
    await invalidateCatalogCaches();

    return res.json({
      ok: true,
      message: "Invitation package updated.",
      data: { package: { id: String(pkg._id), ...pkg.toObject() } },
    });
  } catch (err) {
    console.error("[AdminInvitations] updateAdminInvitationPackage error:", err);
    return res.status(500).json({ ok: false, error: "Failed to update invitation package." });
  }
}
