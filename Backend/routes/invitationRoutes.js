import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { createInvitationRateLimiter } from "../lib/invitationRateLimit.js";
import {
  listActivePackages,
  listActiveTemplates,
  getTemplateDetails,
  listPublicShowcaseInvitations,
  checkSlugAvailability,
  createInvitationDraft,
  listMyInvitations,
  getMyInvitationDetails,
  getMyInvitationPreview,
  updateMyInvitation,
  switchPublishedTemplateSameTier,
  deleteDraftInvitation,
  getPublicInvitation,
  getInvitationOpenGraph,
  getInvitationShareInfo,
  createOrGetPreviewShareLink,
  getSharedPreviewByToken,
  createInvitationUploadSignature,
} from "../controllers/invitationController.js";
import {
  createInvitationOrder,
  createInvitationUpgradeOrder,
  verifyInvitationPayment,
  publishInvitation,
  reportInvitationPaymentFailure,
} from "../controllers/invitationPaymentController.js";
import {
  submitPublicInvitationRsvp,
  listPublicInvitationWishes,
  submitPublicInvitationWish,
  getOwnerInvitationResponses,
  deleteOwnerInvitationRsvp,
  deleteOwnerInvitationWish,
} from "../controllers/invitationRsvpController.js";

const router = express.Router();

export { createInvitationRateLimiter };

const publicReadLimiter = createInvitationRateLimiter({
  scope: "public_read",
  windowMs: 60_000,
  max: 120,
  outagePolicy: "bounded_memory",
});
const slugCheckLimiter = createInvitationRateLimiter({
  scope: "slug_check",
  windowMs: 60_000,
  max: 30,
  outagePolicy: "bounded_memory",
});
const draftWriteLimiter = createInvitationRateLimiter({
  scope: "draft_write",
  windowMs: 60_000,
  max: 40,
  outagePolicy: "bounded_memory",
});
const uploadSignatureLimiter = createInvitationRateLimiter({
  scope: "upload_sig",
  windowMs: 60_000,
  max: 20,
  outagePolicy: "bounded_memory",
});
const paymentLimiter = createInvitationRateLimiter({
  scope: "payment",
  windowMs: 60_000,
  max: 12,
  outagePolicy: "bounded_memory",
});
const guestSubmitLimiter = createInvitationRateLimiter({
  scope: "guest_submit",
  windowMs: 60_000,
  max: 10,
  outagePolicy: "bounded_memory",
});

// 1. Public Catalog & Published Invitation Endpoints
router.get("/packages", publicReadLimiter, listActivePackages);
router.get("/templates", publicReadLimiter, listActiveTemplates);
router.get("/templates/:slug", publicReadLimiter, getTemplateDetails);
router.get("/showcase", publicReadLimiter, listPublicShowcaseInvitations);
router.get("/preview/:token", publicReadLimiter, getSharedPreviewByToken);
router.get("/public/:slug", publicReadLimiter, getPublicInvitation);
router.post("/public/:slug/rsvp", publicReadLimiter, guestSubmitLimiter, submitPublicInvitationRsvp);
router.get("/public/:slug/wishes", publicReadLimiter, listPublicInvitationWishes);
router.post("/public/:slug/wishes", publicReadLimiter, guestSubmitLimiter, submitPublicInvitationWish);
router.get("/og/:slug", publicReadLimiter, getInvitationOpenGraph);

// 2. Authenticated Builder & Media Upload Static Endpoints
router.get("/slug-availability", requireAuth, slugCheckLimiter, checkSlugAvailability);
router.get("/my", requireAuth, publicReadLimiter, listMyInvitations);
router.post("/upload-signature", requireAuth, uploadSignatureLimiter, createInvitationUploadSignature);
router.post("/", requireAuth, draftWriteLimiter, createInvitationDraft);

// 3. Authenticated Owner Invitation Instance Endpoints (placed after static segments)
router.get("/:id", requireAuth, publicReadLimiter, getMyInvitationDetails);
router.get("/:id/preview", requireAuth, publicReadLimiter, getMyInvitationPreview);
router.post("/:id/preview-share", requireAuth, draftWriteLimiter, createOrGetPreviewShareLink);
router.patch("/:id", requireAuth, draftWriteLimiter, updateMyInvitation);
router.delete("/:id", requireAuth, draftWriteLimiter, deleteDraftInvitation);
router.post("/:id/switch-template", requireAuth, draftWriteLimiter, switchPublishedTemplateSameTier);
router.get("/:id/share", requireAuth, publicReadLimiter, getInvitationShareInfo);
router.get("/:id/responses", requireAuth, publicReadLimiter, getOwnerInvitationResponses);
router.delete("/:id/rsvps/:rsvpId", requireAuth, draftWriteLimiter, deleteOwnerInvitationRsvp);
router.delete("/:id/wishes/:wishId", requireAuth, draftWriteLimiter, deleteOwnerInvitationWish);

// 4. Hardened Payment, Upgrade & Publishing Endpoints
router.post("/:id/payment/create-order", requireAuth, paymentLimiter, createInvitationOrder);
router.post("/:id/payment/verify", requireAuth, paymentLimiter, verifyInvitationPayment);
router.post("/:id/payment/failure", requireAuth, paymentLimiter, reportInvitationPaymentFailure);
router.post("/:id/publish", requireAuth, paymentLimiter, publishInvitation);
router.post("/:id/upgrade/create-order", requireAuth, paymentLimiter, createInvitationUpgradeOrder);

export default router;
