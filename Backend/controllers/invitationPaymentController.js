import crypto from "crypto";
import { z } from "zod";
import { dbConnect } from "../lib/db.js";
import Invitation from "../models/Invitation.js";
import InvitationPackage from "../models/InvitationPackage.js";
import InvitationTemplate from "../models/InvitationTemplate.js";
import InvitationPayment from "../models/InvitationPayment.js";
import User from "../models/User.js";
import {
  getRazorpay,
  isRazorpayConfigured,
  isRazorpayWebhookConfigured,
  verifyRazorpaySignature,
  verifyRazorpayWebhookSignature,
} from "../lib/razorpay.js";
import { sendMail, invitationPublishedHtml } from "../lib/mailer.js";
import {
  isValidObjectId,
  normalizeSlug,
  validateSlugFormat,
  generateDefaultSlug,
  sanitizePlainText,
  validateContentAgainstPackage,
  buildPublicInvitationUrl,
} from "../lib/invitationUtils.js";
import { invalidatePublicInvitationCache } from "./invitationController.js";

const ORDER_CREATION_LOCK_MS = 15_000;
const ORDER_EXPIRY_MS = 30 * 60 * 1000;

const CreateOrderSchema = z
  .object({
    packageCode: z.enum(["basic", "premium", "luxury"]).optional(),
    desiredSlug: z.string().max(80).optional(),
  })
  .strict();

const CreateUpgradeOrderSchema = z
  .object({
    targetPackageCode: z.enum(["basic", "premium", "luxury"]),
    targetTemplateSlug: z.string().min(1).max(100).optional(),
  })
  .strict();

const VerifyPaymentSchema = z
  .object({
    razorpay_order_id: z.string().min(4).max(120),
    razorpay_payment_id: z.string().min(4).max(120),
    razorpay_signature: z.string().regex(/^[0-9a-fA-F]{64}$/, "Invalid payment signature format"),
  })
  .strict();

const ReportFailureSchema = z
  .object({
    razorpay_order_id: z.string().min(4).max(120).optional(),
    reason: z.string().max(300).optional(),
  })
  .strict();

async function resolveUniquePublishSlug(invitation, preferredSlug) {
  const candidates = [];
  const cleanPreferred = preferredSlug ? normalizeSlug(preferredSlug) : "";
  if (cleanPreferred && validateSlugFormat(cleanPreferred).valid) {
    candidates.push(cleanPreferred);
  }
  const existingInvSlug = invitation.slug ? normalizeSlug(invitation.slug) : "";
  if (
    existingInvSlug &&
    validateSlugFormat(existingInvSlug).valid &&
    !candidates.includes(existingInvSlug)
  ) {
    candidates.push(existingInvSlug);
  }

  candidates.push(
    generateDefaultSlug({
      brideName: invitation.content?.brideName,
      groomName: invitation.content?.groomName,
      seedId: invitation._id,
    })
  );

  for (const cand of candidates) {
    const taken = await Invitation.findOne({
      slug: cand,
      _id: { $ne: invitation._id },
    })
      .select("_id")
      .lean();
    if (!taken) return cand;
  }

  return generateDefaultSlug({
    brideName: invitation.content?.brideName,
    groomName: invitation.content?.groomName,
  });
}

async function flagDuplicateCaptureForRefund(paymentDoc, existingWinnerPaymentId) {
  const reason = `Invitation already published by another payment (${existingWinnerPaymentId || "unknown"})`;
  await InvitationPayment.updateOne(
    { _id: paymentDoc._id },
    {
      $set: {
        status: "DUPLICATE_CAPTURE_REQUIRES_REFUND",
        requiresRefund: true,
        conflictReason: reason,
      },
    }
  );
  console.error(
    `[Invitations Payment CONFLICT] Duplicate capture on order ${paymentDoc.razorpayOrderId} flagged for refund.`
  );
}

