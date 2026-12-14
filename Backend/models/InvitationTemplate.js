import mongoose from "mongoose";

const InvitationTemplateSchema = new mongoose.Schema(
  {
    templateId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    category: {
      type: String,
      required: true,
      trim: true,
      enum: ["Royal", "Vedic", "Floral", "Minimal", "Nikah", "Reception", "Luxury"],
      index: true,
    },
    description: { type: String, trim: true, default: "" },
    layoutKey: { type: String, required: true, trim: true },
    animationStyle: {
      type: String,
      enum: ["classic", "envelope", "gates"],
      default: "classic",
    },
    previewImage: { type: String, required: true, trim: true },
    secondaryPreviewImage: { type: String, trim: true, default: "" },
    isPlaceholderPreview: { type: Boolean, default: true },
    supportedPackages: {
      type: [{ type: String, enum: ["basic", "premium", "luxury"] }],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "At least one supported package tier is required",
      },
    },
    minPackageCode: {
      type: String,
      enum: ["basic", "premium", "luxury"],
      default: "basic",
      index: true,
    },
    designConfig: {
      palette: {
        ivoryBg: { type: String, default: "#FCF9F4" },
        champagneBg: { type: String, default: "#F5EDE0" },
        primaryWine: { type: String, default: "#8B1E3F" },
        accentGold: { type: String, default: "#D4AF7A" },
        inkText: { type: String, default: "#2A1726" },
      },
      typography: {
        headingFont: { type: String, default: "Playfair Display" },
        bodyFont: { type: String, default: "DM Sans" },
        scriptFont: { type: String, default: "Cormorant Garamond" },
      },
      ornamentStyle: { type: String, default: "classic-gold-filigree" },
      customOptions: { type: mongoose.Schema.Types.Mixed, default: {} },
    },
    sampleContent: { type: mongoose.Schema.Types.Mixed, default: {} },
    active: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

InvitationTemplateSchema.index({ active: 1, category: 1, sortOrder: 1 });
InvitationTemplateSchema.index({ active: 1, supportedPackages: 1, sortOrder: 1 });

export default mongoose.models.InvitationTemplate ||
  mongoose.model("InvitationTemplate", InvitationTemplateSchema);
