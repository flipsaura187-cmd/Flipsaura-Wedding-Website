import express from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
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
router.post("/", requireAuth, requireRole("admin", "vendor"), createItem);
router.get("/:id/availability", getMusicItemAvailability);
router.put("/:id/availability", requireAuth, updateMusicItemAvailability);
router.get("/:id/schedule", getItemSchedule);
router.put("/:id/schedule", requireAuth, updateItemSchedule);
router.patch("/:id/pricing", requireAuth, updateItemPricing);
router.put("/:id/pricing", requireAuth, updateItemPricing);
router.get("/:id", getItem);
router.put("/:id", requireAuth, updateItem);
router.delete("/:id", requireAuth, deleteItem);

export default router;