async function applyVerifiedPaymentState(invitation, paymentDoc) {
  if (!invitation || !paymentDoc) {
    return { outcome: "missing", invitation };
  }

  if (paymentDoc.paymentType === "PACKAGE_UPGRADE") {
    let targetTpl = null;
    if (paymentDoc.targetTemplate) {
      targetTpl = await InvitationTemplate.findById(paymentDoc.targetTemplate).lean();
    }

    const updateSet = {
      package: paymentDoc.package,
      selectedPackageCode: paymentDoc.targetPackageCode,
      paidPackageCode: paymentDoc.targetPackageCode,
      latestPayment: paymentDoc._id,
      lastEditedAt: new Date(),
    };

    // Upgrading from Basic/Premium to Luxury unlocks and activates RSVP & Guest Wishes by default
    if (paymentDoc.targetPackageCode === "luxury") {
      updateSet["content.rsvpEnabled"] = true;
      updateSet["content.guestWishesEnabled"] = true;
    }

    if (targetTpl) {
      updateSet.template = targetTpl._id;
      updateSet.templateSlug = targetTpl.slug;
      updateSet.layoutKeySnapshot = targetTpl.layoutKey;
      updateSet.designSnapshot = {
        ...(targetTpl.designConfig || {}),
        animationStyle: targetTpl.animationStyle,
      };
    }

    const updated = await Invitation.findOneAndUpdate(
      { _id: invitation._id },
      { $set: updateSet },
      { new: true }
    ).lean();

    await invalidatePublicInvitationCache(updated?.slug || invitation.slug);
    return { outcome: "upgraded", invitation: updated || invitation };
  }

  // INITIAL_PUBLISH path: re-validate authoritative package slug entitlement before publishing
  const paidPkg = await InvitationPackage.findById(paymentDoc.package).lean();
  const allowCustomSlug = Boolean(paidPkg?.limits?.allowCustomSlug);

  let preferred = "";
  if (allowCustomSlug) {
    preferred = paymentDoc.requestedSlug || invitation.slug || "";
  } else if (!paymentDoc.isCustomSlug && paymentDoc.requestedSlug) {
    preferred = paymentDoc.requestedSlug;
  }

  let candidateSlug = allowCustomSlug
    ? await resolveUniquePublishSlug(invitation, preferred)
    : await resolveUniquePublishSlug({ ...invitation, slug: undefined }, preferred);

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const now = new Date();
      const claimed = await Invitation.findOneAndUpdate(
        {
          _id: invitation._id,
          initialPayment: null,
          status: { $in: ["DRAFT", "PAYMENT_PENDING"] },
        },
        {
          $set: {
            status: "PUBLISHED",
            slug: candidateSlug,
            slugLockedAt: invitation.slugLockedAt || now,
            publishedAt: invitation.publishedAt || now,
            package: paymentDoc.package,
            selectedPackageCode: paymentDoc.targetPackageCode,
            paidPackageCode: paymentDoc.targetPackageCode,
            initialPayment: paymentDoc._id,
            latestPayment: paymentDoc._id,
            activeInitialOrder: {
              orderId: null,
              payment: null,
              packageCode: null,
              requestedSlug: "",
              amountPaise: 0,
              expiresAt: null,
            },
            orderCreationLockUntil: null,
            orderCreationLockId: null,
          },
        },
        { new: true }
      ).lean();

      if (claimed) {
        await InvitationPayment.updateMany(
          {
            invitation: invitation._id,
            paymentType: "INITIAL_PUBLISH",
            _id: { $ne: paymentDoc._id },
            status: { $in: ["CREATED", "PENDING"] },
          },
          {
            $set: {
              status: "SUPERSEDED",
              supersededByOrderId: paymentDoc.razorpayOrderId || "",
            },
          }
        ).catch(() => {});

        await invalidatePublicInvitationCache(claimed.slug || candidateSlug);
        return { outcome: "published", invitation: claimed };
      }

      // Claim returned null — check whether THIS payment already won or a DIFFERENT payment won
      const latestInv = await Invitation.findById(invitation._id).lean();
      if (latestInv && String(latestInv.initialPayment || "") === String(paymentDoc._id)) {
        return { outcome: "idempotent_winner", invitation: latestInv };
      }

      await flagDuplicateCaptureForRefund(paymentDoc, latestInv?.initialPayment);
      return { outcome: "duplicate_capture_conflict", invitation: latestInv || invitation };
    } catch (err) {
      if (err?.code === 11000 && attempt < 2) {
        candidateSlug = generateDefaultSlug({
          brideName: invitation.content?.brideName,
          groomName: invitation.content?.groomName,
        });
        continue;
      }
      throw err;
    }
  }

  return { outcome: "failed", invitation };
}

function sendInvitationConfirmationEmailAsync({ invitation, paymentDoc }) {
  if (!invitation || !paymentDoc) return;
  User.findById(invitation.owner)
    .select("name email")
    .lean()
    .then(async (owner) => {
      if (!owner?.email) return;
      const pkg = await InvitationPackage.findById(paymentDoc.package).select("name").lean();
      const bride = invitation.content?.brideName || "Bride";
      const groom = invitation.content?.groomName || "Groom";
      const publicUrl = buildPublicInvitationUrl(invitation.slug);

      await sendMail({
        to: owner.email,
        subject:
          paymentDoc.paymentType === "PACKAGE_UPGRADE"
            ? `Beplanr — Digital Invitation Upgraded (${bride} & ${groom})`
            : `Beplanr — Digital Wedding Invitation Published (${bride} & ${groom})`,
        html: invitationPublishedHtml({
          ownerName: owner.name || "Friend",
          coupleTitle: `${bride} & ${groom}`,
          packageName: pkg?.name || paymentDoc.targetPackageCode,
          amountInr: paymentDoc.amountInr,
          publicUrl,
          paymentId: paymentDoc.razorpayPaymentId || "",
          isUpgrade: paymentDoc.paymentType === "PACKAGE_UPGRADE",
        }),
      });
    })
    .catch((err) => {
      console.error("[Invitations] Confirmation mail error:", err.message);
    });
}

