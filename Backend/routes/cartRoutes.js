import express from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  getCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
  clearCart,
  applyCartCoupon,
} from "../controllers/cartController.js";

const router = express.Router();

router.use(requireAuth);

router.get("/", getCart);
router.post("/items", addCartItem);
router.patch("/items/:cartItemId", updateCartItem);
router.delete("/items/:cartItemId", removeCartItem);
router.post("/coupon", applyCartCoupon);
router.delete("/", clearCart);

export default router;
