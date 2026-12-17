import mongoose from "mongoose";

const AiMessageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ["user", "assistant"], required: true },
    text: { type: String, required: true, trim: true, maxlength: 3000 },
    language: { type: String, enum: ["en", "hi", "hinglish"], default: "en" },
    intent: { type: String, trim: true, maxlength: 64, default: "" },
    vendorIdsShown: [{ type: String, trim: true }],
    fallbackUsed: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const AiConversationSchema = new mongoose.Schema(
  {
    sessionKey: { type: String, required: true, unique: true, index: true },
    sessionType: { type: String, enum: ["guest", "customer"], required: true },
    ownerUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    guestTokenHash: { type: String, default: "", index: true },
    preferredLanguage: {
      type: String,
      enum: ["en", "hi", "hinglish"],
      default: "en",
    },
    context: {
      eventType: { type: String, trim: true, maxlength: 64, default: "" },
      city: { type: String, trim: true, maxlength: 80, default: "" },
      district: { type: String, trim: true, maxlength: 80, default: "" },
      locality: { type: String, trim: true, maxlength: 100, default: "" },
      state: { type: String, trim: true, maxlength: 80, default: "" },
      eventDate: { type: String, trim: true, maxlength: 40, default: "" },
      guestCount: { type: Number, min: 0, max: 100000, default: 0 },
      budgetInr: { type: Number, min: 0, max: 1000000000, default: 0 },
      categories: [{ type: String, trim: true, maxlength: 80 }],
      preferences: [{ type: String, trim: true, maxlength: 120 }],
      shortlistedVendorIds: [{ type: String, trim: true, maxlength: 64 }],
      askedMissingFields: [{ type: String, trim: true, maxlength: 40 }],
    },
    messages: {
      type: [AiMessageSchema],
      default: [],
    },
    lastActiveAt: { type: Date, default: Date.now, index: true },
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  },
  { timestamps: true }
);

// MongoDB TTL index automatically purges expired guest and customer conversations
AiConversationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
AiConversationSchema.index({ ownerUser: 1, lastActiveAt: -1 });

export default mongoose.models.AiConversation ||
  mongoose.model("AiConversation", AiConversationSchema);
