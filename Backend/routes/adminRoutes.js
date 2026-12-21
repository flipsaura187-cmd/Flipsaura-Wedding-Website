import express from "express";
import {
  getAdminMehandis,
  getAdminMehandiDetail,
  createAdminMehandi,
  updateAdminMehandi,
  deleteAdminMehandi,
  toggleAdminMehandiStatus,
} from "../controllers/adminMehandiController.js";
import {
  getAdminHomeSetups,
  getAdminHomeSetupDetail,
  createAdminHomeSetup,
  updateAdminHomeSetup,
  deleteAdminHomeSetup,
} from "../controllers/adminHomeSetupController.js";
import {
  getAdminPlanningDecors,
  getAdminPlanningDecorDetail,
  createAdminPlanningDecor,
  updateAdminPlanningDecor,
  deleteAdminPlanningDecor,
} from "../controllers/adminPlanningDecorController.js";
import {
  getAdminCaterings,
  getAdminCateringDetail,
  createAdminCatering,
  updateAdminCatering,
  deleteAdminCatering,
} from "../controllers/adminCateringController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  getAdminStats,
  getUsers,
  updateUser,
  deleteUser,
  getAdminBlogs,
  getAdminVendors,
  getAdminVendorDetail,
  reviewAdminVendorDocument,
  reviewAdminVendorBank,
  updateAdminVendorStatus,
  sendAdminVendorLogin,
} from "../controllers/adminController.js";

import {
  getAdminHotels,
  getAdminHotelDetail,
  createAdminHotel,
  updateAdminHotel,
  deleteAdminHotel,
} from "../controllers/adminHotelController.js";

import {
  getAdminVenues,
  getAdminVenueDetail,
  createAdminVenue,
  updateAdminVenue,
  deleteAdminVenue,
} from "../controllers/adminVenueController.js";

import {
  getAdminPhotographies,
  getAdminPhotographyDetail,
  createAdminPhotography,
  updateAdminPhotography,
  deleteAdminPhotography,
} from "../controllers/adminPhotographyController.js";
import {
  getAdminMakeups,
  deleteAdminMakeup,
  toggleAdminMakeupStatus,
} from "../controllers/adminMakeupController.js";
import { createInvitationRateLimiter } from "../lib/invitationRateLimit.js";
import {
  createAdminKnowledgeEntry,
  deleteAdminKnowledgeEntry,
  getAdminAiAnalytics,
  listAdminKnowledgeEntries,
  seedVerifiedKnowledgeDefaults,
  toggleAdminKnowledgeEntry,
  updateAdminKnowledgeEntry,
} from "../controllers/adminAiController.js";
import {
  getAdminInvitations,
  getAdminInvitationDetail,
  createAdminInvitation,
  updateAdminInvitation,
  publishAdminInvitation,
  toggleAdminInvitationStatus,
  deleteAdminInvitation,
  getAdminInvitationCatalog,
  createAdminInvitationTemplate,
  updateAdminInvitationTemplate,
  toggleAdminInvitationTemplateStatus,
  updateAdminInvitationPackage,
} from "../controllers/adminInvitationController.js";
import { getAdminPayments } from "../controllers/adminPaymentsController.js";

const router = express.Router();
const adminOnly = [requireAuth, requireRole("admin")];
const adminAiLimiter = createInvitationRateLimiter({
  scope: "admin_ai_ops",
  windowMs: 60_000,
  max: 90,
  outagePolicy: "bounded_memory",
});

// General Admin Routes
router.get("/stats", ...adminOnly, getAdminStats);
router.get("/payments", ...adminOnly, getAdminPayments);
router.get("/users", ...adminOnly, getUsers);
router.put("/users", ...adminOnly, updateUser);
router.delete("/users/:id", ...adminOnly, deleteUser);
router.get("/blogs", ...adminOnly, getAdminBlogs);

// Vendor Management Routes
router.get("/vendors", ...adminOnly, getAdminVendors);
router.get("/vendors/:id", ...adminOnly, getAdminVendorDetail);
router.put("/vendors/:id/documents/:docType", ...adminOnly, reviewAdminVendorDocument);
router.put("/vendors/:id/bank-details", ...adminOnly, reviewAdminVendorBank);
router.put("/vendors/:id/status", ...adminOnly, updateAdminVendorStatus);
router.post("/vendors/:id/send-login", ...adminOnly, sendAdminVendorLogin);

// Hotel & Room Management Routes
router.get("/hotels", ...adminOnly, getAdminHotels);
router.get("/hotels/:id", ...adminOnly, getAdminHotelDetail);
router.post("/hotels", ...adminOnly, createAdminHotel);
router.put("/hotels/:id", ...adminOnly, updateAdminHotel);
router.delete("/hotels/:id", ...adminOnly, deleteAdminHotel);