export async function createInvitationOrder(req, res) {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    return res.status(400).json({ ok: false, error: "Invalid invitation ID" });
  }

  const parsed = CreateOrderSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || "Invalid payment order request",
    });
  }

  if (!isRazorpayConfigured()) {
    return res.status(503).json({
      ok: false,
      error: "Razorpay payment gateway is not configured",
    });
  }

  const lockId = crypto.randomBytes(12).toString("hex");
  let lockAcquired = false;

  try {
    await dbConnect();

    const now = new Date();
    const lockUntil = new Date(now.getTime() + ORDER_CREATION_LOCK_MS);
    const lockedInv = await Invitation.findOneAndUpdate(
      {
        _id: id,
        owner: req.user.id,
        status: { $in: ["DRAFT", "PAYMENT_PENDING"] },
        initialPayment: null,
        $or: [{ orderCreationLockUntil: null }, { orderCreationLockUntil: { $lte: now } }],
      },
      { $set: { orderCreationLockUntil: lockUntil, orderCreationLockId: lockId } },
      { new: true }
    );

    if (!lockedInv) {
      const existingInv = await Invitation.findById(id).lean();
      if (!existingInv) {
        return res.status(404).json({ ok: false, error: "Invitation not found" });
      }
      if (String(existingInv.owner) !== String(req.user.id)) {
        return res.status(403).json({ ok: false, error: "Forbidden" });
      }
      if (existingInv.status === "ARCHIVED_BY_ADMIN") {
        return res.status(403).json({ ok: false, error: "Invitation has been archived" });
      }
      if (existingInv.status === "PUBLISHED" || existingInv.initialPayment) {
        return res.status(409).json({
          ok: false,
          error: "Invitation is already published; use the upgrade endpoint to change package",
        });
      }
      return res.status(409).json({
        ok: false,
        error: "A payment order is already being initialized for this invitation. Please try again in a few seconds.",
      });
    }

    lockAcquired = true;
    const invitation = lockedInv;

    const packageCode = parsed.data.packageCode || invitation.selectedPackageCode || "basic";
    const pkg = await InvitationPackage.findOne({ code: packageCode, active: true }).lean();
    if (!pkg) {
      return res.status(404).json({ ok: false, error: "Selected package is unavailable" });
    }

    const tpl = await InvitationTemplate.findById(invitation.template).lean();
    if (!tpl || !tpl.active) {
      return res.status(400).json({ ok: false, error: "Invitation template is no longer active" });
    }
    if (!tpl.supportedPackages.includes(pkg.code)) {
      return res.status(400).json({
        ok: false,
        error: `Template '${tpl.name}' is not supported by the ${pkg.name} package`,
      });
    }

    const contentCheck = validateContentAgainstPackage(invitation.content, pkg);
    if (!contentCheck.ok) {
      return res.status(400).json({
        ok: false,
        error: contentCheck.errors[0],
        errors: contentCheck.errors,
      });
    }

    // Strict REV-H01 custom slug enforcement based on authoritative package limits
    let requestedSlug = "";
    let isCustomSlug = false;
    let clearUnapprovedDraftSlug = false;

    if (parsed.data.desiredSlug && parsed.data.desiredSlug.trim()) {
      if (!pkg.limits?.allowCustomSlug) {
        return res.status(403).json({
          ok: false,
          error: "Custom personalized slugs require Premium or Luxury package",
        });
      }
      const norm = normalizeSlug(parsed.data.desiredSlug);
      const slugCheck = validateSlugFormat(norm);
      if (!slugCheck.valid) {
        return res.status(400).json({ ok: false, error: slugCheck.reason });
      }
      const taken = await Invitation.findOne({
        slug: slugCheck.slug,
        _id: { $ne: invitation._id },
      })
        .select("_id")
        .lean();
      if (taken) {
        return res.status(409).json({ ok: false, error: "This invitation URL is already taken" });
      }
      requestedSlug = slugCheck.slug;
      isCustomSlug = true;
    } else if (pkg.limits?.allowCustomSlug && invitation.slug && validateSlugFormat(invitation.slug).valid) {
      const taken = await Invitation.findOne({
        slug: invitation.slug,
        _id: { $ne: invitation._id },
      })
        .select("_id")
        .lean();
      if (taken) {
        return res.status(409).json({ ok: false, error: "This invitation URL is already taken" });
      }
      requestedSlug = invitation.slug;
      isCustomSlug = true;
    } else {
      // Basic tier (or no custom slug): always generate a default slug and ignore any stale custom draft slug
      if (!pkg.limits?.allowCustomSlug && invitation.slug) {
        clearUnapprovedDraftSlug = true;
      }
      const baseInv =
        typeof invitation.toObject === "function" ? invitation.toObject() : invitation;
      requestedSlug = await resolveUniquePublishSlug({ ...baseInv, slug: undefined }, "");
      isCustomSlug = false;
    }

    // Check existing open INITIAL_PUBLISH orders to prevent multiple concurrently active orders
    const openOrders = await InvitationPayment.find({
      invitation: invitation._id,
      owner: req.user.id,
      paymentType: "INITIAL_PUBLISH",
      status: { $in: ["CREATED", "PENDING"] },
    })
      .sort({ createdAt: -1 })
      .lean();

    const expiredOrderIds = [];
    const supersedableOrderIds = [];
    let reusableOrder = null;

    for (const existingOrder of openOrders) {
      const isExpired = Boolean(existingOrder.expiresAt && new Date(existingOrder.expiresAt) <= now);
      if (isExpired) {
        expiredOrderIds.push(existingOrder._id);
        continue;
      }
      const sameParams =
        existingOrder.targetPackageCode === pkg.code &&
        Number(existingOrder.amountPaise) === Number(pkg.pricePaise) &&
        String(existingOrder.targetTemplateSlug || "") === String(tpl.slug || "") &&
        (!isCustomSlug || String(existingOrder.requestedSlug || "") === String(requestedSlug || ""));

      if (sameParams && !reusableOrder) {
        reusableOrder = existingOrder;
      } else {
        supersedableOrderIds.push(existingOrder._id);
      }
    }

    if (expiredOrderIds.length > 0) {
      await InvitationPayment.updateMany(
        { _id: { $in: expiredOrderIds }, status: { $in: ["CREATED", "PENDING"] } },
        { $set: { status: "EXPIRED", failureReason: "Order checkout window expired" } }
      );
    }

    if (reusableOrder) {
      if (supersedableOrderIds.length > 0) {
        await InvitationPayment.updateMany(
          { _id: { $in: supersedableOrderIds }, status: { $in: ["CREATED", "PENDING"] } },
          {
            $set: {
              status: "SUPERSEDED",
              supersededByOrderId: reusableOrder.razorpayOrderId || "",
            },
          }
        );
      }

      const activeExp = reusableOrder.expiresAt || new Date(now.getTime() + ORDER_EXPIRY_MS);
      await Invitation.updateOne(
        { _id: invitation._id, owner: req.user.id, status: { $in: ["DRAFT", "PAYMENT_PENDING"] } },
        {
          $set: {
            status: "PAYMENT_PENDING",
            package: pkg._id,
            selectedPackageCode: pkg.code,
            latestPayment: reusableOrder._id,
            ...(clearUnapprovedDraftSlug ? { slug: undefined } : {}),
            activeInitialOrder: {
              orderId: reusableOrder.razorpayOrderId,
              payment: reusableOrder._id,
              packageCode: pkg.code,
              requestedSlug: reusableOrder.requestedSlug,
              amountPaise: pkg.pricePaise,
              expiresAt: activeExp,
            },
          },
        }
      );

      return res.json({
        ok: true,
        reusedOrder: true,
        data: {
          paymentId: String(reusableOrder._id),
          orderId: reusableOrder.razorpayOrderId,
          amount: reusableOrder.amountPaise,
          amountInr: reusableOrder.amountInr,
          currency: reusableOrder.currency,
          keyId: process.env.RAZORPAY_KEY_ID,
          packageCode: pkg.code,
          requestedSlug: reusableOrder.requestedSlug,
        },
      });
    }

    const orderExpiresAt = new Date(now.getTime() + ORDER_EXPIRY_MS);
    const receipt = `inv_${String(invitation._id).slice(-8)}_${Date.now().toString().slice(-6)}`;
    const rzp = getRazorpay();
    const order = await rzp.orders.create({
      amount: pkg.pricePaise,
      currency: pkg.currency,
      receipt,
      notes: {
        source: "beplanr_invitation",
        paymentType: "INITIAL_PUBLISH",
        invitationId: String(invitation._id),
        ownerId: String(req.user.id),
        packageCode: pkg.code,
      },
    });

    if (supersedableOrderIds.length > 0) {
      await InvitationPayment.updateMany(
        { _id: { $in: supersedableOrderIds }, status: { $in: ["CREATED", "PENDING"] } },
        {
          $set: {
            status: "SUPERSEDED",
            supersededByOrderId: order.id,
          },
        }
      );
    }

    const paymentDoc = await InvitationPayment.create({
      invitation: invitation._id,
      owner: req.user.id,
      paymentType: "INITIAL_PUBLISH",
      package: pkg._id,
      fromPackageCode: null,
      targetPackageCode: pkg.code,
      targetTemplate: tpl._id,
      targetTemplateSlug: tpl.slug,
      requestedSlug,
      isCustomSlug,
      amountInr: pkg.priceInr,
      amountPaise: pkg.pricePaise,
      currency: pkg.currency,
      provider: "razorpay",
      razorpayOrderId: order.id,
      status: "CREATED",
      expiresAt: orderExpiresAt,
    });

    await Invitation.updateOne(
      { _id: invitation._id, owner: req.user.id, status: { $in: ["DRAFT", "PAYMENT_PENDING"] } },
      {
        $set: {
          status: "PAYMENT_PENDING",
          package: pkg._id,
          selectedPackageCode: pkg.code,
          latestPayment: paymentDoc._id,
          ...(clearUnapprovedDraftSlug ? { slug: undefined } : {}),
          activeInitialOrder: {
            orderId: order.id,
            payment: paymentDoc._id,
            packageCode: pkg.code,
            requestedSlug,
            amountPaise: pkg.pricePaise,
            expiresAt: orderExpiresAt,
          },
        },
      }
    );

    return res.json({
      ok: true,
      data: {
        paymentId: String(paymentDoc._id),
        orderId: order.id,
        amount: order.amount,
        amountInr: pkg.priceInr,
        currency: order.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
        packageCode: pkg.code,
        requestedSlug,
      },
    });
  } catch (err) {
    console.error("[Invitations] createInvitationOrder error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to initialize Razorpay payment order" });
  } finally {
    if (lockAcquired) {
      await Invitation.updateOne(
        { _id: id, orderCreationLockId: lockId },
        { $set: { orderCreationLockUntil: null, orderCreationLockId: null } }
      ).catch(() => {});
    }
  }
}

