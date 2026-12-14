import express from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { getItems, getFilterOptions, createItem, getItem, updateItem, deleteItem } from "../controllers/itemController.js";
import {
  getMusicItemAvailability,
  updateMusicItemAvailability,
} from "../controllers/musicAvailabilityController.js";

const router = express.Router();

router.get("/", getItems);
router.get("/filter-options", getFilterOptions);
router.post("/", requireAuth, requireRole("admin", "vendor"), createItem);
router.get("/:id/availability", getMusicItemAvailability);
router.put("/:id/availability", requireAuth, updateMusicItemAvailability);
router.get("/:id", getItem);
router.put("/:id", requireAuth, updateItem);
router.delete("/:id", requireAuth, deleteItem);

export default router;