// Venue Management Routes
router.get("/venues", ...adminOnly, getAdminVenues);
router.get("/venues/:id", ...adminOnly, getAdminVenueDetail);
router.post("/venues", ...adminOnly, createAdminVenue);
router.put("/venues/:id", ...adminOnly, updateAdminVenue);
router.delete("/venues/:id", ...adminOnly, deleteAdminVenue);

// Photography Management Routes
router.get("/photography", ...adminOnly, getAdminPhotographies);
router.get("/photography/:id", ...adminOnly, getAdminPhotographyDetail);
router.post("/photography", ...adminOnly, createAdminPhotography);
router.put("/photography/:id", ...adminOnly, updateAdminPhotography);
router.delete("/photography/:id", ...adminOnly, deleteAdminPhotography);


// Mehandi Management Routes
router.get("/mehandi", ...adminOnly, getAdminMehandis);
router.get("/mehandi/:id", ...adminOnly, getAdminMehandiDetail);
router.post("/mehandi", ...adminOnly, createAdminMehandi);
router.put("/mehandi/:id", ...adminOnly, updateAdminMehandi);
router.delete("/mehandi/:id", ...adminOnly, deleteAdminMehandi);
router.patch("/mehandi/:id/toggle", ...adminOnly, toggleAdminMehandiStatus);

// Makeup Artist Management Routes
router.get("/makeup", ...adminOnly, getAdminMakeups);
router.delete("/makeup/:id", ...adminOnly, deleteAdminMakeup);
router.patch("/makeup/:id/toggle", ...adminOnly, toggleAdminMakeupStatus);

// Home Setup & Event Services Routes
router.get("/home-setup", ...adminOnly, getAdminHomeSetups);
router.get("/home-setup/:id", ...adminOnly, getAdminHomeSetupDetail);
router.post("/home-setup", ...adminOnly, createAdminHomeSetup);
router.put("/home-setup/:id", ...adminOnly, updateAdminHomeSetup);
router.delete("/home-setup/:id", ...adminOnly, deleteAdminHomeSetup);

// Planning & Decor Routes
router.get("/planning-decor", ...adminOnly, getAdminPlanningDecors);
router.get("/planning-decor/:id", ...adminOnly, getAdminPlanningDecorDetail);
router.post("/planning-decor", ...adminOnly, createAdminPlanningDecor);
router.put("/planning-decor/:id", ...adminOnly, updateAdminPlanningDecor);
router.delete("/planning-decor/:id", ...adminOnly, deleteAdminPlanningDecor);

// Food / Catering Routes
router.get("/catering", ...adminOnly, getAdminCaterings);
router.get("/catering/:id", ...adminOnly, getAdminCateringDetail);
router.post("/catering", ...adminOnly, createAdminCatering);
router.put("/catering/:id", ...adminOnly, updateAdminCatering);
router.delete("/catering/:id", ...adminOnly, deleteAdminCatering);

// AI Assistant FAQ Knowledge Manager & Analytics (Admin-only)
router.get("/ai/knowledge", ...adminOnly, adminAiLimiter, listAdminKnowledgeEntries);
router.post("/ai/knowledge", ...adminOnly, adminAiLimiter, createAdminKnowledgeEntry);
router.post("/ai/knowledge/seed-verified", ...adminOnly, adminAiLimiter, seedVerifiedKnowledgeDefaults);
router.put("/ai/knowledge/:id", ...adminOnly, adminAiLimiter, updateAdminKnowledgeEntry);
router.patch("/ai/knowledge/:id/toggle", ...adminOnly, adminAiLimiter, toggleAdminKnowledgeEntry);
router.delete("/ai/knowledge/:id", ...adminOnly, adminAiLimiter, deleteAdminKnowledgeEntry);
router.get("/ai/analytics", ...adminOnly, adminAiLimiter, getAdminAiAnalytics);

// Digital Invitations & Catalog Routes (Admin-only)
router.get("/invitations", ...adminOnly, getAdminInvitations);
router.get("/invitations/catalog", ...adminOnly, getAdminInvitationCatalog);
router.post("/invitations/templates", ...adminOnly, createAdminInvitationTemplate);
router.put("/invitations/templates/:id", ...adminOnly, updateAdminInvitationTemplate);
router.patch("/invitations/templates/:id/toggle", ...adminOnly, toggleAdminInvitationTemplateStatus);
router.put("/invitations/packages/:id", ...adminOnly, updateAdminInvitationPackage);
router.post("/invitations", ...adminOnly, createAdminInvitation);
router.get("/invitations/:id", ...adminOnly, getAdminInvitationDetail);
router.put("/invitations/:id", ...adminOnly, updateAdminInvitation);
router.post("/invitations/:id/publish", ...adminOnly, publishAdminInvitation);
router.patch("/invitations/:id/toggle", ...adminOnly, toggleAdminInvitationStatus);
router.delete("/invitations/:id", ...adminOnly, deleteAdminInvitation);

export default router;