export async function createInvitationUpgradeOrder(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid invitation ID" });
    }

    const parsed = CreateUpgradeOrderSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid upgrade request",
      });
    }

    if (!isRazorpayConfigured()) {
      return res.status(503).json({
        ok: false,
        error: "Razorpay payment gateway is not configured",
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
    if (invitation.status !== "PUBLISHED" || !invitation.paidPackageCode) {
      return res.status(400).json({
        ok: false,
        error: "Only published paid invitations can be upgraded",
      });
    }

    const { targetPackageCode, targetTemplateSlug } = parsed.data;
    if (targetPackageCode === invitation.paidPackageCode) {
      return res.status(400).json({
        ok: false,
        error: "Invitation is already on this package; same-tier template switches are free",
      });
    }

    const currentPkg = await InvitationPackage.findOne({ code: invitation.paidPackageCode }).lean();
    const targetPkg = await InvitationPackage.findOne({ code: targetPackageCode, active: true }).lean();
    if (!currentPkg || !targetPkg) {
      return res.status(404).json({ ok: false, error: "Package configuration not found" });
    }

    const upgradePaise = targetPkg.pricePaise - currentPkg.pricePaise;
    if (upgradePaise < 0) {
      return res.status(400).json({ ok: false, error: "Downgrading a published package is not allowed" });
    }
    if (upgradePaise === 0) {
      return res.status(400).json({
        ok: false,
        error:
          "Paid upgrade between equal-priced ₹599 packages requires an explicit upgrade fee policy",
      });
    }

    let targetTpl = null;
    if (targetTemplateSlug) {
      targetTpl = await InvitationTemplate.findOne({
        slug: targetTemplateSlug.toLowerCase(),
        active: true,
      }).lean();
      if (!targetTpl) {
        return res.status(404).json({ ok: false, error: "Target template not found or inactive" });
      }
      if (!targetTpl.supportedPackages.includes(targetPkg.code)) {
        return res.status(400).json({
          ok: false,
          error: `Template '${targetTpl.name}' is not supported in ${targetPkg.name}`,
        });
      }
    }

    const upgradeInr = Math.round(upgradePaise / 100);
    const receipt = `upg_${String(invitation._id).slice(-8)}_${Date.now().toString().slice(-6)}`;
    const rzp = getRazorpay();
    const order = await rzp.orders.create({
      amount: upgradePaise,
      currency: targetPkg.currency,
      receipt,
      notes: {
        source: "beplanr_invitation",
        paymentType: "PACKAGE_UPGRADE",
        invitationId: String(invitation._id),
        ownerId: String(req.user.id),
        fromPackageCode: currentPkg.code,
        packageCode: targetPkg.code,
      },
    });

    const paymentDoc = await InvitationPayment.create({
      invitation: invitation._id,
      owner: req.user.id,
      paymentType: "PACKAGE_UPGRADE",
      package: targetPkg._id,
      fromPackageCode: currentPkg.code,
      targetPackageCode: targetPkg.code,
      targetTemplate: targetTpl?._id || null,
      targetTemplateSlug: targetTpl?.slug || "",
      requestedSlug: invitation.slug || "",
      amountInr: upgradeInr,
      amountPaise: upgradePaise,
      currency: targetPkg.currency,
      provider: "razorpay",
      razorpayOrderId: order.id,
      status: "CREATED",
    });

    return res.json({
      ok: true,
      data: {
        paymentId: String(paymentDoc._id),
        orderId: order.id,
        amount: order.amount,
        amountInr: upgradeInr,
        currency: order.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
        fromPackageCode: currentPkg.code,
        targetPackageCode: targetPkg.code,
      },
    });
  } catch (err) {
    console.error("[Invitations] createInvitationUpgradeOrder error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to initialize upgrade payment order" });
  }
}

