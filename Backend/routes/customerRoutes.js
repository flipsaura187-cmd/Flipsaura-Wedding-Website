import express from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  getCustomerProfile,
  updateCustomerProfile,
  getCustomerDashboard,
  getWishlist,
  toggleWishlist,
  removeWishlistItem,
  getPaymentHistory,
  getPaymentReceipt,
} from "../controllers/customerController.js";

const router = express.Router();

router.use(requireAuth);

router.get("/profile", getCustomerProfile);
router.put("/profile", updateCustomerProfile);
router.get("/dashboard", getCustomerDashboard);
router.get("/wishlist", getWishlist);
router.post("/wishlist/toggle", toggleWishlist);
router.delete("/wishlist/:itemId", removeWishlistItem);
router.get("/payments", getPaymentHistory);
router.get("/payments/:id/receipt", getPaymentReceipt);

export default router;
