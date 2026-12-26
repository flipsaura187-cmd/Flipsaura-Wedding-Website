import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { createOrder, verifyPayment, failPayment } from "../controllers/paymentController.js";
import {
  createCartCheckoutOrder,
  verifyCartCheckoutPayment,
  failCartCheckoutPayment,
  getCheckoutOrderSummary,
} from "../controllers/checkoutPaymentController.js";

const router = express.Router();

router.post("/create-order", requireAuth, createOrder);
router.post("/verify", requireAuth, verifyPayment);
router.post("/fail", requireAuth, failPayment);

// Multi-service & cart Razorpay checkout routes
router.post("/checkout/create-order", requireAuth, createCartCheckoutOrder);
router.post("/checkout/verify", requireAuth, verifyCartCheckoutPayment);
router.post("/checkout/fail", requireAuth, failCartCheckoutPayment);
router.get("/checkout/:orderId", requireAuth, getCheckoutOrderSummary);

export default router;
