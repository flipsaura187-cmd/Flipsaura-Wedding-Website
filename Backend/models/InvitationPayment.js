import mongoose from "mongoose";

const InvitationPaymentSchema = new mongoose.Schema(
  {
    invitation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invitation",
      required: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    paymentType: {
      type: String,
      enum: ["INITIAL_PUBLISH", "PACKAGE_UPGRADE", "TEMPLATE_SWITCH"],
      default: "INITIAL_PUBLISH",
      required: true,
    },
    package: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "InvitationPackage",
      required: true,
    },
    fromPackageCode: {
      type: String,
      enum: ["basic", "premium", "luxury", null],
      default: null,
    },
    targetPackageCode: {
      type: String,
      enum: ["basic", "premium", "luxury"],
      required: true,
    },
    targetTemplate: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "InvitationTemplate",
      default: null,
    },
    targetTemplateSlug: { type: String, lowercase: true, trim: true, default: "" },
    requestedSlug: { type: String, lowercase: true, trim: true, default: "" },
    isCustomSlug: { type: Boolean, default: false },
    amountInr: { type: Number, required: true, min: 1 },
    amountPaise: { type: Number, required: true, min: 100 },
    currency: {
      type: String,
      default: "INR",
      uppercase: true,
      enum: ["INR"],
    },
    provider: {
      type: String,
      default: "razorpay",
      enum: ["razorpay"],
    },
    razorpayOrderId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      index: true,
    },
    razorpayPaymentId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      index: true,
    },
    razorpaySignature: { type: String, trim: true },
    status: {
      type: String,
      enum: [
        "CREATED",
        "PENDING",
        "PAID",
        "FAILED",
        "EXPIRED",
        "SUPERSEDED",
        "DUPLICATE_CAPTURE_REQUIRES_REFUND",
        "REFUNDED",
      ],
      default: "CREATED",
      index: true,
    },
    verifiedVia: {
      type: String,
      enum: ["verify_endpoint", "webhook", "admin_reconcile", null],
      default: null,
    },
    failureReason: { type: String, trim: true, default: "" },
    conflictReason: { type: String, trim: true, default: "" },
    requiresRefund: { type: Boolean, default: false, index: true },
    supersededByOrderId: { type: String, trim: true, default: "" },
    expiresAt: { type: Date, default: null },
    gatewayDetails: {
      status: { type: String, default: "" },
      method: { type: String, default: "" },
      captured: { type: Boolean, default: false },
      fetchedAmountPaise: { type: Number, default: 0 },
      fetchedCurrency: { type: String, default: "" },
    },
    webhookEventIds: [{ type: String, trim: true }],
    paidAt: { type: Date, default: null },
  },
  { timestamps: true }
);

InvitationPaymentSchema.pre("validate", function ensurePaymentInvariants() {
  if (typeof this.amountInr === "number" && Number.isFinite(this.amountInr)) {
    const expectedPaise = Math.round(this.amountInr * 100);
    if (this.amountPaise === undefined || this.amountPaise === null) {
      this.amountPaise = expectedPaise;
    } else if (this.amountPaise !== expectedPaise) {
      this.invalidate("amountPaise", "amountPaise must equal amountInr * 100");
    }
  }
  // Keep razorpayOrderId / razorpayPaymentId undefined when empty so sparse unique indexes behave safely.
  if (this.razorpayOrderId === "") this.razorpayOrderId = undefined;
  if (this.razorpayPaymentId === "") this.razorpayPaymentId = undefined;
});

InvitationPaymentSchema.index({ invitation: 1, owner: 1, status: 1, createdAt: -1 });

export default mongoose.models.InvitationPayment ||
  mongoose.model("InvitationPayment", InvitationPaymentSchema);
