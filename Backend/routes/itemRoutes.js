import express from "express";
import { requireAuth, requireRole, requireApprovedVendor } from "../middleware/auth.js";
import {
  getItems,
  getFilterOptions,
  reverseGeocodeLocation,
  createItem,
  getItem,
  updateItem,
  updateItemPricing,
  deleteItem,
} from "../controllers/itemController.js";
import {
  getMusicItemAvailability,
  updateMusicItemAvailability,
  getItemSchedule,
  updateItemSchedule,
} from "../controllers/musicAvailabilityController.js";

const router = express.Router();

router.get("/", getItems);
router.get("/filter-options", getFilterOptions);
router.get("/reverse-geocode", reverseGeocodeLocation);
router.post("/", requireAuth, requireRole("admin", "vendor"), requireApprovedVendor, createItem);
router.get("/:id/availability", getMusicItemAvailability);
router.put("/:id/availability", requireAuth, requireApprovedVendor, updateMusicItemAvailability);
router.get("/:id/schedule", getItemSchedule);
router.put("/:id/schedule", requireAuth, requireApprovedVendor, updateItemSchedule);
router.patch("/:id/pricing", requireAuth, requireApprovedVendor, updateItemPricing);
router.put("/:id/pricing", requireAuth, requireApprovedVendor, updateItemPricing);
router.get("/:id", getItem);
router.put("/:id", requireAuth, requireApprovedVendor, updateItem);
router.delete("/:id", requireAuth, requireApprovedVendor, deleteItem);

export default router;
