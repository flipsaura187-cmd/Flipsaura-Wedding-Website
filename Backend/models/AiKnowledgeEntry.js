import mongoose from "mongoose";

const AiKnowledgeEntrySchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 100,
    },
    category: {
      type: String,
      enum: [
        "services",
        "vendor_registration",
        "verification",
        "booking_process",
        "enquiries",
        "policies",
        "invitations",
        "pricing",
        "general",
      ],
      default: "general",
      index: true,
    },
    title: {
      en: { type: String, required: true, trim: true, maxlength: 200 },
      hi: { type: String, trim: true, maxlength: 200, default: "" },
    },
    question: {
      en: { type: String, required: true, trim: true, maxlength: 300 },
      hi: { type: String, trim: true, maxlength: 300, default: "" },
    },
    answer: {
      en: { type: String, required: true, trim: true, maxlength: 2500 },
      hi: { type: String, trim: true, maxlength: 2500, default: "" },
      hinglish: { type: String, trim: true, maxlength: 2500, default: "" },
    },
    keywords: [{ type: String, trim: true, lowercase: true, maxlength: 64 }],
    relatedRoutes: [
      {
        label: { type: String, trim: true, maxlength: 80 },
        path: { type: String, trim: true, maxlength: 160 },
      },
    ],
    verifiedSource: { type: String, trim: true, maxlength: 160, default: "BEPLANR Platform" },
    priority: { type: Number, default: 0 },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

AiKnowledgeEntrySchema.index({ category: 1, active: 1, priority: -1 });
AiKnowledgeEntrySchema.index({ keywords: 1, active: 1 });

export default mongoose.models.AiKnowledgeEntry ||
  mongoose.model("AiKnowledgeEntry", AiKnowledgeEntrySchema);
