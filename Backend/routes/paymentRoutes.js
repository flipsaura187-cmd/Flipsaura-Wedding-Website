import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { createOrder, verifyPayment, reportPaymentFailure } from "../controllers/paymentController.js";

const router = express.Router();

router.post("/create-order", requireAuth, createOrder);
router.post("/verify", requireAuth, verifyPayment);
router.post("/failure", requireAuth, reportPaymentFailure);

export default router;
