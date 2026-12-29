import express from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  getBookings,
  createBooking,
  getBooking,
  updateBooking,
  cancelBooking,
  setRemainingPaymentMethod,
  collectOfflineRemainingPayment,
} from "../controllers/bookingController.js";

const router = express.Router();

router.get("/", requireAuth, getBookings);
router.post("/", requireAuth, createBooking);
router.get("/:id", requireAuth, getBooking);
router.put("/:id", requireAuth, updateBooking);
router.post("/:id/cancel", requireAuth, cancelBooking);
router.post("/:id/remaining-method", requireAuth, setRemainingPaymentMethod);
router.post("/:id/remaining-offline", requireAuth, collectOfflineRemainingPayment);

export default router;
