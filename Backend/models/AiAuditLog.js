import mongoose from "mongoose";

/**
 * Audit trail for Admin FAQ Knowledge Manager CRUD & status toggles.
 */
const AiAuditLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ["faq_create", "faq_update", "faq_toggle", "faq_delete", "faq_seed_verified"],
      required: true,
      index: true,
    },
    adminUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    targetId: { type: String, trim: true, maxlength: 64, default: "" },
    targetSlug: { type: String, trim: true, maxlength: 120, default: "" },
    summary: { type: String, trim: true, maxlength: 240, default: "" },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    },
  },
  { timestamps: true }
);

AiAuditLogSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
AiAuditLogSchema.index({ createdAt: -1 });

export default mongoose.models.AiAuditLog ||
  mongoose.model("AiAuditLog", AiAuditLogSchema);