export async function verifyInvitationPayment(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid invitation ID" });
    }

    const parsed = VerifyPaymentSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: parsed.error.issues[0]?.message || "Missing or invalid Razorpay parameters",
      });
    }

    if (!isRazorpayConfigured()) {
      return res.status(503).json({
        ok: false,
        error: "Razorpay payment gateway is not configured",
      });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;

    await dbConnect();
    const invitation = await Invitation.findById(id).lean();
    if (!invitation) {
      return res.status(404).json({ ok: false, error: "Invitation not found" });
    }
    if (String(invitation.owner) !== String(req.user.id)) {
      return res.status(403).json({ ok: false, error: "Forbidden" });
    }

    const paymentDoc = await InvitationPayment.findOne({
      invitation: invitation._id,
      owner: req.user.id,
      razorpayOrderId: razorpay_order_id,
    });
    if (!paymentDoc) {
      return res.status(404).json({
        ok: false,
        error: "Payment order does not belong to this invitation",
      });
    }

    // Prevent cross-order/cross-invitation replay of a previously used razorpay_payment_id
    const duplicatePayment = await InvitationPayment.findOne({
      razorpayPaymentId: razorpay_payment_id,
      _id: { $ne: paymentDoc._id },
    })
      .select("_id")
      .lean();
    if (duplicatePayment) {
      return res.status(409).json({
        ok: false,
        error: "Duplicate Razorpay payment ID detected",
      });
    }

    if (paymentDoc.status === "DUPLICATE_CAPTURE_REQUIRES_REFUND") {
      return res.status(409).json({
        ok: false,
        duplicateCaptureRequiresRefund: true,
        error:
          "This invitation was already published via another paid order. This duplicate payment has been flagged for refund.",
      });
    }

    // Idempotent fast-path if already verified
    if (paymentDoc.status === "PAID") {
      if (paymentDoc.razorpayPaymentId && paymentDoc.razorpayPaymentId !== razorpay_payment_id) {
        return res.status(409).json({
          ok: false,
          error: "Order is already verified against a different payment ID",
        });
      }
      const applyRes = await applyVerifiedPaymentState(invitation, paymentDoc);
      if (applyRes.outcome === "duplicate_capture_conflict") {
        return res.status(409).json({
          ok: false,
          duplicateCaptureRequiresRefund: true,
          error:
            "This invitation was already published via another paid order. This duplicate payment has been flagged for refund.",
        });
      }
      const finalized = applyRes.invitation;
      return res.json({
        ok: true,
        idempotent: true,
        data: {
          status: finalized.status,
          slug: finalized.slug,
          publicUrl: finalized.slug ? buildPublicInvitationUrl(finalized.slug) : null,
          paidPackageCode: finalized.paidPackageCode,
          paymentStatus: paymentDoc.status,
        },
      });
    }

    // 1. Constant-time HMAC-SHA256 verification
    const signatureValid = verifyRazorpaySignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!signatureValid) {
      await InvitationPayment.updateOne(
        { _id: paymentDoc._id, status: { $in: ["CREATED", "PENDING"] } },
        {
          $set: {
            status: "FAILED",
            failureReason: "Razorpay signature verification failed",
          },
        }
      );
      return res.status(400).json({ ok: false, error: "Invalid Razorpay payment signature" });
    }

    // 2. Server-side Razorpay Payment fetch verification (status, order_id, amount, currency)
    let fetchedPayment;
    try {
      fetchedPayment = await getRazorpay().payments.fetch(razorpay_payment_id);
    } catch (rzpErr) {
      console.error("[Invitations] Razorpay payments.fetch failed:", rzpErr.message);
      return res.status(502).json({
        ok: false,
        error: "Unable to confirm payment state with Razorpay right now",
      });
    }

    if (!fetchedPayment || fetchedPayment.order_id !== paymentDoc.razorpayOrderId) {
      await InvitationPayment.updateOne(
        { _id: paymentDoc._id, status: { $in: ["CREATED", "PENDING"] } },
        {
          $set: {
            status: "FAILED",
            failureReason: "Payment order ID mismatch at gateway",
          },
        }
      );
      return res.status(400).json({ ok: false, error: "Payment order mismatch" });
    }

    const fetchedAmount = Number(fetchedPayment.amount);
    const fetchedCurrency = String(fetchedPayment.currency || "").toUpperCase();
    if (fetchedAmount !== Number(paymentDoc.amountPaise) || fetchedCurrency !== paymentDoc.currency) {
      await InvitationPayment.updateOne(
        { _id: paymentDoc._id, status: { $in: ["CREATED", "PENDING"] } },
        {
          $set: {
            status: "FAILED",
            failureReason: "Payment amount or currency mismatch",
            gatewayDetails: {
              status: String(fetchedPayment.status || ""),
              method: String(fetchedPayment.method || ""),
              captured: Boolean(fetchedPayment.captured),
              fetchedAmountPaise: Number.isFinite(fetchedAmount) ? fetchedAmount : 0,
              fetchedCurrency,
            },
          },
        }
      );
      return res.status(400).json({ ok: false, error: "Payment amount or currency mismatch" });
    }

    const isCaptured = fetchedPayment.status === "captured" || Boolean(fetchedPayment.captured);
    if (!isCaptured) {
      await InvitationPayment.updateOne(
        { _id: paymentDoc._id, status: { $in: ["CREATED", "PENDING"] } },
        {
          $set: {
            status: fetchedPayment.status === "authorized" ? "PENDING" : "FAILED",
            failureReason: `Gateway payment status is '${fetchedPayment.status || "unknown"}'`,
          },
        }
      );
      return res.status(402).json({
        ok: false,
        error: "Payment has not been captured by Razorpay",
      });
    }

    // 3. Atomic single-winner transition to PAID (supports late captures of EXPIRED/SUPERSEDED orders)
    let updatedPayment;
    try {
      updatedPayment = await InvitationPayment.findOneAndUpdate(
        {
          _id: paymentDoc._id,
          status: { $in: ["CREATED", "PENDING", "FAILED", "EXPIRED", "SUPERSEDED"] },
        },
        {
          $set: {
            status: "PAID",
            razorpayPaymentId: razorpay_payment_id,
            razorpaySignature: razorpay_signature,
            verifiedVia: "verify_endpoint",
            failureReason: "",
            gatewayDetails: {
              status: String(fetchedPayment.status || "captured"),
              method: String(fetchedPayment.method || ""),
              captured: true,
              fetchedAmountPaise: fetchedAmount,
              fetchedCurrency,
            },
            paidAt: new Date(),
          },
        },
        { new: true }
      ).lean();
    } catch (err) {
      if (err?.code === 11000) {
        return res.status(409).json({ ok: false, error: "Duplicate Razorpay payment ID detected" });
      }
      throw err;
    }

    if (!updatedPayment) {
      // Lost race cleanly to webhook or concurrent verify
      const latestDoc = await InvitationPayment.findById(paymentDoc._id).lean();
      if (latestDoc?.status === "DUPLICATE_CAPTURE_REQUIRES_REFUND") {
        return res.status(409).json({
          ok: false,
          duplicateCaptureRequiresRefund: true,
          error:
            "This invitation was already published via another paid order. This duplicate payment has been flagged for refund.",
        });
      }
      if (latestDoc?.status === "PAID" && latestDoc.razorpayPaymentId === razorpay_payment_id) {
        const applyRes = await applyVerifiedPaymentState(invitation, latestDoc);
        if (applyRes.outcome === "duplicate_capture_conflict") {
          return res.status(409).json({
            ok: false,
            duplicateCaptureRequiresRefund: true,
            error:
              "This invitation was already published via another paid order. This duplicate payment has been flagged for refund.",
          });
        }
        const finalized = applyRes.invitation;
        return res.json({
          ok: true,
          idempotent: true,
          data: {
            status: finalized.status,
            slug: finalized.slug,
            publicUrl: finalized.slug ? buildPublicInvitationUrl(finalized.slug) : null,
            paidPackageCode: finalized.paidPackageCode,
            paymentStatus: latestDoc.status,
          },
        });
      }
      return res.status(409).json({ ok: false, error: "Payment state changed concurrently" });
    }

    const applyRes = await applyVerifiedPaymentState(invitation, updatedPayment);
    if (applyRes.outcome === "duplicate_capture_conflict") {
      return res.status(409).json({
        ok: false,
        duplicateCaptureRequiresRefund: true,
        error:
          "This invitation was already published via another paid order. This duplicate payment has been flagged for refund.",
      });
    }

    const finalized = applyRes.invitation;
    if (applyRes.outcome === "published" || applyRes.outcome === "upgraded") {
      sendInvitationConfirmationEmailAsync({ invitation: finalized, paymentDoc: updatedPayment });
    }

    return res.json({
      ok: true,
      ...(applyRes.outcome === "idempotent_winner" ? { idempotent: true } : {}),
      data: {
        status: finalized.status,
        slug: finalized.slug,
        publicUrl: finalized.slug ? buildPublicInvitationUrl(finalized.slug) : null,
        paidPackageCode: finalized.paidPackageCode,
        paymentStatus: updatedPayment.status,
      },
    });
  } catch (err) {
    console.error("[Invitations] verifyInvitationPayment error:", err.message);
    return res.status(500).json({ ok: false, error: "Payment verification failed" });
  }
}

