import express from "express";
import { requireAuth, requireRole, requireApprovedVendor } from "../middleware/auth.js";
import { getVendorStats } from "../controllers/adminController.js";
import {
  getVendorProfile,
  updateVendorProfile,
  uploadOrUpdateDocument,
  updateBankDetails,
  addPortfolioItem,
  updatePortfolioItem,
  deletePortfolioItem,
  submitForVerification,
  getVendorStatus,
} from "../controllers/vendorController.js";
import {
  createAdminVenue,
  updateAdminVenue,
  deleteAdminVenue,
} from "../controllers/adminVenueController.js";
import {
  createAdminHotel,
  updateAdminHotel,
  deleteAdminHotel,
} from "../controllers/adminHotelController.js";
import {
  createAdminPhotography,
  updateAdminPhotography,
  deleteAdminPhotography,
} from "../controllers/adminPhotographyController.js";
import {
  createAdminMehandi,
  updateAdminMehandi,
  deleteAdminMehandi,
} from "../controllers/adminMehandiController.js";
import {
  createAdminHomeSetup,
  updateAdminHomeSetup,
  deleteAdminHomeSetup,
} from "../controllers/adminHomeSetupController.js";
import {
  createAdminPlanningDecor,
  updateAdminPlanningDecor,
  deleteAdminPlanningDecor,
} from "../controllers/adminPlanningDecorController.js";
import {
  createAdminCatering,
  updateAdminCatering,
  deleteAdminCatering,
} from "../controllers/adminCateringController.js";

const router = express.Router();
const vendorAuth = [requireAuth, requireRole("user", "vendor", "admin")];
const approvedVendorAuth = [requireAuth, requireRole("vendor", "admin"), requireApprovedVendor];

// Profile & Completion
router.get("/profile", ...vendorAuth, getVendorProfile);
router.put("/profile", ...vendorAuth, updateVendorProfile);
router.get("/status", ...vendorAuth, getVendorStatus);

// KYC Documents
router.post("/document", ...vendorAuth, uploadOrUpdateDocument);

// Bank Details
router.put("/bank-details", ...vendorAuth, updateBankDetails);

// Portfolio
router.post("/portfolio", ...vendorAuth, addPortfolioItem);
router.put("/portfolio/:id", ...vendorAuth, updatePortfolioItem);
router.delete("/portfolio/:id", ...vendorAuth, deletePortfolioItem);

// Submission for Verification
router.post("/submit-verification", ...vendorAuth, submitForVerification);

// Vendor Stats
router.get("/stats", ...vendorAuth, getVendorStats);

// Specialized Vendor Service CRUD (Locked until Admin approval)
// Venues
router.post("/venues", ...approvedVendorAuth, createAdminVenue);
router.put("/venues/:id", ...approvedVendorAuth, updateAdminVenue);
router.delete("/venues/:id", ...approvedVendorAuth, deleteAdminVenue);

// Hotels
router.post("/hotels", ...approvedVendorAuth, createAdminHotel);
router.put("/hotels/:id", ...approvedVendorAuth, updateAdminHotel);
router.delete("/hotels/:id", ...approvedVendorAuth, deleteAdminHotel);

// Photography
router.post("/photography", ...approvedVendorAuth, createAdminPhotography);
router.put("/photography/:id", ...approvedVendorAuth, updateAdminPhotography);
router.delete("/photography/:id", ...approvedVendorAuth, deleteAdminPhotography);

// Mehandi
router.post("/mehandi", ...approvedVendorAuth, createAdminMehandi);
router.put("/mehandi/:id", ...approvedVendorAuth, updateAdminMehandi);
router.delete("/mehandi/:id", ...approvedVendorAuth, deleteAdminMehandi);

// Home Setup & Event Services
router.post("/home-setup", ...approvedVendorAuth, createAdminHomeSetup);
router.put("/home-setup/:id", ...approvedVendorAuth, updateAdminHomeSetup);
router.delete("/home-setup/:id", ...approvedVendorAuth, deleteAdminHomeSetup);

// Planning & Decor
router.post("/planning-decor", ...approvedVendorAuth, createAdminPlanningDecor);
router.put("/planning-decor/:id", ...approvedVendorAuth, updateAdminPlanningDecor);
router.delete("/planning-decor/:id", ...approvedVendorAuth, deleteAdminPlanningDecor);

// Food / Catering
router.post("/catering", ...approvedVendorAuth, createAdminCatering);
router.put("/catering/:id", ...approvedVendorAuth, updateAdminCatering);
router.delete("/catering/:id", ...approvedVendorAuth, deleteAdminCatering);

export default router;
