import express from "express";
import { createBookingEnquiry } from "../controllers/enquiryController.js";
import { createInvitationRateLimiter } from "../lib/invitationRateLimit.js";

const router = express.Router();

const enquiryCreateLimiter = createInvitationRateLimiter({
  scope: "booking_enquiry_create",
  windowMs: 60_000,
  max: 15,
  outagePolicy: "bounded_memory",
});

router.post("/", enquiryCreateLimiter, createBookingEnquiry);

export default router;