export async function publishInvitation(req, res) {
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
    if (invitation.status === "ARCHIVED_BY_ADMIN") {
      return res.status(403).json({ ok: false, error: "Invitation has been archived by admin" });
    }

    const verifiedInitialPayment = await InvitationPayment.findOne({
      invitation: invitation._id,
      owner: req.user.id,
      paymentType: "INITIAL_PUBLISH",
      status: "PAID",
    })
      .sort({ paidAt: -1 })
      .lean();

    if (!verifiedInitialPayment) {
      return res.status(402).json({
        ok: false,
        error: "Verified Razorpay payment is required before publishing",
      });
    }

    const applyRes = await applyVerifiedPaymentState(invitation, verifiedInitialPayment);
    if (applyRes.outcome === "duplicate_capture_conflict") {
      return res.status(409).json({
        ok: false,
        duplicateCaptureRequiresRefund: true,
        error: "Invitation already published via another verified payment",
      });
    }
    const finalized = applyRes.invitation;
    return res.json({
      ok: true,
      data: {
        status: finalized.status,
        slug: finalized.slug,
        publicUrl: finalized.slug ? buildPublicInvitationUrl(finalized.slug) : null,
        publishedAt: finalized.publishedAt,
        paidPackageCode: finalized.paidPackageCode,
      },
    });
  } catch (err) {
    console.error("[Invitations] publishInvitation error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to publish invitation" });
  }
}

