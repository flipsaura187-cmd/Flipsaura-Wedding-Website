import mongoose from "mongoose";

/**
 * Privacy-safe telemetry events for BEPLANR AI Assistant analytics.
 * Never store customer names, phone numbers, emails, or unredacted raw prompts.
 */
const AiAnalyticsEventSchema = new mongoose.Schema(
  {
    eventType: {
      type: String,
      enum: [
        "chat_opened",
        "search",
        "vendor_results",
        "vendor_click",
        "comparison",
        "enquiry_generated",
        "unanswered_query",
        "message_usage",
        "error",
      ],
      required: true,
      index: true,
    },
    sessionHash: { type: String, trim: true, maxlength: 64, default: "", index: true },
    userRole: {
      type: String,
      enum: ["guest", "user", "customer", "vendor", "admin"],
      default: "guest",
    },
    language: {
      type: String,
      enum: ["en", "hi", "hinglish", "unknown"],
      default: "unknown",
    },
    intent: { type: String, trim: true, maxlength: 64, default: "", index: true },
    categorySlug: { type: String, trim: true, maxlength: 80, default: "", index: true },
    faqSlug: { type: String, trim: true, maxlength: 100, default: "", index: true },
    city: { type: String, trim: true, maxlength: 80, default: "", index: true },
    normalizedQuery: { type: String, trim: true, maxlength: 200, default: "" },
    resultsCount: { type: Number, min: 0, default: 0 },
    vendorId: { type: String, trim: true, maxlength: 64, default: "" },
    vendorSource: { type: String, enum: ["item", "home_setup", "vehicle", ""], default: "" },
    comparedVendorIds: [{ type: String, trim: true, maxlength: 64 }],
    provider: { type: String, trim: true, maxlength: 40, default: "deterministic" },
    fallbackUsed: { type: Boolean, default: true },
    latencyMs: { type: Number, min: 0, default: 0 },
    errorCode: { type: String, trim: true, maxlength: 80, default: "" },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
    },
  },
  { timestamps: true }
);

AiAnalyticsEventSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
AiAnalyticsEventSchema.index({ eventType: 1, createdAt: -1 });
AiAnalyticsEventSchema.index({ city: 1, categorySlug: 1, createdAt: -1 });

export default mongoose.models.AiAnalyticsEvent ||
  mongoose.model("AiAnalyticsEvent", AiAnalyticsEventSchema);
