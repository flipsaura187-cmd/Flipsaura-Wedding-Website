import mongoose from "mongoose";

const InvitationEventSchema = new mongoose.Schema(
  {
    id: { type: String, trim: true, maxlength: 64 },
    type: {
      type: String,
      enum: ["Haldi", "Mehendi", "Sangeet", "Wedding", "Reception", "Custom"],
      default: "Wedding",
    },
    title: { type: String, trim: true, maxlength: 100, default: "" },
    date: { type: String, trim: true, maxlength: 40, default: "" },
    time: { type: String, trim: true, maxlength: 40, default: "" },
    venueName: { type: String, trim: true, maxlength: 160, default: "" },
    manualAddress: { type: String, trim: true, maxlength: 350, default: "" },
    dressCode: { type: String, trim: true, maxlength: 100, default: "" },
  },
  { _id: false }
);

const InvitationPhotoSlotSchema = new mongoose.Schema(
  {
    url: { type: String, trim: true, maxlength: 600, default: "" },
    focalX: { type: Number, default: 50, min: 0, max: 100 },
    focalY: { type: Number, default: 50, min: 0, max: 100 },
    zoom: { type: Number, default: 1, min: 1, max: 2.5 },
  },
  { _id: false }
);

const InvitationGalleryItemSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true, maxlength: 600 },
    caption: { type: String, trim: true, maxlength: 160, default: "" },
    category: {
      type: String,
      enum: ["couple", "bride", "groom", "venue", "family", "ceremony", "other"],
      default: "couple",
    },
    focalX: { type: Number, default: 50, min: 0, max: 100 },
    focalY: { type: Number, default: 50, min: 0, max: 100 },
    zoom: { type: Number, default: 1, min: 1, max: 2.5 },
    order: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const InvitationSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    template: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "InvitationTemplate",
      required: true,
    },
    templateSlug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    layoutKeySnapshot: {
      type: String,
      required: true,
      trim: true,
    },
    designSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    package: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "InvitationPackage",
      default: null,
    },
    selectedPackageCode: {
      type: String,
      enum: ["basic", "premium", "luxury"],
      default: "basic",
    },
    paidPackageCode: {
      type: String,
      enum: ["basic", "premium", "luxury", null],
      default: null,
    },
    status: {
      type: String,
      enum: ["DRAFT", "PAYMENT_PENDING", "PUBLISHED", "ARCHIVED_BY_ADMIN"],
      default: "DRAFT",
      index: true,
    },
    slug: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
    },
    slugLockedAt: { type: Date, default: null },
    previewToken: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      maxlength: 64,
    },
    previewShareEnabled: {
      type: Boolean,
      default: false,
    },
    publishedByAdmin: {
      type: Boolean,
      default: false,
    },
    content: {
      brideName: { type: String, trim: true, maxlength: 80, default: "" },
      groomName: { type: String, trim: true, maxlength: 80, default: "" },
      brideBio: { type: String, trim: true, maxlength: 320, default: "" },
      groomBio: { type: String, trim: true, maxlength: 320, default: "" },
      monogramInitials: { type: String, trim: true, maxlength: 12, default: "" },
      headerBlessing: { type: String, trim: true, maxlength: 180, default: "" },
      weddingDate: { type: String, trim: true, maxlength: 40, default: "" },
      weddingTime: { type: String, trim: true, maxlength: 40, default: "" },
      coverImageUrl: { type: String, trim: true, maxlength: 600, default: "" },
      coverPhotoCrop: {
        focalX: { type: Number, default: 50, min: 0, max: 100 },
        focalY: { type: Number, default: 50, min: 0, max: 100 },
        zoom: { type: Number, default: 1, min: 1, max: 2.5 },
      },
      bridePhoto: { type: InvitationPhotoSlotSchema, default: () => ({}) },
      groomPhoto: { type: InvitationPhotoSlotSchema, default: () => ({}) },
      venuePhoto: { type: InvitationPhotoSlotSchema, default: () => ({}) },
      coverHeadline: { type: String, trim: true, maxlength: 140, default: "" },
      coverTagline: { type: String, trim: true, maxlength: 60, default: "" },
      sealCtaLabel: { type: String, trim: true, maxlength: 36, default: "" },
      formalInviteLabel: { type: String, trim: true, maxlength: 60, default: "" },
      openingAnimationEnabled: { type: Boolean, default: true },
      loveStory: {
        title: { type: String, trim: true, maxlength: 120, default: "Our Love Story" },
        narrative: { type: String, trim: true, maxlength: 1500, default: "" },
      },
      familyDetails: {
        brideParents: { type: String, trim: true, maxlength: 220, default: "" },
        brideFamilyNote: { type: String, trim: true, maxlength: 400, default: "" },
        groomParents: { type: String, trim: true, maxlength: 220, default: "" },
        groomFamilyNote: { type: String, trim: true, maxlength: 400, default: "" },
      },
      events: {
        type: [InvitationEventSchema],
        default: [],
      },
      primaryVenue: {
        venueName: { type: String, trim: true, maxlength: 160, default: "" },
        manualAddress: { type: String, trim: true, maxlength: 400, default: "" },
        landmark: { type: String, trim: true, maxlength: 140, default: "" },
        mapUrl: { type: String, trim: true, maxlength: 600, default: "" },
      },
      gallery: {
        type: [InvitationGalleryItemSchema],
        default: [],
      },
      personalMessage: { type: String, trim: true, maxlength: 1000, default: "" },
      dressCodeNote: { type: String, trim: true, maxlength: 240, default: "" },
      specialNotes: { type: String, trim: true, maxlength: 500, default: "" },
      thankYouNote: { type: String, trim: true, maxlength: 320, default: "" },
      music: {
        enabled: { type: Boolean, default: false },
        trackKey: { type: String, trim: true, maxlength: 60, default: "shehnai-soft" },
      },
      rsvpEnabled: { type: Boolean, default: false },
      guestWishesEnabled: { type: Boolean, default: false },
    },
    initialPayment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "InvitationPayment",
      default: null,
    },
    latestPayment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "InvitationPayment",
      default: null,
    },
    activeInitialOrder: {
      orderId: { type: String, default: null },
      payment: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "InvitationPayment",
        default: null,
      },
      packageCode: { type: String, default: null },
      requestedSlug: { type: String, default: "" },
      amountPaise: { type: Number, default: 0 },
      expiresAt: { type: Date, default: null },
    },
    orderCreationLockUntil: { type: Date, default: null },
    orderCreationLockId: { type: String, default: null },
    publishedAt: { type: Date, default: null },
    createdByAdmin: { type: Boolean, default: false, index: true },
    showInCustomerGallery: { type: Boolean, default: false, index: true },
    lastEditedAt: { type: Date, default: null },
    minorEditCount: { type: Number, default: 0, min: 0 },
    viewCount: { type: Number, default: 0, min: 0 },
  },
  {
    timestamps: true,
    // Published invitations remain accessible permanently: zero TTL index.
  }
);

InvitationSchema.index({ owner: 1, updatedAt: -1 });
InvitationSchema.index({ slug: 1, status: 1 });
InvitationSchema.index({ status: 1, showInCustomerGallery: 1, publishedAt: -1 });

export default mongoose.models.Invitation ||
  mongoose.model("Invitation", InvitationSchema);