export async function reportInvitationPaymentFailure(req, res) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, error: "Invalid invitation ID" });
    }

    const parsed = ReportFailureSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: "Invalid failure report payload" });
    }

    await dbConnect();
    const invitation = await Invitation.findById(id).lean();
    if (!invitation) {
      return res.status(404).json({ ok: false, error: "Invitation not found" });
    }
    if (String(invitation.owner) !== String(req.user.id)) {
      return res.status(403).json({ ok: false, error: "Forbidden" });
    }

    const reason = sanitizePlainText(parsed.data.reason || "Payment cancelled or failed", 240);
    const paymentFilter = {
      invitation: invitation._id,
      owner: req.user.id,
      status: { $in: ["CREATED", "PENDING"] },
      ...(parsed.data.razorpay_order_id
        ? { razorpayOrderId: parsed.data.razorpay_order_id }
        : {}),
    };

    const paymentUpdate = await InvitationPayment.findOneAndUpdate(
      paymentFilter,
      { $set: { status: "FAILED", failureReason: reason } },
      { sort: { createdAt: -1 }, new: true }
    ).lean();

    if (invitation.status === "PAYMENT_PENDING") {
      await Invitation.updateOne(
        { _id: invitation._id, status: "PAYMENT_PENDING" },
        { $set: { status: "DRAFT" } }
      );
    }

    return res.json({
      ok: true,
      data: {
        recorded: Boolean(paymentUpdate),
        invitationStatus: invitation.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
      },
    });
  } catch (err) {
    console.error("[Invitations] reportInvitationPaymentFailure error:", err.message);
    return res.status(500).json({ ok: false, error: "Failed to record payment failure" });
  }
}

