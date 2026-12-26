import express from "express";
import { requireAuth, requireRole, requireApprovedVendor } from "../middleware/auth.js";
import {
  getMyHomeSetupProfile,
  saveHomeSetupOnboarding,
  updateHomeSetupProfile,
  getMyServices,
  getVendorHomeSetupStats,
  createService,
  updateService,
  deleteService,
  getPublicCategories,
  getPublicServices,
} from "../controllers/homeSetupVendorController.js";

const router = express.Router();
const vendorAuth = [requireAuth, requireRole("user", "vendor", "admin")];
const approvedVendorAuth = [requireAuth, requireRole("vendor", "admin"), requireApprovedVendor];

// Public (customer-side)
router.get("/categories", getPublicCategories);
router.get("/services", getPublicServices);

// Vendor-protected
router.get("/profile", ...vendorAuth, getMyHomeSetupProfile);
router.post("/onboard", ...approvedVendorAuth, saveHomeSetupOnboarding);
router.put("/profile", ...approvedVendorAuth, updateHomeSetupProfile);

router.get("/my-services", ...vendorAuth, getMyServices);
router.get("/stats", ...vendorAuth, getVendorHomeSetupStats);
router.post("/services", ...approvedVendorAuth, createService);
router.put("/services/:id", ...approvedVendorAuth, updateService);
router.delete("/services/:id", ...approvedVendorAuth, deleteService);

export default router;
