import express from "express";
import { createInvitationRateLimiter } from "../lib/invitationRateLimit.js";
import {
  clearActiveConversation,
  compareVendorsAssistant,
  generateEventPlanAssistant,
  getActiveConversation,
  searchVendorsAssistant,
  sendChatMessage,
  trackAiAnalyticsEvent,
} from "../controllers/aiAssistantController.js";

const router = express.Router();

const chatMessageLimiter = createInvitationRateLimiter({
  scope: "ai_chat_message",
  windowMs: 60_000,
  max: 25,
  outagePolicy: "bounded_memory",
});

const searchCompareLimiter = createInvitationRateLimiter({
  scope: "ai_search_compare",
  windowMs: 60_000,
  max: 45,
  outagePolicy: "bounded_memory",
});

const sessionReadLimiter = createInvitationRateLimiter({
  scope: "ai_session_read",
  windowMs: 60_000,
  max: 60,
  outagePolicy: "bounded_memory",
});

router.post("/message", chatMessageLimiter, sendChatMessage);
router.post("/search", searchCompareLimiter, searchVendorsAssistant);
router.post("/compare", searchCompareLimiter, compareVendorsAssistant);
router.post("/plan", searchCompareLimiter, generateEventPlanAssistant);
router.get("/conversation", sessionReadLimiter, getActiveConversation);
router.delete("/conversation", sessionReadLimiter, clearActiveConversation);
router.post("/analytics/event", searchCompareLimiter, trackAiAnalyticsEvent);

export default router;
