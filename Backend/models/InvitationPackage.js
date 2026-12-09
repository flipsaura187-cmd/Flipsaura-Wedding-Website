import mongoose from "mongoose";

const PackageLimitsSchema = new mongoose.Schema(
  {
    maxEvents: { type: Number, required: true, min: 1 },
    maxGalleryPhotos: { type: Number, required: true, min: 0 },
    allowMusic: { type: Boolean, default: false },
    allowCustomSlug: { type: Boolean, default: false },
    allowLoveStory: { type: Boolean, default: false },
    allowCountdown: { type: Boolean, default: false },
    allowQrExport: { type: Boolean, default: false },
    allowRsvp: { type: Boolean, default: false },
    allowGuestWishes: { type: Boolean, default: false },
    allowPortraitPhotos: { type: Boolean, default: false },
    allowVenuePhoto: { type: Boolean, default: false },
    allowPhotoCrop: { type: Boolean, default: false },
    allowDownload: { type: Boolean, default: false },
    allowedAnimationTiers: {
      type: [{ type: String, enum: ["classic", "envelope", "gates"] }],
      default: ["classic"],
    },
  },
  { _id: false }
);

const InvitationPackageSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      enum: ["basic", "premium", "luxury"],
      index: true,
    },
    name: { type: String, required: true, trim: true },
    tagline: { type: String, trim: true, default: "" },
    badgeText: { type: String, trim: true, default: "" },
    priceInr: { type: Number, required: true, min: 1 },
    pricePaise: { type: Number, required: true, min: 100 },
    currency: {
      type: String,
      default: "INR",
      uppercase: true,
      enum: ["INR"],
    },
    limits: { type: PackageLimitsSchema, required: true },
    featuresList: [{ type: String, trim: true }],
    active: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

InvitationPackageSchema.pre("validate", function ensurePaiseConsistency() {
  if (typeof this.priceInr === "number" && Number.isFinite(this.priceInr)) {
    const expectedPaise = Math.round(this.priceInr * 100);
    if (this.pricePaise === undefined || this.pricePaise === null) {
      this.pricePaise = expectedPaise;
    } else if (this.pricePaise !== expectedPaise) {
      this.invalidate("pricePaise", "pricePaise must equal priceInr * 100");
    }
  }
});

InvitationPackageSchema.index({ active: 1, sortOrder: 1 });

export default mongoose.models.InvitationPackage ||
  mongoose.model("InvitationPackage", InvitationPackageSchema);