export async function handleInvitationRazorpayWebhook(req, res) {
  try {
    if (!isRazorpayWebhookConfigured()) {
      return res.status(503).json({
        ok: false,
        error: "Razorpay webhook verification is not configured",
      });
    }

    const signature = String(req.headers["x-razorpay-signature"] || "").trim();
    const rawBody = req.body;
    const isValidSig = verifyRazorpayWebhookSignature({ rawBody, signature });
    if (!isValidSig) {
      return res.status(400).json({ ok: false, error: "Invalid Razorpay webhook signature" });
    }

    let payload;
    try {
      const jsonText = Buffer.isBuffer(rawBody) ? rawBody.toString("utf8") : String(rawBody || "");
      payload = JSON.parse(jsonText);
    } catch {
      return res.status(400).json({ ok: false, error: "Malformed JSON webhook payload" });
    }

    const eventType = payload?.event;
    const eventId = String(req.headers["x-razorpay-event-id"] || "").trim();
    const paymentEntity = payload?.payload?.payment?.entity;
    const orderEntity = payload?.payload?.order?.entity;

    const orderId = paymentEntity?.order_id || orderEntity?.id || "";
    const paymentId = paymentEntity?.id || "";
    if (!orderId) {
      return res.status(200).json({ ok: true, ignored: true });
    }

    await dbConnect();
    const paymentDoc = await InvitationPayment.findOne({ razorpayOrderId: orderId });
    if (!paymentDoc) {
      // Belongs to another module (e.g., Events/Bookings) or unknown order.
      return res.status(200).json({ ok: true, ignored: true });
    }

    if (eventId && Array.isArray(paymentDoc.webhookEventIds) && paymentDoc.webhookEventIds.includes(eventId)) {
      return res.status(200).json({ ok: true, idempotent: true });
    }

    if (eventType === "payment.failed") {
      if (!["PAID", "DUPLICATE_CAPTURE_REQUIRES_REFUND", "REFUNDED"].includes(paymentDoc.status)) {
        const updateOps = {
          $set: {
            status: "FAILED",
            failureReason: sanitizePlainText(
              paymentEntity?.error_description || "Payment failed at Razorpay",
              240
            ),
          },
        };
        if (eventId) updateOps.$addToSet = { webhookEventIds: eventId };

        await InvitationPayment.updateOne(
          { _id: paymentDoc._id, status: { $in: ["CREATED", "PENDING"] } },
          updateOps
        );
        await Invitation.updateOne(
          {
            _id: paymentDoc.invitation,
            status: "PAYMENT_PENDING",
            "activeInitialOrder.orderId": paymentDoc.razorpayOrderId,
          },
          { $set: { status: "DRAFT" } }
        );
      }
      return res.status(200).json({ ok: true, handled: "payment.failed" });
    }

    if (eventType === "payment.captured" || eventType === "order.paid") {
      const paidAmount = Number(paymentEntity?.amount ?? orderEntity?.amount_paid ?? 0);
      const paidCurrency = String(paymentEntity?.currency ?? orderEntity?.currency ?? "").toUpperCase();

      if (paidAmount !== Number(paymentDoc.amountPaise) || paidCurrency !== paymentDoc.currency) {
        return res.status(400).json({ ok: false, error: "Webhook amount or currency mismatch" });
      }

      if (paymentDoc.status === "DUPLICATE_CAPTURE_REQUIRES_REFUND") {
        return res.status(200).json({
          ok: true,
          conflictFlagged: true,
          requiresRefund: true,
          idempotent: true,
        });
      }

      if (paymentId) {
        const duplicate = await InvitationPayment.findOne({
          razorpayPaymentId: paymentId,
          _id: { $ne: paymentDoc._id },
        })
          .select("_id")
          .lean();
        if (duplicate) {
          return res.status(409).json({ ok: false, error: "Duplicate Razorpay payment ID" });
        }
      }

      const setPayload = {
        status: "PAID",
        verifiedVia: paymentDoc.verifiedVia || "webhook",
        failureReason: "",
        gatewayDetails: {
          status: String(paymentEntity?.status || "captured"),
          method: String(paymentEntity?.method || ""),
          captured: true,
          fetchedAmountPaise: paidAmount,
          fetchedCurrency: paidCurrency,
        },
        paidAt: paymentDoc.paidAt || new Date(),
      };
      if (paymentId) setPayload.razorpayPaymentId = paymentId;

      const updatedPayment = await InvitationPayment.findOneAndUpdate(
        {
          _id: paymentDoc._id,
          status: { $in: ["CREATED", "PENDING", "FAILED", "EXPIRED", "SUPERSEDED"] },
        },
        {
          $set: setPayload,
          ...(eventId ? { $addToSet: { webhookEventIds: eventId } } : {}),
        },
        { new: true }
      ).lean();

      const activePayment = updatedPayment || (await InvitationPayment.findById(paymentDoc._id).lean());
      if (activePayment?.status === "PAID") {
        const invitation = await Invitation.findById(activePayment.invitation).lean();
        if (invitation) {
          const applyRes = await applyVerifiedPaymentState(invitation, activePayment);
          if (applyRes.outcome === "duplicate_capture_conflict") {
            return res.status(200).json({
              ok: true,
              handled: eventType,
              conflictFlagged: true,
              requiresRefund: true,
            });
          }
          if (updatedPayment && (applyRes.outcome === "published" || applyRes.outcome === "upgraded")) {
            sendInvitationConfirmationEmailAsync({
              invitation: applyRes.invitation,
              paymentDoc: updatedPayment,
            });
          }
        }
      }

      return res.status(200).json({ ok: true, handled: eventType });
    }

    return res.status(200).json({ ok: true, ignored: true });
  } catch (err) {
    console.error("[Invitations] Webhook processing error:", err.message);
    return res.status(500).json({ ok: false, error: "Webhook processing error" });
  }
}
