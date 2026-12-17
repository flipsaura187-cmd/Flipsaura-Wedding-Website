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
    endTime: { type: String, trim: true, maxlength: 40, default: "" },
    venueName: { type: String, trim: true, maxlength: 160, default: "" },
    manualAddress: { type: String, trim: true, maxlength: 350, default: "" },
    dressCode: { type: String, trim: true, maxlength: 100, default: "" },
    description: { type: String, trim: true, maxlength: 400, default: "" },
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
    content: {
      brideName: { type: String, trim: true, maxlength: 80, default: "" },
      groomName: { type: String, trim: true, maxlength: 80, default: "" },
      brideBio: { type: String, trim: true, maxlength: 320, default: "" },
      groomBio: { type: String, trim: true, maxlength: 320, default: "" },
      monogramInitials: { type: String, trim: true, maxlength: 12, default: "" },
      headerBlessing: { type: String, trim: true, maxlength: 180, default: "" },
      weddingDate: { type: String, trim: true, maxlength: 40, default: "" },
      weddingTime: { type: String, trim: true, maxlength: 40, default: "" },
      weddingEndTime: { type: String, trim: true, maxlength: 40, default: "" },
      timeZone: { type: String, trim: true, maxlength: 60, default: "" },
      coverImageUrl: { type: String, trim: true, maxlength: 600, default: "" },
      coverPhotoCrop: {
        focalX: { type: Number, default: 50, min: 0, max: 100 },
        focalY: { type: Number, default: 50, min: 0, max: 100 },
        zoom: { type: Number, default: 1, min: 1, max: 2.5 },
      },
      backgroundPhoto: { type: InvitationPhotoSlotSchema, default: () => ({}) },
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
      hostNames: { type: String, trim: true, maxlength: 220, default: "" },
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
      venueInstructions: { type: String, trim: true, maxlength: 300, default: "" },
      rsvpDetails: {
        contactName: { type: String, trim: true, maxlength: 100, default: "" },
        contactPhone: { type: String, trim: true, maxlength: 40, default: "" },
        contactEmail: { type: String, trim: true, maxlength: 120, default: "" },
        deadline: { type: String, trim: true, maxlength: 60, default: "" },
        note: { type: String, trim: true, maxlength: 300, default: "" },
      },
      gallery: {
        type: [InvitationGalleryItemSchema],
        default: [],
      },
      personalMessage: { type: String, trim: true, maxlength: 1000, default: "" },
      dressCodeNote: { type: String, trim: true, maxlength: 240, default: "" },
      specialNotes: { type: String, trim: true, maxlength: 500, default: "" },
      thankYouNote: { type: String, trim: true, maxlength: 320, default: "" },
      customLabels: {
        coverDateBadge: { type: String, trim: true, maxlength: 80, default: "" },
        coupleSeparator: { type: String, trim: true, maxlength: 16, default: "" },
        portraitsEyebrow: { type: String, trim: true, maxlength: 80, default: "" },
        portraitsHeading: { type: String, trim: true, maxlength: 100, default: "" },
        brideRoleLabel: { type: String, trim: true, maxlength: 40, default: "" },
        groomRoleLabel: { type: String, trim: true, maxlength: 40, default: "" },
        loveStoryEyebrow: { type: String, trim: true, maxlength: 80, default: "" },
        familyHeading: { type: String, trim: true, maxlength: 100, default: "" },
        groomFamilyLabel: { type: String, trim: true, maxlength: 80, default: "" },
        brideFamilyLabel: { type: String, trim: true, maxlength: 80, default: "" },
        eventsEyebrow: { type: String, trim: true, maxlength: 80, default: "" },
        eventsHeading: { type: String, trim: true, maxlength: 100, default: "" },
        venueEyebrow: { type: String, trim: true, maxlength: 80, default: "" },
        copyAddressLabel: { type: String, trim: true, maxlength: 60, default: "" },
        mapButtonLabel: { type: String, trim: true, maxlength: 60, default: "" },
        galleryEyebrow: { type: String, trim: true, maxlength: 80, default: "" },
        galleryHeading: { type: String, trim: true, maxlength: 100, default: "" },
        notesEyebrow: { type: String, trim: true, maxlength: 80, default: "" },
        notesHeading: { type: String, trim: true, maxlength: 100, default: "" },
        rsvpEyebrow: { type: String, trim: true, maxlength: 80, default: "" },
        rsvpHeading: { type: String, trim: true, maxlength: 100, default: "" },
        rsvpCtaLabel: { type: String, trim: true, maxlength: 60, default: "" },
        wishesEyebrow: { type: String, trim: true, maxlength: 80, default: "" },
        wishesHeading: { type: String, trim: true, maxlength: 100, default: "" },
        wishesCtaLabel: { type: String, trim: true, maxlength: 60, default: "" },
        footerEyebrow: { type: String, trim: true, maxlength: 80, default: "" },
        replayCtaLabel: { type: String, trim: true, maxlength: 60, default: "" },
        skipIntroLabel: { type: String, trim: true, maxlength: 40, default: "" },
        sealBrandLabel: { type: String, trim: true, maxlength: 24, default: "" },
        footerSignature: { type: String, trim: true, maxlength: 120, default: "" },
      },
      designStyle: {
        primaryWine: { type: String, trim: true, maxlength: 16, default: "" },
        accentGold: { type: String, trim: true, maxlength: 16, default: "" },
        surfaceBg: { type: String, trim: true, maxlength: 16, default: "" },
        inkText: { type: String, trim: true, maxlength: 16, default: "" },
        headingFont: { type: String, trim: true, maxlength: 60, default: "" },
        bodyFont: { type: String, trim: true, maxlength: 60, default: "" },
        fontSizeScale: { type: String, enum: ["", "sm", "md", "lg"], default: "" },
        textAlign: { type: String, enum: ["", "auto", "center", "left"], default: "" },
        showCornerOrnaments: { type: Boolean, default: true },
        showTexture: { type: Boolean, default: true },
        dividerStyle: { type: String, enum: ["", "ornament", "hairline", "minimal"], default: "" },
        borderStyle: { type: String, enum: ["", "classic", "double", "none"], default: "" },
        backdropOpacity: { type: Number, min: 0, max: 95, default: 55 },
      },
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

export default mongoose.models.Invitation ||
  mongoose.model("Invitation", InvitationSchema);
